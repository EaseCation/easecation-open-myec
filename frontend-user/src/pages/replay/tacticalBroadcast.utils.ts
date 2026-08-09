import { gLang } from '@common/language';
import type { BroadcastDensity, BroadcastLevel, TacticalBroadcast } from './tacticalBroadcast.types';
import type { WinPredictionState } from './winPrediction.types';
import type { ReplayVisualizationDataset } from './replayViewer.types';
import { formatWeaponName, getWeaponAtTick } from './replayViewer.utils';

const TICK_RATE = 20;

const getLevel = (severity: string, absDelta: number, eventType: string): BroadcastLevel => {
    const minLevelForType: Record<string, BroadcastLevel> = {
        bed_destroyed: 'key',
        final_kill: 'key',
        team_eliminated: 'major',
        game_end: 'decisive',
        lead_change: 'key',
    };
    const minLevel = minLevelForType[eventType] || 'normal';

    let computed: BroadcastLevel = 'normal';
    if (severity === 'decisive' || absDelta >= 0.40) computed = 'decisive';
    else if (severity === 'major' || absDelta >= 0.20) computed = 'major';
    else if (severity === 'key' || absDelta >= 0.10) computed = 'key';

    const rank: Record<BroadcastLevel, number> = { normal: 0, key: 1, major: 2, decisive: 3 };
    return rank[computed] >= rank[minLevel] ? computed : minLevel;
};

const getDurationMs = (level: BroadcastLevel): number => {
    switch (level) {
        case 'decisive': return 3200;
        case 'major': return 2800;
        case 'key': return 2200;
        default: return 1800;
    }
};

export const shouldIncludeBroadcast = (level: BroadcastLevel, density: BroadcastDensity): boolean => {
    if (density === 'all') return true;
    if (density === 'major_only') return level === 'major' || level === 'decisive';
    return level !== 'normal';
};

const formatDelta = (delta: number): string => {
    const pct = Math.round(Math.abs(delta) * 100);
    return delta >= 0 ? `+${pct}%` : `-${pct}%`;
};

const buildBubbleTitle = (
    type: string,
    actorName: string | null,
    targetName: string | null,
    actorLabel: string,
    targetLabel: string,
    weaponName?: string | null,
): string => {    const actor = actorName || actorLabel || gLang('tacticalAnalysis.replayLabels.unknownPlayer');    const target = targetName || targetLabel || gLang('tacticalAnalysis.replayLabels.unknownPlayer');    const weapon = weaponName ? ` ${gLang('tacticalAnalysis.replayLabels.use')}${weaponName}` : '';
    switch (type) {
        case 'bed_destroyed':
            return gLang('replayViewer.broadcast.bubbleTitle.bedDestroyed', { actor, target: targetLabel });
        case 'final_kill':
            return gLang('replayViewer.broadcast.bubbleTitle.finalKill', { actor, weapon, target });
        case 'team_eliminated':
            return gLang('replayViewer.broadcast.bubbleTitle.teamEliminated', { target: targetLabel });
        case 'lead_change':
            return gLang('replayViewer.broadcast.bubbleTitle.leadChange', { actor: actorLabel, target: targetLabel });
        case 'game_end':
            return gLang('replayViewer.broadcast.bubbleTitle.gameEnd', { actor: actorLabel });
        case 'kill':
            return gLang('replayViewer.broadcast.bubbleTitle.kill', { actor, weapon, target });
        default:
            return gLang('replayViewer.broadcast.bubbleTitle.default', { actor: actorLabel });
    }
};

const buildBubbleDelta = (
    type: string, delta: number, affectedLabel: string, targetLabel: string,
): string => {
    const d = formatDelta(delta);
    if (type === 'bed_destroyed') return `${targetLabel} ${d}`;
    if (type === 'team_eliminated') return `${targetLabel} 0%`;
    if (type === 'game_end') return `${affectedLabel} 100%`;
    return `${affectedLabel} ${d}`;
};

const buildBannerSubtitle = (
    type: string,
    actorName: string | null,
    targetName: string | null,
    actorLabel: string,
    targetLabel: string,
    weaponName?: string | null,
): string => {    const actor = actorName || actorLabel || gLang('tacticalAnalysis.replayLabels.unknownPlayer');    const target = targetName || targetLabel || gLang('tacticalAnalysis.replayLabels.unknownTarget');    const weapon = weaponName ? `${gLang('tacticalAnalysis.replayLabels.weaponPrefix')}${weaponName}` : '';
    switch (type) {
        case 'bed_destroyed':
            return gLang('replayViewer.broadcast.subtitle.bedDestroyed', { actor, target: targetLabel });
        case 'final_kill':
            return actorName
                ? gLang('replayViewer.broadcast.subtitle.finalKillByActor', { actor, target, weapon })
                : gLang('replayViewer.broadcast.subtitle.finalKill');
        case 'team_eliminated':
            return gLang('replayViewer.broadcast.subtitle.teamEliminated');
        case 'lead_change':
            return gLang('replayViewer.broadcast.subtitle.leadChange');
        case 'game_end':
            return gLang('replayViewer.broadcast.subtitle.gameEnd');
        case 'kill':
            return '';
        default:
            return '';
    }
};

