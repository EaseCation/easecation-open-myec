import { gLang } from '@common/language';
import { formatGameName } from '../../utils/formatGameName';
import type {
    EquipmentTimelineEntry,
    EventFilter,
    LayerKey,
    PlayerElimination,
    ReplayVisualizationBorder,
    ReplayVisualizationDataset,
    ReplayVisualizationEvent,
    ReplayVisualizationTrackPoint,
} from './replayViewer.types';

export const TRAIL_TICKS = 520;
export const KILL_ICON_TICKS = 48;
export const PLAYER_ICON_SIZE = 18;
export const FOCUSED_PLAYER_ICON_SIZE = 23;
export const DEFAULT_VIEW_ZOOM = 1;
export const MIN_VIEW_ZOOM = 0.85;
export const MAX_VIEW_ZOOM = 3.2;

export type ReplayViewOffset = {
    x: number;
    z: number;
};

export const TEAM_LABEL_KEYS: Record<string, string> = {
    red: 'replayViewer.team.red',
    blue: 'replayViewer.team.blue',
    green: 'replayViewer.team.green',
    yellow: 'replayViewer.team.yellow',
    white: 'replayViewer.team.white',
    pink: 'replayViewer.team.pink',
    aqua: 'replayViewer.team.aqua',
    gray: 'replayViewer.team.gray',
    none: 'replayViewer.team.none',
};

export const TEAM_COLORS: Record<string, string> = {
    red: '#FF5555',
    blue: '#5555FF',
    green: '#55AA55',
    yellow: '#FFFF55',
    white: '#F0F0F0',
    pink: '#FF55FF',
    aqua: '#55FFFF',
    gray: '#AAAAAA',
    orange: '#FFAA00',
    purple: '#AA00AA',
    light_purple: '#CC88FF',
    dark_red: '#AA0000',
    dark_blue: '#0000AA',
    dark_green: '#006600',
    dark_aqua: '#008B8B',
    dark_gray: '#555555',
    dark_purple: '#660066',
    magenta: '#FF00FF',
    light_blue: '#55AAFF',
    light_green: '#88FF88',
    light_gray: '#CCCCCC',
    none: '#888888',
};

const TEAM_LABEL_FALLBACK_KEYS: Record<string, string> = {
    red: 'replayViewer.teamFull.red',
    blue: 'replayViewer.teamFull.blue',
    green: 'replayViewer.teamFull.green',
    yellow: 'replayViewer.teamFull.yellow',
    white: 'replayViewer.teamFull.white',
    pink: 'replayViewer.teamFull.pink',
    aqua: 'replayViewer.teamFull.aqua',
    gray: 'replayViewer.teamFull.gray',
    orange: 'replayViewer.teamFull.orange',
    purple: 'replayViewer.teamFull.purple',
    light_purple: 'replayViewer.teamFull.light_purple',
    dark_red: 'replayViewer.teamFull.dark_red',
    dark_blue: 'replayViewer.teamFull.dark_blue',
    dark_green: 'replayViewer.teamFull.dark_green',
    dark_aqua: 'replayViewer.teamFull.dark_aqua',
    dark_gray: 'replayViewer.teamFull.dark_gray',
    dark_purple: 'replayViewer.teamFull.dark_purple',
    magenta: 'replayViewer.teamFull.magenta',
    light_blue: 'replayViewer.teamFull.light_blue',
    light_green: 'replayViewer.teamFull.light_green',
    light_gray: 'replayViewer.teamFull.light_gray',
    none: '',
};

