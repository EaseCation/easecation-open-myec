import type { ReplayVisualizationDataset } from './replayViewer.types';
import type { PlayerElimination } from './replayViewer.types';
import { buildBedDefenseEvents, getPlayerBedDefenseScoreAtTick, normalizePlayerBedDefenseContribution } from './bedDefense.utils';
import { getPlayerTeamColor, resolveTeamLabel } from './replayViewer.utils';

// -- Types --

export interface PlayerRealtimeRating {
    playerId: string;
    name: string;
    teamId: string;
    teamName: string;
    teamColor: string;
    rating: number;
    globalRank: number;
    teamRank: number;
    kills: number;
    deaths: number;
    assists: number;
    finalKills: number;
    bedBreaks: number;
    bedDefenseScore: number;
    alive: boolean;
    eliminated: boolean;
    eliminatedAtTick?: number;
    ratingDelta60s?: number;
    contributionScore?: number;
}

export interface PlayerRealtimeRatingFrame {
    tick: number;
    timeSec: number;
    players: PlayerRealtimeRating[];
}

// -- Rating formula weights --

const W_BASE = 1.00;
const W_KILL = 0.08;
const W_FINAL_KILL = 0.18;
const W_BED_BREAK = 0.14;
const W_BED_DEFENSE = 0.16;
const W_DEATH = -0.07;
const W_ALIVE_BONUS = 0.06;
const W_ELIMINATED_PENALTY = -0.12;
const W_CONTRIB = 0.30; // scaled by contributionScore (0~1)

const SAMPLE_INTERVAL_TICKS = 40; // ~2 seconds at 20 tps

// -- Helpers --

const computeRating = (
    kills: number,
    deaths: number,
    finalKills: number,
    bedBreaks: number,
    bedDefenseScore: number,
    alive: boolean,
    eliminated: boolean,
    contributionScore: number,
): number => {
    let r = W_BASE;
    r += kills * W_KILL;
    r += finalKills * W_FINAL_KILL;
    r += bedBreaks * W_BED_BREAK;
    r += normalizePlayerBedDefenseContribution(bedDefenseScore) * W_BED_DEFENSE;
    r += deaths * W_DEATH;
    if (alive) r += W_ALIVE_BONUS;
    if (eliminated) r += W_ELIMINATED_PENALTY;
    r += contributionScore * W_CONTRIB;
    return Math.max(0.30, Math.min(2.50, Math.round(r * 100) / 100));
};

// -- Preprocessing --

type PreprocessedPlayer = {
    id: string;
    nickname: string;
    teamId: string;
    teamName: string;
    teamColor: string;
};

type PlayerAccum = {
    kills: number;
    deaths: number;
    finalKills: number;
    bedBreaks: number;
};

const preprocessPlayers = (data: ReplayVisualizationDataset): PreprocessedPlayer[] => {
    return data.players
        .filter(p => (p as { role?: string }).role !== 'spectator')
        .map(p => ({
            id: p.id,
            nickname: p.nickname,
            teamId: p.team ?? 'none',
            teamName: resolveTeamLabel(p.team ?? '', p.teamLabel),
            teamColor: getPlayerTeamColor(p),
        }));
};

