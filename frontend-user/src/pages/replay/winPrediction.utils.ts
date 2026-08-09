import { gLang } from '@common/language';
import type {
    ImpactEventType,
    ImpactSeverity,
    PlayerContribution,
    PredictionFrame,
    PredictionSwingEvent,
    TeamPowerBreakdown,
    TeamPredictionFrame,
    WinPredictionImpactEvent,
    WinPredictionState,
} from './winPrediction.types';
import type {
    ReplayVisualizationDataset,
    ReplayVisualizationEvent,
} from './replayViewer.types';
import {
    buildBedDefenseEvents,
    getTeamBedDefenseScoreAtTick,
    normalizePlayerBedDefenseContribution,
    normalizeTeamBedDefenseContribution,
    type BedDefenseEvent,
} from './bedDefense.utils';
import { getPlayerTeamColor, resolveTeamLabel } from './replayViewer.utils';

// ?? Constants ??

const TEMPERATURE = 20;
const EMA_ALPHA = 0.25;
const SWING_THRESHOLD = 0.05;
const IMPACT_THRESHOLD = 0.05;
const MIN_PROBABILITY = 0.01;
const SAMPLE_INTERVAL_TICKS = 40;
const MOMENTUM_WINDOW_TICKS = 1200;

// ?? Helpers ??

const softmax = (scores: number[], temperature: number): number[] => {
    const maxScore = Math.max(...scores);
    const exps = scores.map(s => Math.exp((s - maxScore) / temperature));
    const sum = exps.reduce((a, b) => a + b, 0);
    return sum > 0 ? exps.map(e => e / sum) : scores.map(() => 1 / scores.length);
};

// ?? Preprocessing ??

type TeamState = {
    team: string;
    bedAlive: boolean;
    alivePlayers: Set<string>;
    eliminatedPlayers: Set<string>;
    kills: number;
    finalKills: number;
    deaths: number;
    recentKills: number;
    recentDeaths: number;
    recentFinalKills: number;
    bedDefenseScore: number;
};

type PreprocessedData = {
    teams: string[];
    teamByPlayer: Map<string, string>;
    playersByTeam: Map<string, string[]>;
    bedDestroyTicks: Map<string, number>;
    playerElimTicks: Map<string, number>;
    killEvents: Array<{ tick: number; actor: string; victim: string; isFinal: boolean }>;
    bedDefenseEvents: BedDefenseEvent[];
    playerPositions: Map<string, Array<{ tick: number; x: number; z: number }>>;
    landmarkCenter: { x: number; z: number };
    bedPositions: Map<string, { x: number; z: number }>;
    generatorPositions: Array<{ x: number; z: number; type: string }>;
    durationTicks: number;
    allPlayers: string[];
    sortedEvents: ReplayVisualizationEvent[];
    playerNameMap: Map<string, string>;
};