/** Resolve a team label from backend teamLabel or fallback by team key */
export const resolveTeamLabel = (team: string, teamLabel?: string | null): string => {
    const teamKey = team.trim().toLowerCase().replace(/\s+/g, '_');
    // 1. If team key is a known color, always use our translation
    if (teamKey && TEAM_LABEL_FALLBACK_KEYS[teamKey]) return gLang(TEAM_LABEL_FALLBACK_KEYS[teamKey]);
    // 2. If backend teamLabel looks like a raw key (lowercase + underscores), try to translate it
    const label = teamLabel?.trim();
    if (label) {
        const labelKey = label.toLowerCase().replace(/\s+/g, '_');
        if (TEAM_LABEL_FALLBACK_KEYS[labelKey]) return gLang(TEAM_LABEL_FALLBACK_KEYS[labelKey]);
        return label;
    }
    // 3. Fallback to raw team string
    return team;
};

export const getPlayerTeamColor = (player: { team?: string | null; color?: string }): string => {
    const team = player.team?.trim().toLowerCase().replace(/\s+/g, '_') ?? '';
    // Prefer our curated color map for known teams (backend color may be wrong for non-standard teams)
    if (team && TEAM_COLORS[team]) return TEAM_COLORS[team];
    // Fallback to API color
    if (player.color) return player.color;
    return '#888888';
};

export const EVENT_LABEL_KEYS: Record<string, string> = {
    bed_destroy: 'replayViewer.event.bedDestroy',
    player_kill: 'replayViewer.event.playerKill',
    first_blood: 'replayViewer.event.firstBlood',
    team_wipe: 'replayViewer.event.teamWipe',
    match_end: 'replayViewer.event.matchEnd',
    match_win: 'replayViewer.event.matchWin',
};