const preprocessEvents = (data: ReplayVisualizationDataset) => {
    const sorted = [...data.events].sort((a, b) => a.tick - b.tick);

    // Bed destroy ticks per team
    const bedDestroyTicks = new Map<string, number>();
    for (const e of sorted) {
        if (e.type === 'bed_destroy' && e.team) {
            bedDestroyTicks.set(String(e.team), e.tick);
        }
    }

    // Player elimination ticks
    const playerElimTicks = new Map<string, number>();
    const bedDestroyedAt = new Map<string, number>();
    const teamByPlayer = new Map<string, string>();
    // Build teamByPlayer from data
    for (const p of data.players) {
        teamByPlayer.set(p.id, p.team ?? 'none');
    }
    for (const e of sorted) {
        if (e.type === 'bed_destroy' && e.team) {
            bedDestroyedAt.set(String(e.team), e.tick);
        }
        if (e.type === 'team_wipe' && e.team) {
            const wiped = String(e.team);
            for (const p of data.players) {
                if ((p.team ?? 'none') === wiped && !playerElimTicks.has(p.id)) {
                    playerElimTicks.set(p.id, e.tick);
                }
            }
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
    }

    return { sorted, bedDestroyTicks, playerElimTicks, teamByPlayer };
};

// -- Main: build frames --

export const buildPlayerRatingFrames = (
    data: ReplayVisualizationDataset,
    eliminations: Map<string, PlayerElimination>,
): PlayerRealtimeRatingFrame[] => {
    const players = preprocessPlayers(data);
    const { sorted: sortedEvents, playerElimTicks } = preprocessEvents(data);
    const bedDefenseEvents = buildBedDefenseEvents(data);

    // Sample ticks
    const sampleTicks: number[] = [];
    for (let tick = 0; tick <= data.durationTicks; tick += SAMPLE_INTERVAL_TICKS) {
        sampleTicks.push(tick);
    }
    if (sampleTicks.length === 0 || sampleTicks[sampleTicks.length - 1] !== data.durationTicks) {
        sampleTicks.push(data.durationTicks);
    }

    // Accumulate stats up to each sample tick
    const frames: PlayerRealtimeRatingFrame[] = [];
    const accum = new Map<string, PlayerAccum>();
    for (const p of players) {
        accum.set(p.id, { kills: 0, deaths: 0, finalKills: 0, bedBreaks: 0 });
    }

    // Pre-sort kill events for efficient processing
    const killEvents = sortedEvents.filter(e => e.type === 'player_kill' || e.type === 'first_blood');
    const bedEvents = sortedEvents.filter(e => e.type === 'bed_destroy');
    let killIdx = 0;
    let bedIdx = 0;

    // Rating history for 60s delta (ring buffer of {tick, rating} per player)
    const ratingHistory = new Map<string, Array<{ tick: number; rating: number }>>();

    for (const sampleTick of sampleTicks) {
        // Process kill events up to sampleTick
        while (killIdx < killEvents.length && killEvents[killIdx].tick <= sampleTick) {
            const e = killEvents[killIdx];
            if (e.actor) {
                const a = accum.get(e.actor);
                if (a) {
                    a.kills++;
                    // Check if this is a final kill
                    const elimTick = playerElimTicks.get(e.victim ?? '');
                    if (elimTick !== undefined && elimTick === e.tick) {
                        a.finalKills++;
                    }
                }
            }
            if (e.victim) {
                const v = accum.get(e.victim);
                if (v) v.deaths++;
            }
            killIdx++;
        }

        // Process bed events up to sampleTick
        while (bedIdx < bedEvents.length && bedEvents[bedIdx].tick <= sampleTick) {
            const e = bedEvents[bedIdx];
            if (e.actor) {
                const a = accum.get(e.actor);
                if (a) a.bedBreaks++;
            }
            bedIdx++;
        }

        // Build frame
        const framePlayers: PlayerRealtimeRating[] = players.map(p => {
            const stats = accum.get(p.id) ?? { kills: 0, deaths: 0, finalKills: 0, bedBreaks: 0 };
            const elimTick = playerElimTicks.get(p.id) ?? eliminations.get(p.id)?.tick;
            const eliminated = elimTick !== undefined && elimTick <= sampleTick;
            const alive = !eliminated;
            const bedDefenseScore = getPlayerBedDefenseScoreAtTick(bedDefenseEvents, p.id, sampleTick);

            const rating = computeRating(
                stats.kills, stats.deaths, stats.finalKills, stats.bedBreaks,
                bedDefenseScore, alive, eliminated, 0,
            );

            // 60s delta
            const deltaTick = sampleTick - 1200; // 60 sec * 20 tps
            const hist = ratingHistory.get(p.id) ?? [];
            let ratingDelta60s: number | undefined;
            if (hist.length > 0) {
                // Find closest rating at or before deltaTick
                let oldRating = hist[0].rating;
                for (const h of hist) {
                    if (h.tick <= deltaTick) oldRating = h.rating;
                    else break;
                }
                ratingDelta60s = Math.round((rating - oldRating) * 100) / 100;
            }

            // Update history
            let h = ratingHistory.get(p.id);
            if (!h) {
                h = [];
                ratingHistory.set(p.id, h);
            }
            // Only keep last 200 entries
            if (h.length > 200) h.splice(0, h.length - 200);
            h.push({ tick: sampleTick, rating });

            return {
                playerId: p.id,
                name: p.nickname,
                teamId: p.teamId,
                teamName: p.teamName,
                teamColor: p.teamColor,
                rating,
                globalRank: 0, // filled below
                teamRank: 0, // filled below
                kills: stats.kills,
                deaths: stats.deaths,
                assists: 0,
                finalKills: stats.finalKills,
                bedBreaks: stats.bedBreaks,
                bedDefenseScore,
                alive,
                eliminated,
                eliminatedAtTick: elimTick,
                ratingDelta60s,
                contributionScore: 0,
            };
        });

        // Sort and assign ranks
        framePlayers.sort((a, b) => b.rating - a.rating || b.kills - a.kills);
        framePlayers.forEach((p, i) => { p.globalRank = i + 1; });

        // Team ranks
        const byTeam = new Map<string, PlayerRealtimeRating[]>();
        for (const fp of framePlayers) {
            if (!byTeam.has(fp.teamId)) byTeam.set(fp.teamId, []);
            const teamGroup = byTeam.get(fp.teamId);
            if (teamGroup) teamGroup.push(fp);
        }
        for (const teamPlayers of byTeam.values()) {
            teamPlayers.forEach((p, i) => { p.teamRank = i + 1; });
        }

        frames.push({
            tick: sampleTick,
            timeSec: Math.round(sampleTick / (data.tickRate ?? 20)),
            players: framePlayers,
        });
    }

    return frames;
};

// -- Lookup helpers --

export const getRatingFrameAtTick = (
    frames: PlayerRealtimeRatingFrame[],
    tick: number,
): PlayerRealtimeRatingFrame | null => {
    if (frames.length === 0) return null;
    let best = frames[0];
    for (const f of frames) {
        if (f.tick > tick) break;
        best = f;
    }
    return best;
};

export const formatRating = (rating: number): string => rating.toFixed(2);

export const getRatingColor = (rating: number): string => {
    if (rating >= 1.30) return '#22c55e';
    if (rating >= 1.00) return '#38bdf8';
    if (rating >= 0.80) return '#f59e0b';
    return '#ef4444';
};