const preprocess = (data: ReplayVisualizationDataset): PreprocessedData => {
    const teamByPlayer = new Map<string, string>();
    const playersByTeam = new Map<string, string[]>();
    const playerNameMap = new Map<string, string>();

    data.players.forEach(p => {
        const team = p.team ?? 'none';
        teamByPlayer.set(p.id, team);
        playerNameMap.set(p.id, p.nickname ?? p.id);
        if (!playersByTeam.has(team)) playersByTeam.set(team, []);
        const teamPlayers = playersByTeam.get(team);
        if (teamPlayers) teamPlayers.push(p.id);
    });

    const teams = [...playersByTeam.keys()].filter(t => t !== 'none');

    const bedDestroyTicks = new Map<string, number>();
    const sortedEvents = [...data.events].sort((a, b) => a.tick - b.tick);
    sortedEvents.forEach(e => {
        if (e.type === 'bed_destroy' && e.team) {
            bedDestroyTicks.set(String(e.team), e.tick);
        }
    });

    const playerElimTicks = new Map<string, number>();
    const bedDestroyedAt = new Map<string, number>();
    sortedEvents.forEach(e => {
        if (e.type === 'bed_destroy' && e.team) {
            bedDestroyedAt.set(String(e.team), e.tick);
        }
        if (e.type === 'team_wipe' && e.team) {
            const wipedTeam = String(e.team);
            (playersByTeam.get(wipedTeam) ?? []).forEach(pid => {
                if (!playerElimTicks.has(pid)) {
                    playerElimTicks.set(pid, e.tick);
                }
            });
        }
        if (e.type === 'player_kill' && e.victim) {
            const victimTeam = teamByPlayer.get(e.victim);
            if (victimTeam) {
                const bedTick = bedDestroyedAt.get(victimTeam);
                if (bedTick !== undefined && e.tick >= bedTick && !playerElimTicks.has(e.victim)) {
                    playerElimTicks.set(e.victim, e.tick);
                }
            }
        }
    });

    const killEvents: PreprocessedData['killEvents'] = [];
    sortedEvents.forEach(e => {
        if ((e.type === 'player_kill' || e.type === 'first_blood') && e.actor && e.victim) {
            const victimTeam = teamByPlayer.get(e.victim);
            const isFinal = victimTeam ? playerElimTicks.get(e.victim) === e.tick : false;
            killEvents.push({ tick: e.tick, actor: e.actor, victim: e.victim, isFinal });
        }
    });

    const bedDefenseEvents = buildBedDefenseEvents(data);

    const playerPositions = new Map<string, Array<{ tick: number; x: number; z: number }>>();
    data.tracks.forEach(track => {
        const positions = track.points.map(p => ({ tick: p.tick, x: p.x, z: p.z }));
        playerPositions.set(track.playerId, positions);
    });

    const beds = data.landmarks?.beds ?? [];
    const generators = data.landmarks?.generators ?? [];
    const allPoints = [...beds, ...generators, ...(data.landmarks?.spawns ?? [])];
    const landmarkCenter = allPoints.length > 0
        ? { x: allPoints.reduce((s, p) => s + p.x, 0) / allPoints.length, z: allPoints.reduce((s, p) => s + p.z, 0) / allPoints.length }
        : { x: 0, z: 0 };

    const bedPositions = new Map<string, { x: number; z: number }>();
    beds.forEach(bed => { if (bed.team) bedPositions.set(String(bed.team), { x: bed.x, z: bed.z }); });

    const generatorPositions = generators.map(g => ({ x: g.x, z: g.z, type: g.type ?? 'gold' }));

    return {
        teams, teamByPlayer, playersByTeam, bedDestroyTicks, playerElimTicks,
        killEvents, bedDefenseEvents, playerPositions, landmarkCenter, bedPositions,
        generatorPositions, durationTicks: data.durationTicks, allPlayers: data.players.map(p => p.id),
        sortedEvents, playerNameMap,
    };
};

// ?? Tick state ??

const getTeamStateAtTick = (pre: PreprocessedData, team: string, tick: number): TeamState => {
    const players = pre.playersByTeam.get(team) ?? [];
    const bedDestroyTick = pre.bedDestroyTicks.get(team);
    const bedAlive = !pre.bedDestroyTicks.has(team) || (bedDestroyTick !== undefined && bedDestroyTick > tick);
    const alivePlayers = new Set<string>();
    const eliminatedPlayers = new Set<string>();
    players.forEach(pid => {
        const elimTick = pre.playerElimTicks.get(pid);
        if (elimTick !== undefined && elimTick <= tick) eliminatedPlayers.add(pid);
        else alivePlayers.add(pid);
    });

    let kills = 0, finalKills = 0, deaths = 0, recentKills = 0, recentDeaths = 0, recentFinalKills = 0;
    pre.killEvents.forEach(ke => {
        if (ke.tick > tick) return;
        const actorTeam = pre.teamByPlayer.get(ke.actor);
        const victimTeam = pre.teamByPlayer.get(ke.victim);
        if (actorTeam === team) {
            kills++;
            if (ke.isFinal) finalKills++;
            if (tick - ke.tick < MOMENTUM_WINDOW_TICKS) { recentKills++; if (ke.isFinal) recentFinalKills++; }
        }
        if (victimTeam === team) {
            deaths++;
            if (tick - ke.tick < MOMENTUM_WINDOW_TICKS) recentDeaths++;
        }
    });

    const bedDefenseScore = bedAlive ? getTeamBedDefenseScoreAtTick(pre.bedDefenseEvents, team, tick) : 0;

    return { team, bedAlive, alivePlayers, eliminatedPlayers, kills, finalKills, deaths, recentKills, recentDeaths, recentFinalKills, bedDefenseScore };
};