export const formatTime = (tick: number, tickRate = 20) => {
    const totalSeconds = Math.max(0, Math.floor(tick / tickRate));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

export const formatReplayStartDate = (value: string | null | undefined) => {
    if (!value) return gLang('replayViewer.unknownStartTime');
    const date = new Date(value.includes('T') ? value : value.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return value;
    return date
        .toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        })
        .replace(/\//g, '-');
};

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const parsePositiveInteger = (value: unknown): number | null => {
    const numericValue = Number(value);
    return Number.isInteger(numericValue) && numericValue > 0 ? numericValue : null;
};

export const normalizeEcid = (value: unknown): string =>
    typeof value === 'string' ? value.trim().toLowerCase() : '';

const cleanDisplayName = (value: string | null | undefined): string | null => {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    return trimmed.startsWith('$$') && trimmed.endsWith('$$') ? null : trimmed;
};

const fallbackMapName = (value: string | null | undefined): string | null => {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    const segments = trimmed.split('/').filter(Boolean);
    return segments.length > 0 ? segments[segments.length - 1] : trimmed;
};

export const getReplayGameName = (data: ReplayVisualizationDataset) => {
    const gameId = cleanDisplayName(data.game) || cleanDisplayName(data.gameName);
    if (gameId) {
        return formatGameName(gameId);
    }
    return gLang('replayViewer.unknownGame');
};

export const getReplayMapName = (data: ReplayVisualizationDataset) =>
    cleanDisplayName(data.mapNameZh) ||
    cleanDisplayName(data.mapNameEn) ||
    cleanDisplayName(data.mapName) ||
    fallbackMapName(data.map) ||
    cleanDisplayName(data.map) ||
    gLang('replayViewer.unknownMap');

export const getReplayRecordGameName = (record: { game?: string | null }) => {
    const gameId = cleanDisplayName(record.game);
    return gameId ? formatGameName(gameId) : gLang('replayViewer.unknownGame');
};

export const getReplayRecordMapName = (record: {
    map?: string | null;
    mapNameEn?: string | null;
    mapNameZh?: string | null;
}) =>
    cleanDisplayName(record.mapNameZh) ||
    cleanDisplayName(record.mapNameEn) ||
    fallbackMapName(record.map) ||
    cleanDisplayName(record.map) ||
    gLang('replayViewer.unknownMap');

const expandBounds = (
    base: ReplayVisualizationBorder | null,
    next: ReplayVisualizationBorder | null | undefined
): ReplayVisualizationBorder | null => {
    if (!next) return base;
    if (!base) return next;
    return {
        minX: Math.min(base.minX, next.minX),
        maxX: Math.max(base.maxX, next.maxX),
        minZ: Math.min(base.minZ, next.minZ),
        maxZ: Math.max(base.maxZ, next.maxZ),
    };
};

const expandBoundsByPoint = (
    base: ReplayVisualizationBorder | null,
    point: { x: number; z: number } | null | undefined
): ReplayVisualizationBorder | null => {
    if (!point) return base;
    return expandBounds(base, {
        minX: point.x,
        maxX: point.x,
        minZ: point.z,
        maxZ: point.z,
    });
};

const expandBoundsByLandmarks = (
    base: ReplayVisualizationBorder | null,
    landmarks: ReplayVisualizationDataset['landmarks']
): ReplayVisualizationBorder | null => {
    if (!landmarks) return base;
    let bounds = base;
    [...landmarks.spawns, ...landmarks.beds, ...landmarks.generators].forEach(point => {
        bounds = expandBoundsByPoint(bounds, point);
    });
    return bounds;
};

export const clampBoundsToSoftBorder = (
    bounds: ReplayVisualizationBorder | null | undefined,
    border: ReplayVisualizationBorder | null | undefined
): ReplayVisualizationBorder | null => {
    if (!bounds) return null;
    if (!border) return bounds;
    const borderWidth = Math.max(1, border.maxX - border.minX);
    const borderHeight = Math.max(1, border.maxZ - border.minZ);
    const margin = Math.max(16, Math.max(borderWidth, borderHeight) * 0.12);
    return {
        minX: clamp(bounds.minX, border.minX - margin, border.maxX + margin),
        maxX: clamp(bounds.maxX, border.minX - margin, border.maxX + margin),
        minZ: clamp(bounds.minZ, border.minZ - margin, border.maxZ + margin),
        maxZ: clamp(bounds.maxZ, border.minZ - margin, border.maxZ + margin),
    };
};

const percentile = (values: number[], ratio: number): number => {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = clamp(Math.round((sorted.length - 1) * ratio), 0, sorted.length - 1);
    return sorted[index];
};

const getTrackBounds = (
    data: ReplayVisualizationDataset,
    selectedPlayers: string[]
): ReplayVisualizationBorder | null => {
    const selectedIds = selectedPlayers.length > 0 ? new Set(selectedPlayers) : null;
    const points = data.tracks
        .filter(track => !selectedIds || selectedIds.has(track.playerId))
        .flatMap(track => track.points)
        .filter(point => Number.isFinite(point.x) && Number.isFinite(point.z));
    if (points.length === 0) return null;

    const xValues = points.map(point => point.x);
    const zValues = points.map(point => point.z);
    const trim = points.length >= 40 ? 0.025 : 0;
    return {
        minX: percentile(xValues, trim),
        maxX: percentile(xValues, 1 - trim),
        minZ: percentile(zValues, trim),
        maxZ: percentile(zValues, 1 - trim),
    };
};

const zoomBounds = (bounds: ReplayVisualizationBorder, zoom: number): ReplayVisualizationBorder => {
    const safeZoom = clamp(zoom, MIN_VIEW_ZOOM, MAX_VIEW_ZOOM);
    if (safeZoom <= 1) return bounds;
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerZ = (bounds.minZ + bounds.maxZ) / 2;
    const halfWidth = Math.max(12, (bounds.maxX - bounds.minX) / safeZoom / 2);
    const halfHeight = Math.max(12, (bounds.maxZ - bounds.minZ) / safeZoom / 2);
    return {
        minX: centerX - halfWidth,
        maxX: centerX + halfWidth,
        minZ: centerZ - halfHeight,
        maxZ: centerZ + halfHeight,
    };
};

const offsetBounds = (
    bounds: ReplayVisualizationBorder,
    viewOffset: ReplayViewOffset = { x: 0, z: 0 }
): ReplayVisualizationBorder => ({
    minX: bounds.minX + viewOffset.x,
    maxX: bounds.maxX + viewOffset.x,
    minZ: bounds.minZ + viewOffset.z,
    maxZ: bounds.maxZ + viewOffset.z,
});

export const getRenderBounds = (
    data: ReplayVisualizationDataset,
    selectedPlayers: string[],
    viewZoom: number,
    viewOffset: ReplayViewOffset = { x: 0, z: 0 }
): ReplayVisualizationBorder => {
    const landmarkBounds = expandBoundsByLandmarks(null, data.landmarks);
    let merged = expandBounds(getTrackBounds(data, selectedPlayers), landmarkBounds);
    merged = clampBoundsToSoftBorder(merged, data.landmarks?.border);
    if (!merged) return offsetBounds(data.bounds, viewOffset);
    const width = Math.max(1, merged.maxX - merged.minX);
    const height = Math.max(1, merged.maxZ - merged.minZ);
    const padding = Math.max(8, Math.min(24, Math.max(width, height) * 0.08));
    return offsetBounds(zoomBounds({
        minX: merged.minX - padding,
        maxX: merged.maxX + padding,
        minZ: merged.minZ - padding,
        maxZ: merged.maxZ + padding,
    }, viewZoom), viewOffset);
};

export const createProjector = (
    data: ReplayVisualizationDataset,
    width: number,
    height: number,
    selectedPlayers: string[],
    viewZoom: number,
    viewOffset: ReplayViewOffset = { x: 0, z: 0 }
) => {
    const padding = 42;
    const bounds = getRenderBounds(data, selectedPlayers, viewZoom, viewOffset);
    const worldWidth = Math.max(1, bounds.maxX - bounds.minX);
    const worldHeight = Math.max(1, bounds.maxZ - bounds.minZ);
    const scale = Math.min((width - padding * 2) / worldWidth, (height - padding * 2) / worldHeight);
    const drawWidth = worldWidth * scale;
    const drawHeight = worldHeight * scale;
    const offsetX = (width - drawWidth) / 2;
    const offsetY = (height - drawHeight) / 2;

    return {
        toCanvas(x: number, z: number) {
            return {
                x: offsetX + (x - bounds.minX) * scale,
                y: offsetY + (z - bounds.minZ) * scale,
            };
        },
        toWorld(x: number, y: number) {
            return {
                x: bounds.minX + (x - offsetX) / scale,
                z: bounds.minZ + (y - offsetY) / scale,
            };
        },
        scale,
        offsetX,
        offsetY,
        drawWidth,
        drawHeight,
        bounds,
    };
};

export const pointIndexAtTick = (points: ReplayVisualizationTrackPoint[], tick: number) => {
    let left = 0;
    let right = points.length - 1;
    let result = -1;
    while (left <= right) {
        const middle = Math.floor((left + right) / 2);
        if (points[middle].tick <= tick) {
            result = middle;
            left = middle + 1;
        } else {
            right = middle - 1;
        }
    }
    return result;
};

export const pointAtTick = (points: ReplayVisualizationTrackPoint[], tick: number) => {
    const index = pointIndexAtTick(points, tick);
    return index >= 0 ? points[index] : null;
};

export const pointRangeAtTick = (points: ReplayVisualizationTrackPoint[], startTick: number, endTick: number) => {
    const endIndex = pointIndexAtTick(points, endTick);
    if (endIndex < 0) return null;

    let left = 0;
    let right = endIndex;
    let startIndex = endIndex + 1;
    while (left <= right) {
        const middle = Math.floor((left + right) / 2);
        if (points[middle].tick >= startTick) {
            startIndex = middle;
            right = middle - 1;
        } else {
            left = middle + 1;
        }
    }

    return startIndex <= endIndex ? { startIndex, endIndex } : null;
};

export const getPlayerEliminations = (data: ReplayVisualizationDataset): Map<string, PlayerElimination> => {
    const teamByPlayer = new Map(data.players.map(player => [player.id, player.team ?? null]));
    const playersByTeam = new Map<string, string[]>();
    data.players.forEach(player => {
        if (!player.team) return;
        playersByTeam.set(player.team, [...(playersByTeam.get(player.team) ?? []), player.id]);
    });

    const bedDestroyedAt = new Map<string, number>();
    const eliminations = new Map<string, PlayerElimination>();
    const sortedEvents = data.events
        .map((event, index) => ({ event, index }))
        .sort((a, b) => a.event.tick - b.event.tick || a.index - b.index);

    sortedEvents.forEach(({ event }) => {
        const team = event.team ? String(event.team) : null;
        if (event.type === 'bed_destroy' && team) {
            bedDestroyedAt.set(team, event.tick);
            return;
        }

        if (event.type === 'player_kill' && event.victim) {
            const victimTeam = teamByPlayer.get(event.victim) ?? null;
            const destroyedTick = victimTeam ? bedDestroyedAt.get(victimTeam) : undefined;
            if (
                victimTeam &&
                destroyedTick !== undefined &&
                event.tick >= destroyedTick &&
                !eliminations.has(event.victim)
            ) {
                eliminations.set(event.victim, {
                    tick: event.tick,
                    team: victimTeam,
                    reason: 'finalDeath',
                });
            }
            return;
        }

        if (event.type === 'team_wipe' && team) {
            (playersByTeam.get(team) ?? []).forEach(playerId => {
                if (!eliminations.has(playerId)) {
                    eliminations.set(playerId, {
                        tick: event.tick,
                        team,
                        reason: 'teamWipe',
                    });
                }
            });
        }
    });

    return eliminations;
};


// Event priority & filtering

export const EVENT_TYPE_PRIORITY: Record<string, number> = {
    match_win: 0,
    bed_destroy: 1,
    team_wipe: 2,
    first_blood: 3,
    player_kill: 4,
    match_end: 5,
};

export const getEventPriority = (event: ReplayVisualizationEvent): number =>
    EVENT_TYPE_PRIORITY[event.type ?? ''] ?? 9;

export const getEventColor = (event: ReplayVisualizationEvent): string => {
    switch (event.type) {
        case 'bed_destroy': return '#e74c3c';
        case 'player_kill': return '#f39c12';
        case 'first_blood': return '#e74c3c';
        case 'team_wipe': return '#9b59b6';
        case 'match_win': return '#27ae60';
        case 'match_end': return '#95a5a6';
        default: return '#8a6842';
    }
};

export const filterEvents = (
    events: ReplayVisualizationEvent[],
    filter: EventFilter,
    focusedPlayerId: string | null
): ReplayVisualizationEvent[] => {
    switch (filter) {
        case 'bedDestroy':
            return events.filter(e => e.type === 'bed_destroy');
        case 'kill':
            return events.filter(e => e.type === 'player_kill' || e.type === 'first_blood');
        case 'teamWipe':
            return events.filter(e => e.type === 'team_wipe');
        case 'related':
            if (!focusedPlayerId) return events;
            return events.filter(
                e => e.actor === focusedPlayerId || e.victim === focusedPlayerId
            );
        default:
            return events;
    }
};

export const isKeyEventType = (type: string | null | undefined): boolean =>
    type === 'bed_destroy' || type === 'team_wipe' || type === 'match_win' || type === 'first_blood';

// Layer visibility helpers

export const LAYER_LABEL_KEYS: Record<LayerKey, string> = {
    outline: 'replayViewer.layer.outline',
    generators: 'replayViewer.layer.generators',
    beds: 'replayViewer.layer.beds',
    spawns: 'replayViewer.layer.spawns',
    blocks: 'replayViewer.layer.blocks',
    trails: 'replayViewer.layer.trails',
    killIcons: 'replayViewer.layer.killIcons',
};

// Equipment / weapon lookup

/**
 * The BedWars replay exporter serializes shears as cut sandstone in equipment
 * timelines. Normalize this server-side alias before any UI consumes it.
 */
const REPLAY_WEAPON_ID_ALIASES: Record<string, string> = {
    'minecraft:cut_sandstone': 'minecraft:shears',
    cut_sandstone: 'minecraft:shears',
};

const normalizeReplayWeaponId = (itemId: string | null | undefined): string | null => {
    if (!itemId) return null;
    return REPLAY_WEAPON_ID_ALIASES[itemId.toLowerCase()] ?? itemId;
};

/**
 * Look up a player's main hand item name at a given tick from the equipment timelines.
 * Returns null if no timeline is found for the player or if the player is empty-handed.
 */
export const getWeaponAtTick = (
    timelines: EquipmentTimelineEntry[] | undefined,
    playerId: string,
    tick: number,
): string | null => {
    if (!timelines) return null;
    const timeline = timelines.find(t => t.playerId === playerId);
    if (!timeline || timeline.changes.length === 0) return null;
    // Binary search for the last change at or before `tick`
    let lo = 0;
    let hi = timeline.changes.length - 1;
    let result = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        if (timeline.changes[mid].tick <= tick) {
            result = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return result >= 0 ? normalizeReplayWeaponId(timeline.changes[result].mainHandName) : null;
};

const normalizeKillCauseToItemId = (value?: string | null): string | null => {
    const source = value?.trim().toLowerCase();
    if (!source) return null;

    if (source.includes('cut_sandstone') || source.includes('cut sandstone')) return 'minecraft:shears';

    if (source.includes('tnt') || source.includes('primed_tnt') || source.includes(gLang('replayViewer.weaponAlias.tnt'))) {
        return 'minecraft:tnt';
    }
    if (
        source.includes('fire_charge') ||
        source.includes('fireball') ||
        source.includes('fire ball') ||
        source.includes(gLang('replayViewer.weaponAlias.fireCharge')) ||
        source.includes(gLang('replayViewer.weaponAlias.fireball')) ||
        source.includes(gLang('replayViewer.weaponAlias.fireballShort'))
    ) {
        return 'minecraft:fire_charge';
    }
    if (source.includes('crossbow') || source.includes(gLang('replayViewer.weaponAlias.crossbow'))) return 'minecraft:crossbow';
    if (source.includes('bow') || source.includes('arrow') || source.includes(gLang('replayViewer.weaponAlias.bow')) || source.includes(gLang('replayViewer.weaponAlias.arrow'))) {
        return 'minecraft:bow';
    }
    if (source.includes('fishing_rod') || source.includes('fishing rod') || source.includes(gLang('replayViewer.weaponAlias.fishingRod'))) {
        return 'minecraft:fishing_rod';
    }
    if (source.includes('shears') || source.includes(gLang('replayViewer.weaponAlias.shears'))) return 'minecraft:shears';
    if (
        source.includes('blaze_rod') ||
        source.includes('blaze rod') ||
        source.includes(gLang('replayViewer.weaponAlias.blazeRod')) ||
        source.includes(gLang('replayViewer.weaponAlias.knockbackStick'))
    ) {
        return 'minecraft:blaze_rod';
    }
    if (source.includes('netherite') || source.includes(gLang('replayViewer.weaponAlias.netheriteSword'))) return 'minecraft:netherite_sword';
    if (/(sword|axe|pickaxe|snowball|egg|trident|firework_rocket)/.test(source)) {
        return source.startsWith('minecraft:') ? source : `minecraft:${source}`;
    }
    return null;
};

/**
 * Resolve the actual kill source when replay events contain combat metadata.
 * Falling back to the main-hand item is only a last resort because projectile
 * and explosive kills often happen after the player has switched equipment.
 */
export const getKillWeaponAtEvent = (
    event: ReplayVisualizationEvent,
    timelines: EquipmentTimelineEntry[] | undefined
): string | null => {
    const explicitCause = [
        event.itemId,
        event.weaponId,
        event.killerItemId,
        event.damageType,
        event.damageSource,
        event.cause,
        event.label,
    ]
        .map(normalizeKillCauseToItemId)
        .find(Boolean);
    return explicitCause ?? getWeaponAtTick(timelines, event.actor ?? '', event.tick);
};

/**
 * Convert a Minecraft item ID like "minecraft:diamond_sword" to a short display name.
 * Strips the namespace, replaces underscores with spaces, and title-cases each word.
 */
const WEAPON_NAME_KEY_MAP: Record<string, string> = {
    'minecraft:wooden_sword': 'replayViewer.weapon.woodenSword',
    'minecraft:stone_sword': 'replayViewer.weapon.stoneSword',
    'minecraft:iron_sword': 'replayViewer.weapon.ironSword',
    'minecraft:gold_sword': 'replayViewer.weapon.goldSword',
    'minecraft:diamond_sword': 'replayViewer.weapon.diamondSword',
    'minecraft:netherite_sword': 'replayViewer.weapon.netheriteSword',
    'minecraft:wooden_axe': 'replayViewer.weapon.woodenAxe',
    'minecraft:stone_axe': 'replayViewer.weapon.stoneAxe',
    'minecraft:iron_axe': 'replayViewer.weapon.ironAxe',
    'minecraft:gold_axe': 'replayViewer.weapon.goldAxe',
    'minecraft:diamond_axe': 'replayViewer.weapon.diamondAxe',
    'minecraft:bow': 'replayViewer.weapon.bow',
    'minecraft:crossbow': 'replayViewer.weapon.crossbow',
    'minecraft:fire_charge': 'replayViewer.weapon.fireCharge',
    'minecraft:firework_rocket': 'replayViewer.weapon.fireworkRocket',
    'minecraft:tnt': 'TNT',
    'minecraft:fishing_rod': 'replayViewer.weapon.fishingRod',
    'minecraft:shears': 'replayViewer.weapon.shears',
    'minecraft:blaze_rod': 'replayViewer.weapon.blazeRod',
    'minecraft:snowball': 'replayViewer.weapon.snowball',
    'minecraft:egg': 'replayViewer.weapon.egg',
    'minecraft:trident': 'replayViewer.weapon.trident',
};

const WEAPON_NAME_FALLBACK_MAP: Record<string, string> = {
    'minecraft:wooden_pickaxe': 'tacticalAnalysis.replayLabels.woodPickaxe',
    'minecraft:stone_pickaxe': 'tacticalAnalysis.replayLabels.stonePickaxe',
    'minecraft:iron_pickaxe': 'tacticalAnalysis.replayLabels.ironPickaxe',
    'minecraft:gold_pickaxe': 'tacticalAnalysis.replayLabels.goldPickaxe',
    'minecraft:golden_pickaxe': 'tacticalAnalysis.replayLabels.goldPickaxe',
    'minecraft:diamond_pickaxe': 'tacticalAnalysis.replayLabels.diamondPickaxe',
};

export const formatWeaponName = (itemId: string | null): string | null => {
    if (!itemId) return null;
    const key = itemId.toLowerCase();
    if (WEAPON_NAME_KEY_MAP[key]) {
        const nameKey = WEAPON_NAME_KEY_MAP[key];
        return nameKey === 'TNT' ? nameKey : gLang(nameKey);
    }
    if (WEAPON_NAME_FALLBACK_MAP[key]) return gLang(WEAPON_NAME_FALLBACK_MAP[key]);
    const raw = itemId.includes(':') ? itemId.split(':', 2)[1] : itemId;
    return raw.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
};
