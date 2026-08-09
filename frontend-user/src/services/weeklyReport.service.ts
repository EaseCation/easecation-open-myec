/**
 * Weekly report API service.
 */
import { fetchData } from '@common/axiosConfig';

export interface ApiResponse<T> {
    success: boolean;
    code: number;
    message: string;
    data: T;
    timestamp: string;
    requestId: string;
}

export interface WeeklyGameStat {
    game: string;
    games: number;
    wins: number;
    kills: number;
    wr: number;
}

export interface WeeklyReportStats {
    totalGames: number;
    totalWins: number;
    totalKills: number;
    totalAssists: number;
    totalDeaths: number | null;
    winRate: number;
    avgKills: number;
    kda: number | null;
    bestKills: number;
    maxWinStreak: number;
    topGame: string | null;
    gameStats: WeeklyGameStat[];
}

export interface WeeklyBestDayData {
    date: string;
    games: number;
    wins: number;
    kills: number;
    assists: number;
    beds: number | null;
    topGame: string | null;
}

export interface WeeklySummaryData {
    stats: WeeklyReportStats;
    bestDay: WeeklyBestDayData | null;
}

export interface WeeklyLeaderboardSummaryData {
    rankedCount: number;
    validCount: number;
    best: {
        rank: number | null;
        score: number;
        total: number;
        boardLabel: string;
        game: string;
        scoreType: string;
        gameText?: string;
        typeText?: string;
    } | null;
    topRanks: {
        rank: number | null;
        boardLabel: string;
        game: string;
        scoreType: string;
        gameText?: string;
        typeText?: string;
    }[];
}

export interface PlayerData {
    ecid?: string;
    displayName?: string;
    coin?: number;
    diamond?: number;
    [key: string]: unknown;
}

export interface WalletSummaryData {
    creditBalance: number | null;
    freeCreditRemaining: number;
    soonestLot: {
        amount: number;
        days: number;
    } | null;
    lots: {
        currency: string;
        totalAmount?: number;
        remainingAmount: number;
        expireAt?: string | null;
    }[];
    comparison?: {
        previousWeek: number;
        snapshotCapturedAt: string;
        coin: number | null;
        diamond: number | null;
        creditBalance: number | null;
        freeCreditRemaining: number | null;
    } | null;
    finalizedSnapshot?: {
        reportWeek: number;
        coin: number | null;
        diamond: number | null;
        creditBalance: number | null;
        freeCreditRemaining: number | null;
        settledAt: string;
    } | null;
}

export interface RankLevelData {
    levelName?: string;
    subLevel?: number;
    star?: number;
}

export interface RankProgressDisplayData {
    currentScore: number;
    currentLevel: RankLevelData | null;
    progress: {
        toNextStar?: number;
        toNextSubLevel?: number;
        toNextLevel?: number | null;
    } | null;
}

export interface RankSummaryData {
    current: {
        casual: RankProgressDisplayData | null;
        versus: RankProgressDisplayData | null;
    };
    periodScoresByMode: {
        casual: { period: string; score: number; rankLevel: RankLevelData | null }[];
        versus: { period: string; score: number; rankLevel: RankLevelData | null }[];
    };
    historicalSeasons: Array<{
        season: string;
        dataCompleteness: string;
        casual: { score: number; rankLevel: RankLevelData | null } | null;
        versus: { score: number; rankLevel: RankLevelData | null } | null;
    }>;
    availablePeriods: string[];
    settledAt?: string;
    comparison?: {
        previousWeek: number;
        casual: number | null;
        versus: number | null;
    } | null;
    weeklyTrend?: Array<{
        reportWeek: number;
        casualScore: number | null;
        versusScore: number | null;
        isCurrent: boolean;
    }>;
}

export interface TeamingLogEntry {
    date?: string | null;
    title?: string | null;
    members?: string[];
}

export interface TeamingLogData {
    available: boolean;
    logs: TeamingLogEntry[];
    logCount: number | null;
    bestMate: { ecid: string; name?: string; count: number } | null;
}

export interface WeeklyReportConfigData {
    reportWeek: number;
    maxReportWeek: number;
    updatedAt?: string;
    updatedBy?: string;
}

export const fetchWeeklyReportConfig = () =>
    fetchData<ApiResponse<WeeklyReportConfigData>>({
        url: '/ec/weekly-report/config',
        method: 'GET',
        data: {},
    });

export const fetchWeeklySummary = (params: {
    ecid: string;
    game?: string;
    startTime: string;
    endTime: string;
    current?: number;
    pageSize?: number;
}) =>
    fetchData<ApiResponse<WeeklySummaryData>>({
        url: '/ec/weekly-report/summary',
        method: 'GET',
        data: params,
    });

export const fetchWeeklyLeaderboardSummary = (params: { ecid: string; week?: number }) =>
    fetchData<ApiResponse<WeeklyLeaderboardSummaryData>>({
        url: '/ec/weekly-report/leaderboard-summary',
        method: 'GET',
        data: params,
    });

export const fetchPlayerData = (ecid: string) =>
    fetchData<ApiResponse<PlayerData>>({
        url: '/ec/weekly-report/player-data',
        method: 'GET',
        data: { ecid },
    });

export const fetchPlayerHeadIconBlobUrl = async (params: {
    ecid: string;
    size?: number;
    frame?: boolean;
}): Promise<string> => {
    const response = await fetchData<Blob>({
        url: '/ec/weekly-report/head-icon',
        method: 'GET',
        data: {
            ecid: params.ecid,
            size: params.size ?? 128,
            frame: params.frame === false ? 'false' : 'true',
        },
        config: { responseType: 'blob' },
    });
    return URL.createObjectURL(response);
};

export const fetchWeeklyWalletSummary = (params: { ecid: string; week?: number }) =>
    fetchData<ApiResponse<WalletSummaryData>>({
        url: '/ec/weekly-report/wallet-summary',
        method: 'GET',
        data: params,
    });

export const fetchWeeklyRankSummary = (params: { ecid: string; season?: string; week?: number }) =>
    fetchData<ApiResponse<RankSummaryData>>({
        url: '/ec/weekly-report/rank-summary',
        method: 'GET',
        data: params,
    });

export const fetchWeeklyTeaming = (params: {
    ecid: string;
    startTime: string;
    endTime: string;
    current?: number;
    pageSize?: number;
}) =>
    fetchData<ApiResponse<TeamingLogData>>({
        url: '/ec/weekly-report/teaming',
        method: 'GET',
        data: params,
    });
