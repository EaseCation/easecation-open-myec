import type { FarmArchiveDataDto, FarmSummaryDataDto } from '@easecation/ecapi-sdk';

import type { FarmOverviewDataDto } from '@easecation/ecapi-sdk';

/**
 * EaseCation Player Profile Center - Type Definitions
 */

// Wallet & Currency
export interface WalletItem {
    currency: string;
    balance: number;
    label?: string;
}

export interface WalletLot {
    lotId: number;
    spendOrder: number;
    ecid: string;
    currency: string;
    totalAmount: number;
    remainingAmount: number;
    expireAt: string | null;
    expiresInDays: number | null;
    expired: boolean;
    status: 'active' | 'permanent' | 'expired' | 'depleted';
    source: string;
    reason: string;
    exchangeId: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface WalletLotsSummary {
    totalRemaining: number;
    expiringRemaining: number;
    permanentRemaining: number;
    nextExpireAt: string | null;
    consumptionRule: string;
    // Fallback field names from ECAPI
    total?: number;
    permanent?: number;
    expiring?: number;
    next_expire_at?: string | null;
}

// Game Statistics
export interface BedWarsStats {
    coin: number;
    fragment: number;
    key: number;
    destroyBed: number;
    totalKill: number;
    totalWin: number;
}
export interface SkyWarsStats {
    coin: number;
    fragment: number;
    key: number;
}
export interface MurderMysteryStats {
    coin: number;
    key: number;
    recentGame: number | null;
}
export interface GameStats {
    bedwars: BedWarsStats;
    skywars: SkyWarsStats;
    murdermystery: MurderMysteryStats;
}

export interface LeaderboardPlacement {
    game: string;
    scoreType: string;
    deadlineType: string;
    gameText: string;
    typeText: string;
    rank: number;
    score: number;
    total: number;
}

export interface LeaderboardPlacementsPayload {
    rankLimit: number;
    scannedBoards: number;
    failedBoards: number;
    placements: LeaderboardPlacement[];
    cutoff: {
        game: string;
        rank: number | null;
        score: number;
    } | null;
}

export type FriendPresenceState = 'ONLINE' | 'DO_NOT_DISTURB' | 'INVISIBLE' | 'UNKNOWN';

export interface FriendItem {
    ecid: string;
    displayName: string;
    remark: string | null;
    state: 'FRIEND' | 'INVITING' | 'REQUEST' | 'RECENTLY_PARTY' | 'GUILD';
    online: boolean;
    presenceState: FriendPresenceState;
    currentLobby: number | null;
    currentStage: number | null;
    gameMode: string | null;
    gameModeName: string | null;
}

export interface FriendListPayload {
    total: number;
    presenceAvailable: boolean;
    items: FriendItem[];
}

export interface PlayerPresence {
    presenceAvailable: boolean;
    online: boolean;
    presenceState: FriendPresenceState;
    currentLobby: number | null;
    currentStage: number | null;
    gameMode: string | null;
    gameModeName: string | null;
}

// Tasks
export interface TaskProgress {
    target: number;
    progress: number;
    completed: boolean;
    completedAt: string | null;
}
export interface PlayerTasks {
    skywars?: { kill: TaskProgress; win: TaskProgress };
    murdermystery?: { hero: TaskProgress; killerWin: TaskProgress };
}

// Token
export interface TokenInfo {
    level: number;
    lastUpdate: string | null;
}

// BUHC Matches
export interface BuhcMatch {
    sessionId: string;
    gameType: string;
    startTime: string;
    endTime?: string;
    totalPlayers: number;
    roomType: string;
    win?: boolean;
}
export interface BuhcPlayerData {
    ecId: string;
    playerAlias: string;
    winTeam: boolean;
    kills: number;
    fellDownTimes: number;
    totemTimes: number;
    totalAttack: number;
    totalDamaged: number;
    finalScore: number;
    addCoins: number;
}
export interface BuhcMatchDetail {
    match: BuhcMatch;
    players?: BuhcPlayerData[];
    playerRecords?: BuhcPlayerData[];
    log?: any[];
}

// Lottery / Exchange Records
export interface LotteryRecord {
    id?: string;
    time: string;
    mainExchange: string;
    gain: string[];
}

// Last Played
export interface LastPlayedRecord {
    ecid: string;
    game: string;
    gameName: string;
    stageId: number;
    sessionId?: string;
    subGame?: string;
    kill: number;
    kills?: number;
    assisting: number;
    assists?: number;
    death?: number;
    win: boolean | null;
    createTime: string | null;
    destroyTime: string | null;
    map: string | null;
    mapName?: string | null;
    mapNameZh?: string | null;
    mapNameEn?: string | null;
}

export interface PerformanceStats {
    matchCount: number;
    winCount: number;
    lossCount: number;
    winRate: number;
    avgKills: number;
    avgDeaths: number;
    avgAssists: number;
    totalKills: number;
    totalAssists: number;
    rating: number | null;
    ratingSupported: boolean;
    gameFilter: string | null;
    ratingLabel: string;
    ratingColor: string;
}

export interface PerformancePayload {
    games: string[];
    all: PerformanceStats;
    byGame: Record<string, PerformanceStats>;
}

export interface LastPlayedPayload {
    records: LastPlayedRecord[];
    performance: PerformancePayload;
}

// Stage / Replay Records
export interface StageRecord {
    id: number;
    recordId: number;
    ecid: string;
    game: string;
    createTime: string | null;
    uploadTime?: string | null;
    map?: string | null;
    ecids: string[];
}

// UC 农场响应直接继承 ECAPI 摘要契约，时间字段保持 UTC ISO 8601。
export type FarmInventoryItem =
    | FarmSummaryDataDto['inventory']['products'][number]
    | FarmSummaryDataDto['inventory']['seeds'][number]
    | FarmSummaryDataDto['inventory']['others'][number];
export type FarmSlot = Omit<FarmSummaryDataDto['slots'][number], 'state'> & {
    state: FarmSummaryDataDto['slots'][number]['state'] | 'locked';
};
export type FarmRecentFcSpend = FarmSummaryDataDto['recentFcSpends'][number];
export type FarmPlayerSummary = NonNullable<FarmSummaryDataDto['player']>;
export type FarmInventorySummary = FarmSummaryDataDto['inventory'];

export interface FarmFacilitySummary {
    facilityId: string;
    itemId: string;
    id: string;
    level: number;
    count: number;
    installed: boolean;
    owned: true;
}

export type FarmProcessingTask = FarmOverviewDataDto['processingTasks'][number];

export interface FarmTheftParticipant {
    ecid: string;
    displayName: string | null;
    level: number | null;
    plotStage: number | null;
    plotStageName: string | null;
}

export interface FarmTheftRecord {
    id: number;
    thiefEcid: string;
    victimEcid: string;
    timestamp: string | null;
    cropId: string;
    amount: number;
    fcGain: number;
    captured: boolean;
    thief: FarmTheftParticipant;
    victim: FarmTheftParticipant;
}

export type FarmSlotTotals = FarmSummaryDataDto['slotTotals'];
export type FarmArchiveSummary = FarmArchiveDataDto;

export interface FarmSummary extends Omit<FarmSummaryDataDto, 'slots'> {
    facilities: FarmFacilitySummary[];
    facilitiesSourceAvailable: boolean;
    facilitiesUnavailableReason?: string;
    processingTasks: FarmProcessingTask[];
    processingTasksSourceAvailable: boolean;
    processingTasksUnavailableReason?: string;
    theftRecords: FarmTheftRecord[];
    theftRecordsSourceAvailable: boolean;
    theftRecordsUnavailableReason?: string;
    archive: FarmArchiveSummary;
    slots: FarmSlot[];
}

// Gaming Tags
export interface GamingTag {
    tag: string;
    count: number;
    ecid?: string;
}

// Netease Bindings
export interface NeteaseAccount {
    name: string;
    neteaseId: string;
    xuid: string;
}

// Player Info
export interface PlayerGameData {
    nick: string;
    name: string;
    coin: string | number;
    diamond: string | number;
    exp: string | number;
    viplevel: string | number;
    email?: string;
    exp_data: { level: number; need: number; exp: number };
}

// Game Log Match Types
export interface MatchPlayerRecord {
    ecid?: string;
    ecId?: string;
    playerAlias?: string;
    kills?: number;
    kill?: number;
    deaths?: number;
    death?: number;
    assists?: number;
    assisting?: number;
    maxStreak?: number;
    rank?: number;
    winTeam?: boolean;
    win?: boolean;
    addCoins?: number;
    liveTime?: number;
    escaped?: boolean | number;
    team?: string;
    partyId?: string;
    partyLeader?: string;
    partyMembers?: string[];
    boughtItems?: Array<
        string | { item?: string; id?: string; name?: string; count?: number; amount?: number }
    >;
    resourcesGathered?: Array<
        string | { item?: string; id?: string; name?: string; count?: number; amount?: number }
    >;
    maxSeriesKill?: number;
    blocksPlaced?: number;
    breakBlocks?: number;
    destroyCrystals?: number;
    crystalDead?: boolean;
    finalKills?: number;
    normalKill?: number;
    finalKill?: number;
    openChest?: number;
    chestOpen?: number;
    damageDealt?: number;
    damageTaken?: number;
    selfIntoVoid?: boolean | number;
    killedIntoVoid?: boolean | number;
    useGoldenAxe?: number | boolean;
    useTotem?: number | boolean;
    eatGoldenApple?: number | boolean;
    placeInvisibleBlock?: number | boolean;
    firstBlood?: boolean | number;
    killTimeline?: any[];
    deathTimeline?: any[];
    chatMessages?: any[];
    afk?: boolean | number;
    attackHurt?: number;
    damageHurt?: number;
    killPlayerByVoid?: number;
    aliveTime?: number;
    aliveSeconds?: number;
    survivalTime?: number;
    level?: number;
    finalScore?: number;
    horizontalDistance?: number;
    verticalDistance?: number;
    maxHeight?: number;
}

export interface MatchInfo {
    sessionId?: string;
    gameType?: string;
    gameMode?: string;
    mapName?: string;
    mapNameZh?: string;
    mapNameEn?: string;
    startTime?: string;
    endTime?: string;
    totalPlayers?: number;
    winTeamName?: string;
    winPlayerName?: string;
    winCondition?: string;
    replayId?: string;
    roomType?: string;
    roomName?: string;
    roomOwner?: string;
    metadata?: any;
}

export interface MatchAnalysis {
    game: 'bedwars' | 'skywars';
    factors: Record<string, any>;
    playStyle?: {
        mainStyle: string;
        mainStyleKey?: string;
        styleScores: Record<string, number>;
    };
    boughtItems?: Array<{ name: string; count: number }>;
    resourcesGathered?: Array<{ name: string; count: number }>;
}

// API Response Wrapper
export interface ApiPagination {
    page?: number;
    current?: number;
    pageSize: number;
    total: number;
    totalPages?: number;
}
export interface ApiResponse<T> {
    EPF_code: number;
    EPF_description?: string;
    data?: T;
    summary?: WalletLotsSummary;
    pagination?: ApiPagination;
    message?: string;
}

// SkyWars Rating
export type SwGameMode = 'solo' | 'duo' | 'team' | 'custom';

export interface SwRatingBreakdown {
    rankScore: number;
    winBonus: number;
    killScore: number;
    damageScore: number;
    survivalScore: number;
    resourceScore: number;
    specialScore: number;
    penalty: number;
    rawDelta: number;
    playerCountFactor: number;
    modeFactor: number;
    opponentStrengthFactor: number;
    tierFactor: number;
    finalDelta: number;
    mode: SwGameMode;
    totalPlayers: number;
    isWin: boolean;
    kills: number;
    rank: number;
    afk: boolean;
    escaped: boolean;
}

export interface SwModeRating {
    mode: SwGameMode;
    rating: number;
    peakRating: number;
    gamesPlayed: number;
    wins: number;
    kills: number;
    deaths: number;
    avgPlacement: number;
    bestPlacement: number;
    lastPlayedAt: string | null;
}

export interface SwOverallRating {
    overallRating: number;
    peakOverallRating: number;
    modes: SwModeRating[];
    lastCalculatedAt: string | null;
}

export interface SwRatingProcessResult {
    ecid: string;
    sessionId: string;
    mode: SwGameMode;
    previousRating: number;
    newRating: number;
    delta: number;
    breakdown: SwRatingBreakdown;
}

export interface SwRatingConfig {
    weights: { rank: number; kill: number; damage: number; survival: number; resource: number };
    winBonus: Record<SwGameMode, number>;
    modeFactor: Record<SwGameMode, number>;
    playerCountTiers: Array<{ min: number; max: number; factor: number }>;
    clamp: { min: number; max: number };
    overallModeWeights: Record<SwGameMode, number>;
    baseRating: number;
}

export interface SwBatchResult {
    processed: number;
    results: SwRatingProcessResult[];
    overall: SwOverallRating;
}
