export type BroadcastLevel = 'normal' | 'key' | 'major' | 'decisive';

export type BroadcastDensity = 'major_only' | 'standard' | 'all';

export type TacticalBroadcast = {
    id: string;
    tick: number;
    timeSec: number;
    type: string;
    level: BroadcastLevel;
    title: string;
    subtitle: string;
    deltaText: string;
    teamId: string | null;
    teamColor: string;
    worldX: number | null;
    worldZ: number | null;
    actorPlayerId: string | null;
    actorName: string | null;
    actorTeamId: string | null;
    actorTeamColor: string;
    targetPlayerId: string | null;
    targetName: string | null;
    targetTeamId: string | null;
    targetTeamColor: string | null;
    targetTeamLabel: string | null;
    weaponItemId: string | null;
    weaponName: string | null;
    durationMs: number;
};

export type BroadcastSettings = {
    enabled: boolean;
    density: BroadcastDensity;
};