// ?? Score dimensions ??

const computeSurvival = (state: TeamState, totalPlayers: number): number => {
    let score = 0;
    score += state.bedAlive ? 100 : -30;
    score += (totalPlayers > 0 ? state.alivePlayers.size / totalPlayers : 0) * 60;
    score -= state.eliminatedPlayers.size * 15;
    return score;
};

const computeCombat = (state: TeamState): number => {
    let score = 0;
    score += state.kills * 3 + state.finalKills * 8 - state.deaths * 2;
    score += state.recentKills * 2 + state.recentFinalKills * 5 - state.recentDeaths * 3;
    return score;
};

const computeMapControl = (pre: PreprocessedData, team: string, tick: number): number => {
    const players = pre.playersByTeam.get(team) ?? [];
    const alivePlayers = players.filter(pid => {
        const elimTick = pre.playerElimTicks.get(pid);
        return !pre.playerElimTicks.has(pid) || (elimTick !== undefined && elimTick > tick);
    });
    if (alivePlayers.length === 0) return -20;
    let centerTime = 0, generatorTime = 0, homeTime = 0;
    const bedPos = pre.bedPositions.get(team);
    alivePlayers.forEach(pid => {
        const positions = pre.playerPositions.get(pid);
        if (!positions) return;
        let pos = positions[0];
        for (const p of positions) { if (p.tick > tick) break; pos = p; }
        if (Math.hypot(pos.x - pre.landmarkCenter.x, pos.z - pre.landmarkCenter.z) < 40) centerTime++;
        if (pre.generatorPositions.some(g => Math.hypot(pos.x - g.x, pos.z - g.z) < 15)) generatorTime++;
        if (bedPos && Math.hypot(pos.x - bedPos.x, pos.z - bedPos.z) < 25) homeTime++;
    });
    let score = centerTime * 8 + generatorTime * 5;
    if (homeTime > alivePlayers.length * 0.7 && alivePlayers.length > 1) score -= 10;
    return score;
};

const computeBedPressure = (state: TeamState): number => {
    if (!state.bedAlive) return 0;
    const normalizedDefense = normalizeTeamBedDefenseContribution(state.bedDefenseScore);
    return normalizedDefense * 14;
};

const computeMomentum = (state: TeamState): number => {
    let score = state.recentKills * 4 + state.recentFinalKills * 10 - state.recentDeaths * 5;
    if (state.recentKills > 3 && state.recentDeaths < state.recentKills) score += 15;
    if (state.recentDeaths > 3 && state.recentDeaths > state.recentKills * 2) score -= 15;
    return score;
};

// ?? Impact attribution ??

const getSeverity = (delta: number): ImpactSeverity => {
    const abs = Math.abs(delta);
    if (abs >= 0.40) return 'decisive';
    if (abs >= 0.20) return 'major';
    if (abs >= 0.10) return 'key';
    return 'minor';
};

const findNearbyEvents = (
    pre: PreprocessedData,
    tick: number,
    windowTicks: number = SAMPLE_INTERVAL_TICKS,
): ReplayVisualizationEvent[] => {
    return pre.sortedEvents.filter(e => Math.abs(e.tick - tick) <= windowTicks);
};

