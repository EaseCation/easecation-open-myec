/**
 * 年度总结数据类型
 */
export type YearSummaryType =
    | 'basic-info'
    | 'login-stats'
    | 'game-stats'
    | 'rank-data'
    | 'currency-data'
    | 'social-data'
    | 'ticket-stats'
    | 'ai-evaluation'
    | 'calculate-title'
    | 'all';

/**
 * 年度总结数据接口
 */
export interface YearSummaryResponse {
    data: {
        'basic-info'?: BasicInfo;
        'login-stats'?: LoginStats;
        'game-stats'?: GameStats;
        'rank-data'?: RankData;
        'currency-data'?: CurrencyData;
        'social-data'?: SocialData;
        'ticket-stats'?: TicketStats;
        'calculate-title'?: {
            title?: {
                key: string;
                name: string;
                description: string;
                prefix: string;
            } | null;
            claimed?: boolean;
            unavailableReason?: string | null;
        };
    };
    aiEvaluation?: string;
}

export interface BasicInfo {
    ecid?: string;
    name?: string | null;
    displayName?: string | null;
    registerDate?: string | null;
    skinData?: string | null;
    geometryData?: string | null;
}

export interface LoginStats {
    firstLoginDate?: string | null;
    loginDays?: number | null;
    loginCount?: number | null;
    earliestLoginTime?: string | null;
    earliestLoginDate?: string | null;
    latestLoginTime?: string | null;
    latestLoginDate?: string | null;
    totalOnlineSeconds?: number | null;
    longestOnlineDate?: string | null;
    longestOnlineSeconds?: number | null;
    completedSessionOnly?: boolean;
}

export interface GameModeStats {
    game: string;
    ENTER?: number | null;
    WIN?: number | null;
    KILL?: number | null;
    ASSISTING?: number | null;
    LOSE?: number | null;
    BED?: number | null;
    CRYSTAL?: number | null;
    'PC-KILL'?: number | null;
}

export interface GameStats {
    gameModeStats?: GameModeStats[];
    totalGames?: number | null;
    totalWins?: number | null;
    totalKills?: number | null;
    totalAssists?: number | null;
    replayStats?: {
        replayTotalCount?: number | null;
        replayMostPlayedMap?: string | { map?: string | null } | null;
        replayOverwatchCount?: number | null;
    } | null;
}

export interface RankSnapshot {
    game?: string;
    scoreType?: string | null;
    season?: string | null;
    score?: number | null;
    lastUpdate?: string | null;
    rankLevel?: Record<string, unknown> | null;
}

export interface RankData {
    s8VersusRank?: RankSnapshot | null;
    s8CasualRank?: RankSnapshot | null;
}

export interface CurrencyData {
    currentEcCoin?: number | null;
    currentDiamond?: number | null;
    currentPoint?: number | null;
    rechargeCount?: number | null;
}

export interface SocialData {
    friendCount?: number | null;
    teamCount?: number | null;
    mostTeammateEcid?: string | null;
    mostTeammateName?: string | null;
}

export interface TicketStats {
    totalTickets?: number | null;
    typeCounts?: Record<string, number> | null;
    rewardCount?: number | null;
    unbanCount?: number | null;
}
