import type {
    ReplayVisualizationDatasetDto,
    ReplayVisualizationDatasetDtoBounds,
    ReplayVisualizationDatasetDtoEventsItem,
    ReplayVisualizationDatasetDtoPlayersItem,
    ReplayVisualizationDatasetDtoTracksItemPointsItem,
} from '@easecation/ecapi-sdk';

export type ReplayVisualizationPlayer = ReplayVisualizationDatasetDtoPlayersItem & {
    /** 'spectator' for pure spectators, undefined/null for normal players */
    role?: string | null;
    /** Tick when this player entered spectator mode; null if never spectated */
    spectatorSinceTick?: number | null;
};
export type ReplayVisualizationTrackPoint = ReplayVisualizationDatasetDtoTracksItemPointsItem & {
    /** Whether the player is spectating at this point */
    isSpectator?: boolean;
};

// Equipment timeline types (returned by backend but not yet in SDK types)
export type EquipmentChange = {
    /** Tick when the equipment change occurred */
    tick: number;
    /** Main hand item name, e.g. "minecraft:diamond_sword"; null means empty hand */
    mainHandName: string | null;
};

export type EquipmentTimelineEntry = {
    /** Player ID this equipment timeline belongs to */
    playerId: string;
    /** Main hand item changes sorted by tick ascending */
    changes: EquipmentChange[];
};

export type ReplayVisualizationDataset = Omit<ReplayVisualizationDatasetDto, 'players'> & {
    players: ReplayVisualizationPlayer[];
    /**
     * Per-player main hand equipment change timelines.
     * Only contains change points, not repeated at every track point.
     * May be absent if the backend job was created before this field was added.
     */
    equipmentTimelines?: EquipmentTimelineEntry[];
};
export type ReplayVisualizationBorder = ReplayVisualizationDatasetDtoBounds;
export type ReplayVisualizationEvent = ReplayVisualizationDatasetDtoEventsItem & {
    /** Optional combat metadata supplied by newer replay parsers. */
    itemId?: string | null;
    weaponId?: string | null;
    killerItemId?: string | null;
    damageType?: string | null;
    damageSource?: string | null;
    cause?: string | null;
};

export type PlayerElimination = {
    tick: number;
    team: string | null;
    reason: 'finalDeath' | 'teamWipe';
};

// ── Layer visibility ──

export type LayerKey =
    | 'outline'
    | 'generators'
    | 'beds'
    | 'spawns'
    | 'blocks'
    | 'trails'
    | 'killIcons';

export type LayerVisibility = Record<LayerKey, boolean>;

export const DEFAULT_LAYER_VISIBILITY: LayerVisibility = {
    outline: true,
    generators: true,
    beds: true,
    spawns: true,
    blocks: true,
    trails: true,
    killIcons: false,
};

// ── Event filtering ──

export type EventFilter = 'all' | 'bedDestroy' | 'kill' | 'teamWipe' | 'related';

// ── Tactical presets ──

export type TacticalPresetKey = 'overview' | 'personal' | 'team' | 'builds' | 'minimal';

export type TacticalPreset = {
    key: TacticalPresetKey;
    layers: LayerVisibility;
    highlightFocused: boolean;
};

export const TACTICAL_PRESETS: Record<TacticalPresetKey, TacticalPreset> = {
    overview: {
        key: 'overview',
        layers: { ...DEFAULT_LAYER_VISIBILITY },
        highlightFocused: false,
    },
    personal: {
        key: 'personal',
        layers: {
            outline: true,
            generators: false,
            beds: true,
            spawns: false,
            blocks: false,
            trails: true,
            killIcons: false,
        },
        highlightFocused: true,
    },
    team: {
        key: 'team',
        layers: {
            outline: true,
            generators: true,
            beds: true,
            spawns: true,
            blocks: false,
            trails: true,
            killIcons: false,
        },
        highlightFocused: false,
    },
    builds: {
        key: 'builds',
        layers: {
            outline: true,
            generators: false,
            beds: false,
            spawns: false,
            blocks: true,
            trails: true,
            killIcons: false,
        },
        highlightFocused: false,
    },
    minimal: {
        key: 'minimal',
        layers: {
            outline: true,
            generators: false,
            beds: true,
            spawns: false,
            blocks: false,
            trails: true,
            killIcons: false,
        },
        highlightFocused: false,
    },
};

// ── Side panel tabs ──

export type SidePanelTab = 'players' | 'events' | 'prediction' | 'settings';