const buildImpactTitle = (
    type: ImpactEventType,
    actorName: string | null,
    targetName: string | null,
    actorTeamLabel: string,
    targetTeamLabel: string,
    delta: number,
): string => {
    const pct = Math.round(Math.abs(delta) * 100);
    const sign = delta > 0 ? '+' : '-';
    switch (type) {
        case 'bed_destroyed':
            return actorName
                ? gLang('replayViewer.winPrediction.impactTitle.bedDestroyedByActor', { team: actorTeamLabel, actor: actorName, target: targetTeamLabel, sign, pct })
                : gLang('replayViewer.winPrediction.impactTitle.bedDestroyed', { target: targetTeamLabel, team: actorTeamLabel, sign, pct });
        case 'final_kill':
            return actorName
                ? gLang('replayViewer.winPrediction.impactTitle.finalKillByActor', { team: actorTeamLabel, actor: actorName, target: targetName ?? '', sign, pct })
                : gLang('replayViewer.winPrediction.impactTitle.finalKill', { team: actorTeamLabel, sign, pct });
        case 'team_eliminated':
            return gLang('replayViewer.winPrediction.impactTitle.teamEliminated', { target: targetTeamLabel, team: actorTeamLabel, sign, pct });
        case 'kill':
            return actorName
                ? gLang('replayViewer.winPrediction.impactTitle.killByActor', { team: actorTeamLabel, actor: actorName, target: targetName ?? '', sign, pct })
                : gLang('replayViewer.winPrediction.impactTitle.kill', { team: actorTeamLabel, sign, pct });
        case 'lead_change':
            return gLang('replayViewer.winPrediction.impactTitle.leadChange', { team: actorTeamLabel, target: targetTeamLabel });
        case 'game_end':
            return gLang('replayViewer.winPrediction.impactTitle.gameEnd', { team: actorTeamLabel });
        default:
            return gLang('replayViewer.winPrediction.impactTitle.default', { team: actorTeamLabel, sign, pct });
    }
};

const buildImpactReason = (type: ImpactEventType, actorName: string | null, targetName: string | null): string => {
    switch (type) {
        case 'bed_destroyed':
            return actorName
                ? gLang('replayViewer.winPrediction.impactReason.bedDestroyedByActor', { actor: actorName })
                : gLang('replayViewer.winPrediction.impactReason.bedDestroyed');
        case 'final_kill':
            return actorName
                ? gLang('replayViewer.winPrediction.impactReason.finalKillByActor', { actor: actorName })
                : gLang('replayViewer.winPrediction.impactReason.finalKill');
        case 'team_eliminated':
            return gLang('replayViewer.winPrediction.impactReason.teamEliminated');
        case 'kill':
            return actorName
                ? gLang('replayViewer.winPrediction.impactReason.killByActor', {
                    actor: actorName,
                    target: targetName ?? gLang('replayViewer.winPrediction.impactReason.defaultTarget'),
                })
                : gLang('replayViewer.winPrediction.impactReason.kill');
        case 'lead_change':
            return gLang('replayViewer.winPrediction.impactReason.leadChange');
        case 'game_end':
            return gLang('replayViewer.winPrediction.impactReason.gameEnd');
        default:
            return gLang('replayViewer.winPrediction.impactReason.default');
    }
};

