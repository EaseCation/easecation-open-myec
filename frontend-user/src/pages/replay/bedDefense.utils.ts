import type { ReplayVisualizationDataset } from './replayViewer.types';

export type BedDefenseEvent = {
    tick: number;
    teamId: string;
    playerId: string;
    blockName: string;
    x: number;
    y: number;
    z: number;
    score: number;
};

const BED_DEFENSE_RADIUS = 7.5;
const BUILDER_ATTRIBUTION_RADIUS = 8;
const TEAM_DEFENSE_SCORE_CAP = 18;
const PLAYER_DEFENSE_SCORE_CAP = 10;

const normalizeBlockName = (blockName: string): string => blockName.toLowerCase();

const getBlockDefenseWeight = (blockName: string): number => {
    const name = normalizeBlockName(blockName);
    if (name.includes('obsidian')) return 1.45;
    if (name.includes('end_stone')) return 1.15;
    if (name.includes('glass')) return 0.9;
    if (name.includes('wood') || name.includes('planks')) return 0.85;
    if (name.includes('clay') || name.includes('terracotta')) return 0.75;
    if (name.includes('wool')) return 0.55;
    if (name.includes('ladder')) return 0.25;
    if (name.includes('air') || name.includes('water') || name.includes('lava') || name.includes('fire')) return 0;
    return 0.35;
};

const distance2d = (ax: number, az: number, bx: number, bz: number): number =>
    Math.hypot(ax - bx, az - bz);

const positionAtTick = (
    points: Array<{ tick: number; x: number; z: number }>,
    tick: number,
): { x: number; z: number } | null => {
    if (points.length === 0) return null;
    let pos = points[0];
    for (const point of points) {
        if (point.tick > tick) break;
        pos = point;
    }
    return pos;
};

export const buildBedDefenseEvents = (data: ReplayVisualizationDataset): BedDefenseEvent[] => {
    const beds = data.landmarks?.beds ?? [];
    if (beds.length === 0 || !data.blockDiffs?.length) return [];

    const teamByPlayer = new Map(data.players.map(player => [player.id, player.team ?? 'none']));
    const tracksByPlayer = new Map(data.tracks.map(track => [track.playerId, track.points]));
    const creditedByCoord = new Set<string>();
    const events: BedDefenseEvent[] = [];

    const sortedDiffs = [...data.blockDiffs].sort((left, right) => left.tick - right.tick);
    for (const diff of sortedDiffs) {
        if (diff.action !== 'set') continue;
        const blockWeight = getBlockDefenseWeight(diff.blockName);
        if (blockWeight <= 0) continue;

        const nearestBed = beds
            .filter(bed => bed.team)
            .map(bed => ({
                teamId: String(bed.team),
                bed,
                distance: distance2d(diff.x + 0.5, diff.z + 0.5, bed.x, bed.z),
            }))
            .filter(item => item.distance <= BED_DEFENSE_RADIUS)
            .sort((left, right) => left.distance - right.distance)[0];
        if (!nearestBed) continue;

        let bestPlayerId: string | null = null;
        let bestDistance = Infinity;
        for (const [playerId, points] of tracksByPlayer.entries()) {
            if (teamByPlayer.get(playerId) !== nearestBed.teamId) continue;
            const pos = positionAtTick(points, diff.tick);
            if (!pos) continue;
            const playerDistance = distance2d(pos.x, pos.z, diff.x + 0.5, diff.z + 0.5);
            if (playerDistance < bestDistance) {
                bestPlayerId = playerId;
                bestDistance = playerDistance;
            }
        }
        if (!bestPlayerId || bestDistance > BUILDER_ATTRIBUTION_RADIUS) continue;

        const coordKey = `${nearestBed.teamId}:${diff.x}:${diff.y}:${diff.z}`;
        if (creditedByCoord.has(coordKey)) continue;
        creditedByCoord.add(coordKey);

        const heightWeight = nearestBed.bed.y == null || Math.abs(diff.y - nearestBed.bed.y) <= 2 ? 1 : 0.65;
        const proximityWeight = 1 - Math.min(nearestBed.distance, BED_DEFENSE_RADIUS) / (BED_DEFENSE_RADIUS * 1.8);
        events.push({
            tick: diff.tick,
            teamId: nearestBed.teamId,
            playerId: bestPlayerId,
            blockName: diff.blockName,
            x: diff.x,
            y: diff.y,
            z: diff.z,
            score: Math.max(0.1, blockWeight * heightWeight * proximityWeight),
        });
    }

    return events;
};

export const getPlayerBedDefenseScoreAtTick = (
    events: BedDefenseEvent[],
    playerId: string,
    tick: number,
): number => {
    const score = events
        .filter(event => event.playerId === playerId && event.tick <= tick)
        .reduce((sum, event) => sum + event.score, 0);
    return Math.min(PLAYER_DEFENSE_SCORE_CAP, score);
};

export const getTeamBedDefenseScoreAtTick = (
    events: BedDefenseEvent[],
    teamId: string,
    tick: number,
): number => {
    const score = events
        .filter(event => event.teamId === teamId && event.tick <= tick)
        .reduce((sum, event) => sum + event.score, 0);
    return Math.min(TEAM_DEFENSE_SCORE_CAP, score);
};

export const normalizePlayerBedDefenseContribution = (score: number): number =>
    Math.min(1, score / PLAYER_DEFENSE_SCORE_CAP);

export const normalizeTeamBedDefenseContribution = (score: number): number =>
    Math.min(1, score / TEAM_DEFENSE_SCORE_CAP);