export const generateTacticalBroadcasts = (
    data: ReplayVisualizationDataset,
    prediction: WinPredictionState,
): TacticalBroadcast[] => {
    const broadcasts: TacticalBroadcast[] = [];
    const bedByTeam = new Map<string, { x: number; z: number }>();
    (data.landmarks?.beds ?? []).forEach(b => {
        if (b.team) bedByTeam.set(b.team, { x: b.x, z: b.z });
    });

    let idCounter = 0;
    for (const imp of prediction.impactEvents) {
        const absDelta = Math.abs(imp.delta);
        const level = getLevel(imp.severity, absDelta, imp.type);
        const teamLabel = imp.affectedTeamId ? (prediction.teamLabels[imp.affectedTeamId] ?? imp.affectedTeamId) : '';
        const targetLabel = imp.targetTeamId ? (prediction.teamLabels[imp.targetTeamId] ?? imp.targetTeamId) : '';
        const actorLabel = imp.actorTeamId ? (prediction.teamLabels[imp.actorTeamId] ?? imp.actorTeamId) : '';
        const actorTeamColor = imp.actorTeamId ? (prediction.teamColors[imp.actorTeamId] ?? '#888') : '#888';

        let worldX: number | null = null;
        let worldZ: number | null = null;
        if (imp.actorPlayerId) {
            const track = data.tracks.find(t => t.playerId === imp.actorPlayerId);
            if (track && track.points.length > 0) {
                let pos = track.points[0];
                for (const p of track.points) { if (p.tick > imp.tick) break; pos = p; }
                worldX = pos.x; worldZ = pos.z;
            }
        }
        if (imp.type === 'bed_destroyed' && imp.targetTeamId) {
            const bedPos = bedByTeam.get(imp.targetTeamId);
            if (bedPos) { worldX = bedPos.x; worldZ = bedPos.z; }
        }

        const weaponItemId = (imp.type === 'kill' || imp.type === 'final_kill') && imp.actorPlayerId
            ? getWeaponAtTick(data.equipmentTimelines, imp.actorPlayerId, imp.tick)
            : null;
        const weaponName = formatWeaponName(weaponItemId);

        broadcasts.push({
            id: `bcast-${idCounter++}`,
            tick: imp.tick,
            timeSec: imp.timeSec,
            type: imp.type,
            level,
            title: buildBubbleTitle(imp.type, imp.actorName, imp.targetName, actorLabel, targetLabel, weaponName),
            subtitle: buildBannerSubtitle(imp.type, imp.actorName, imp.targetName, actorLabel, targetLabel, weaponName),
            deltaText: buildBubbleDelta(imp.type, imp.delta, teamLabel, targetLabel),
            teamId: imp.affectedTeamId,
            teamColor: imp.affectedTeamId ? (prediction.teamColors[imp.affectedTeamId] ?? '#888') : '#888',
            worldX, worldZ,
            actorPlayerId: imp.actorPlayerId,
            actorName: imp.actorName,
            actorTeamId: imp.actorTeamId,
            actorTeamColor,
            targetPlayerId: imp.targetPlayerId,
            targetName: imp.targetName,
            targetTeamId: imp.type === 'bed_destroyed' ? imp.targetTeamId : null,
            targetTeamColor: imp.targetTeamId ? (prediction.teamColors[imp.targetTeamId] ?? null) : null,
            targetTeamLabel: targetLabel || null,
            weaponItemId,
            weaponName,
            durationMs: getDurationMs(level),
        });
    }
    return broadcasts;
};

export const getActiveBroadcasts = (
    broadcasts: TacticalBroadcast[],
    currentTick: number,
    density: BroadcastDensity,
    maxVisible: number = 2,
): TacticalBroadcast[] => {
    const filtered = broadcasts.filter(b => {
        if (!shouldIncludeBroadcast(b.level, density)) return false;
        const tickDelta = currentTick - b.tick;
        return tickDelta >= 0 && tickDelta < (b.durationMs / 1000) * TICK_RATE;
    });
    const priority: Record<string, number> = { decisive: 0, major: 1, key: 2, normal: 3 };
    filtered.sort((a, b) => (priority[a.level] ?? 9) - (priority[b.level] ?? 9));
    return filtered.slice(0, maxVisible);
};

export const getBroadcastsAtTick = (
    broadcasts: TacticalBroadcast[],
    tick: number,
    windowTicks: number = 40,
): TacticalBroadcast[] => {
    return broadcasts.filter(b => Math.abs(b.tick - tick) <= windowTicks);
};