const attributeImpactEvents = (
    pre: PreprocessedData,
    frames: PredictionFrame[],
    teamColors: Record<string, string>,
    teamLabels: Record<string, string>,
    tickRate: number,
): WinPredictionImpactEvent[] => {
    const impacts: WinPredictionImpactEvent[] = [];

    for (let fi = 1; fi < frames.length; fi++) {
        const prev = frames[fi - 1];
        const curr = frames[fi];
        const nearbyEvents = findNearbyEvents(pre, curr.tick);

        for (const tf of curr.teams) {
            const prevTf = prev.teams.find(t => t.team === tf.team);
            if (!prevTf) continue;
            const delta = tf.probability - prevTf.probability;
            if (Math.abs(delta) < IMPACT_THRESHOLD) continue;

            // Try to find the best matching event
            let bestType: ImpactEventType = 'kill';
            let actorId: string | null = null;
            let actorName: string | null = null;
            let actorTeam: string | null = null;
            let targetId: string | null = null;
            let targetName: string | null = null;
            let targetTeam: string | null = null;
            let matchScore = 0;

            // Priority 1: bed destroyed for this team
            for (const e of nearbyEvents) {
                if (e.type === 'bed_destroy' && e.team) {
                    const destroyedTeam = String(e.team);
                    const actorT = e.actor ? pre.teamByPlayer.get(e.actor) ?? null : null;
                    // If this team's bed was destroyed, delta should be negative for them
                    if (destroyedTeam === tf.team && delta < 0) {
                        bestType = 'bed_destroyed';
                        actorId = e.actor ?? null;
                        actorName = e.actorName ?? (e.actor ? pre.playerNameMap.get(e.actor) ?? null : null);
                        actorTeam = actorT;
                        targetTeam = tf.team;
                        matchScore = 100;
                        break;
                    }
                    // If an enemy's bed was destroyed, delta should be positive for this team
                    if (destroyedTeam !== tf.team && delta > 0) {
                        bestType = 'bed_destroyed';
                        actorId = e.actor ?? null;
                        actorName = e.actorName ?? (e.actor ? pre.playerNameMap.get(e.actor) ?? null : null);
                        actorTeam = tf.team;
                        targetId = null;
                        targetName = null;
                        targetTeam = destroyedTeam;
                        matchScore = 100;
                        break;
                    }
                }
            }

            // Priority 2: final kill / team wipe
            if (matchScore < 90) {
                for (const e of nearbyEvents) {
                    if (e.type === 'team_wipe' && e.team && delta > 0) {
                        if (String(e.team) !== tf.team) {
                            bestType = 'team_eliminated';
                            actorTeam = tf.team;
                            targetTeam = String(e.team);
                            matchScore = 90;
                            break;
                        }
                    }
                }
            }

            // Priority 3: kill events
            if (matchScore < 80) {
                for (const e of nearbyEvents) {
                    if ((e.type === 'player_kill' || e.type === 'first_blood') && e.actor && e.victim) {
                        const killerTeam = pre.teamByPlayer.get(e.actor);
                        const victimTeam = pre.teamByPlayer.get(e.victim);
                        // Check if this kill is relevant to tf.team's delta
                        if (killerTeam === tf.team && delta > 0) {
                            const isFinal = pre.playerElimTicks.get(e.victim) === e.tick;
                            bestType = isFinal ? 'final_kill' : 'kill';
                            actorId = e.actor;
                            actorName = e.actorName ?? pre.playerNameMap.get(e.actor) ?? null;
                            actorTeam = tf.team;
                            targetId = e.victim;
                            targetName = e.victimName ?? pre.playerNameMap.get(e.victim) ?? null;
                            targetTeam = victimTeam ?? null;
                            matchScore = isFinal ? 85 : 70;
                            break;
                        }
                        if (victimTeam === tf.team && delta < 0) {
                            const isFinal = pre.playerElimTicks.get(e.victim) === e.tick;
                            bestType = isFinal ? 'final_kill' : 'kill';
                            actorId = e.actor;
                            actorName = e.actorName ?? pre.playerNameMap.get(e.actor) ?? null;
                            actorTeam = killerTeam ?? null;
                            targetId = e.victim;
                            targetName = e.victimName ?? pre.playerNameMap.get(e.victim) ?? null;
                            targetTeam = tf.team;
                            matchScore = isFinal ? 85 : 70;
                            break;
                        }
                    }
                }
            }

            // Priority 4: lead change
            if (prev.leadingTeam !== curr.leadingTeam && curr.leadingTeam === tf.team && delta > 0) {
                bestType = 'lead_change';
                actorTeam = tf.team;
                targetTeam = prev.leadingTeam;
                matchScore = Math.max(matchScore, 60);
            }

            // Build names
            const actorTeamLabel = actorTeam ? (teamLabels[actorTeam] ?? actorTeam) : (teamLabels[tf.team] ?? tf.team);
            const targetTeamLabel = targetTeam ? (teamLabels[targetTeam] ?? targetTeam) : '';

            const title = buildImpactTitle(bestType, actorName, targetName, actorTeamLabel, targetTeamLabel, delta);
            const reason = buildImpactReason(bestType, actorName, targetName);

            impacts.push({
                impactEventId: `${curr.tick}-${tf.team}-${bestType}-${impacts.length}`,
                tick: curr.tick,
                timeSec: Math.round(curr.tick / tickRate),
                type: bestType,
                actorPlayerId: actorId,
                actorName,
                actorTeamId: actorTeam,
                targetPlayerId: targetId,
                targetName,
                targetTeamId: targetTeam,
                affectedTeamId: tf.team,
                probabilityBefore: prevTf.probability,
                probabilityAfter: tf.probability,
                delta,
                title,
                reason,
                severity: getSeverity(delta),
            });
        }
    }

    return impacts;
};

