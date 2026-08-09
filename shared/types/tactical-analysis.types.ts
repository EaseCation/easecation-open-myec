export type TacticalAnalysisAccessType =
    | 'admin'
    | 'vip4'
    | 'vip3'
    | 'vip2'
    | 'vip1'
    | 'none';

export interface TacticalAnalysisAccess {
    canUse: boolean;
    accessType: TacticalAnalysisAccessType;
    accessName: string;
    replayDays: number | null;
    canExportVideo: boolean;
    canCreateInviteCode: boolean;
    features: {
        fullAnalysis: boolean;
        basicAnalysis: boolean;
        winPrediction: boolean;
        playerRating: boolean;
        tacticalBroadcast: boolean;
        videoExport: boolean;
    };
    reason?: string;
    upgradeHint?: string;
}

export interface TacticalDemoReplay {
    id: string;
    title: string;
    game: string;
    mapName: string;
    description: string;
    coverUrl?: string;
    route: string;
}
