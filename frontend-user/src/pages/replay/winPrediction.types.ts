
export type TeamPowerBreakdown = {
    survival: number;
    combat: number;
    economy: number;
    mapControl: number;
    bedPressure: number;
    momentum: number;
    total: number;
};

export type TeamPredictionFrame = {
    team: string;
    probability: number;
    power: TeamPowerBreakdown;
    bedAlive: boolean;
    aliveCount: number;
    eliminatedCount: number;
};

export type PredictionFrame = {
    tick: number;
    teams: TeamPredictionFrame[];
    leadingTeam: string | null;
    swingEvents: PredictionSwingEvent[];
};

export type PredictionSwingEvent = {
    tick: number;
    team: string;
    deltaProbability: number;
    reason: string;
};

// -- Impact event with attribution --

export type ImpactEventType =
    | 'bed_destroyed'
    | 'final_kill'
    | 'team_eliminated'
    | 'kill'
    | 'lead_change'
    | 'game_end';

export type ImpactSeverity = 'minor' | 'key' | 'major' | 'decisive';

export type WinPredictionImpactEvent = {
    impactEventId: string;
    tick: number;
    timeSec: number;
    type: ImpactEventType;
    actorPlayerId: string | null;
    actorName: string | null;
    actorTeamId: string | null;
    targetPlayerId: string | null;
    targetName: string | null;
    targetTeamId: string | null;
    affectedTeamId: string;
    probabilityBefore: number;
    probabilityAfter: number;
    delta: number;
    title: string;
    reason: string;
    severity: ImpactSeverity;
};

// -- Player contribution --

export type PlayerContribution = {
    playerId: string;
    playerName: string;
    teamId: string;
    totalDelta: number;
    bedDestroyed: number;
    finalKills: number;
    kills: number;
    leadChanges: number;
    bedDefenseScore: number;
    mainContribution: string;
};

// -- Enhanced state --

export type WinPredictionState = {
    frames: PredictionFrame[];
    impactEvents: WinPredictionImpactEvent[];
    playerContributions: PlayerContribution[];
    teamColors: Record<string, string>;
    teamLabels: Record<string, string>;
    teams: string[];
};

export type PredictionChartTeam = 'all' | 'focused' | 'top3';