// ?? Player contributions ??

const buildPlayerContributions = (
    impacts: WinPredictionImpactEvent[],
    pre: PreprocessedData,
): PlayerContribution[] => {
    const map = new Map<string, PlayerContribution>();
    const ensure = (pid: string): PlayerContribution => {
        const existing = map.get(pid);
        if (existing) return existing;
        const created: PlayerContribution = {
            playerId: pid,
            playerName: pre.playerNameMap.get(pid) ?? pid,
            teamId: pre.teamByPlayer.get(pid) ?? 'none',
            totalDelta: 0,
            bedDestroyed: 0,
            finalKills: 0,
            kills: 0,
            leadChanges: 0,
            bedDefenseScore: 0,
            mainContribution: '',
        };
        map.set(pid, created);
        return created;
    };

    for (const imp of impacts) {
        if (imp.actorPlayerId && imp.delta > 0) {
            const c = ensure(imp.actorPlayerId);
            c.totalDelta += imp.delta;
            if (imp.type === 'bed_destroyed') c.bedDestroyed++;
            if (imp.type === 'final_kill') c.finalKills++;
            if (imp.type === 'kill') c.kills++;
            if (imp.type === 'lead_change') c.leadChanges++;
        }
    }

    for (const event of pre.bedDefenseEvents) {
        const c = ensure(event.playerId);
        c.bedDefenseScore += event.score;
    }

    // Build main contribution string
    for (const c of map.values()) {
        const parts: string[] = [];
        if (c.bedDestroyed > 0) parts.push(gLang('replayViewer.winPrediction.contribution.bedDestroyed', { count: c.bedDestroyed }));
        if (c.finalKills > 0) parts.push(gLang('replayViewer.winPrediction.contribution.finalKill', { count: c.finalKills }));
        if (c.kills > 0) parts.push(gLang('replayViewer.winPrediction.contribution.kill', { count: c.kills }));
        if (c.leadChanges > 0) parts.push(gLang('replayViewer.winPrediction.contribution.leadChange', { count: c.leadChanges }));
        if (c.bedDefenseScore > 0) {
            c.totalDelta += normalizePlayerBedDefenseContribution(c.bedDefenseScore) * 0.04;
            parts.push(`${gLang('tacticalAnalysis.replayLabels.bedDefense')} ${c.bedDefenseScore.toFixed(1)}`);
        }
        c.mainContribution = parts.join(gLang('replayViewer.winPrediction.contribution.separator'))
            || gLang('replayViewer.winPrediction.contribution.fallback');
    }

    return [...map.values()].sort((a, b) => b.totalDelta - a.totalDelta).slice(0, 10);
};

// ?? Main prediction ??

export const computeWinPrediction = (
    data: ReplayVisualizationDataset,
): WinPredictionState => {
    const pre = preprocess(data);
    const { teams } = pre;
    const tickRate = data.tickRate ?? 20;

    const teamColors: Record<string, string> = {};
    const teamLabels: Record<string, string> = {};
    data.players.forEach(p => {
        const team = p.team ?? 'none';
        if (!teamColors[team]) {
            teamColors[team] = getPlayerTeamColor(p);
            teamLabels[team] = resolveTeamLabel(team, p.teamLabel);
        }
    });

    const sampleTicks: number[] = [];
    for (let tick = 0; tick <= data.durationTicks; tick += SAMPLE_INTERVAL_TICKS) sampleTicks.push(tick);
    if (sampleTicks[sampleTicks.length - 1] !== data.durationTicks) sampleTicks.push(data.durationTicks);

    let prevProbs = new Map<string, number>();
    teams.forEach(t => prevProbs.set(t, 1 / teams.length));
    const frames: PredictionFrame[] = [];

    for (const tick of sampleTicks) {
        const teamStates = new Map<string, TeamState>();
        teams.forEach(team => teamStates.set(team, getTeamStateAtTick(pre, team, tick)));

        const powerScores = new Map<string, TeamPowerBreakdown>();
        teams.forEach(team => {
            const state = teamStates.get(team);
            if (!state) return;
            const players = pre.playersByTeam.get(team) ?? [];
            const bedPressure = computeBedPressure(state);
            const survival = computeSurvival(state, players.length) + bedPressure * 0.35;
            const combat = computeCombat(state);
            const economy = 0;
            const mapControl = computeMapControl(pre, team, tick);
            const momentum = computeMomentum(state);
            const total = survival + combat + economy + mapControl + bedPressure + momentum;
            powerScores.set(team, { survival, combat, economy, mapControl, bedPressure, momentum, total });
        });

        const scores = teams.map(t => {
            const state = teamStates.get(t);
            const power = powerScores.get(t);
            if (!state || !power) return -1000;
            return (state.alivePlayers.size === 0 && !state.bedAlive) ? -1000 : power.total;
        });
        const rawProbs = softmax(scores, TEMPERATURE);

        const teamFrames: TeamPredictionFrame[] = teams.map((team, i) => {
            const state = teamStates.get(team);
            const power = powerScores.get(team);
            if (!state || !power) {
                return {
                    team,
                    probability: 0,
                    power: { survival: 0, combat: 0, economy: 0, mapControl: 0, bedPressure: 0, momentum: 0, total: 0 },
                    bedAlive: false,
                    aliveCount: 0,
                    eliminatedCount: 0,
                };
            }
            const rawProb = rawProbs[i];
            const prevProb = prevProbs.get(team) ?? rawProb;
            let smoothedProb = EMA_ALPHA * rawProb + (1 - EMA_ALPHA) * prevProb;
            if (state.alivePlayers.size === 0 && !state.bedAlive) smoothedProb = 0;
            else smoothedProb = Math.max(smoothedProb, MIN_PROBABILITY);
            prevProbs.set(team, smoothedProb);
            return { team, probability: smoothedProb, power, bedAlive: state.bedAlive, aliveCount: state.alivePlayers.size, eliminatedCount: state.eliminatedPlayers.size };
        });

        const probSum = teamFrames.reduce((s, f) => s + f.probability, 0);
        if (probSum > 0) teamFrames.forEach(f => { f.probability /= probSum; });

        const leading = teamFrames.reduce((best, f) => f.probability > (best?.probability ?? 0) ? f : best, null as TeamPredictionFrame | null);

        const swingEvents: PredictionSwingEvent[] = [];
        if (frames.length > 0) {
            const prevFrame = frames[frames.length - 1];
            teamFrames.forEach(tf => {
                const prevTeam = prevFrame.teams.find(t => t.team === tf.team);
                if (prevTeam) {
                    const delta = tf.probability - prevTeam.probability;
                    if (Math.abs(delta) >= SWING_THRESHOLD) {
                        const state = teamStates.get(tf.team);
                        if (!state) return;
                        let reason = '';
                        if (!prevTeam.bedAlive && tf.bedAlive) reason = 'bed_restored';
                        else if (prevTeam.bedAlive && !tf.bedAlive) reason = 'bed_destroyed';
                        else if (state.recentFinalKills > 0) reason = 'final_kill';
                        else if (state.recentKills > 2) reason = 'kill_streak';
                        else if (state.recentDeaths > 2) reason = 'death_streak';
                        else reason = 'power_shift';
                        swingEvents.push({ tick, team: tf.team, deltaProbability: delta, reason });
                    }
                }
            });
        }

        frames.push({ tick, teams: teamFrames, leadingTeam: leading?.team ?? null, swingEvents });
    }

    const impactEvents = attributeImpactEvents(pre, frames, teamColors, teamLabels, tickRate);
    const playerContributions = buildPlayerContributions(impactEvents, pre);

    return { frames, impactEvents, playerContributions, teamColors, teamLabels, teams };
};

// ?? Lookup helpers ??

export const getPredictionAtTick = (state: WinPredictionState, tick: number): PredictionFrame | null => {
    if (state.frames.length === 0) return null;
    let best = state.frames[0];
    for (const frame of state.frames) { if (frame.tick > tick) break; best = frame; }
    return best;
};

export const getSwingEvents = (state: WinPredictionState): PredictionSwingEvent[] =>
    state.frames.flatMap(f => f.swingEvents);

export const getImpactEvents = (state: WinPredictionState): WinPredictionImpactEvent[] =>
    state.impactEvents;
