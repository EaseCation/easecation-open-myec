export interface AnnualReportFacts {
    replayTotalCount: number | null;
    replayMostPlayedMap: string | null;
    replayOverwatchCount: number | null;
    versusRank: number | null;
    versusRankName: string | null;
    casualRank: number | null;
    casualRankName: string | null;
    currentEcCoin: number | null;
    currentDiamond: number | null;
    currentPoint: number | null;
    rechargeCount: number | null;
    friendCount: number | null;
    teammateGames: number | null;
    bestTeammate: string | null;
}

export interface AnnualReportFactSources {
    gameStats?: unknown;
    rankData?: unknown;
    currencyData?: unknown;
    socialData?: unknown;
}

export interface AnnualYearTitle {
    key: string;
    name: string;
    description: string;
    prefix: string;
}

export interface AnnualYearTitleData {
    title: AnnualYearTitle | null;
    unavailableReason: string | null;
    claimed: boolean;
}

export interface AnnualGameStats {
    totalGames: number | null;
    totalWins: number | null;
    totalKills: number | null;
    favoriteMode: string | null;
    favoriteModeGames: number | null;
    favoriteModeWinRate: number | null;
    favoriteModeMaxKills: number | null;
}

export interface AnnualSharePayload {
    sections: Record<string, unknown>;
    aiEvaluation: string | null;
    type: string | null;
    year: number | null;
}

export interface UtcPlus8DateParts {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
}

const UTC_PLUS_8_OFFSET_MS = 8 * 60 * 60 * 1000;

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

export const toNonNegativeAnnualMetric = (value: unknown): number | null => {
    if (
        value === null ||
        value === undefined ||
        typeof value === 'boolean' ||
        (typeof value === 'string' && value.trim() === '')
    ) {
        return null;
    }

    try {
        const numberValue = Number(value);
        return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : null;
    } catch {
        return null;
    }
};

export const toAnnualTextOrNull = (value: unknown): string | null =>
    typeof value === 'string' && value.trim() !== '' ? value : null;

export const hasKnownAnnualMetric = (value: number | null): value is number => value !== null;

export const hasPositiveAnnualMetric = (value: number | null): value is number =>
    hasKnownAnnualMetric(value) && value > 0;

export const isKnownZeroAnnualMetric = (value: number | null): boolean => value === 0;

export const hasUnavailableAnnualFact = (
    ...values: Array<number | string | null | undefined>
): boolean => values.some(value => value === null || value === undefined);

export const getUtcPlus8DateParts = (value: string | Date): UtcPlus8DateParts | null => {
    const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);
    if (!Number.isFinite(timestamp)) return null;

    const date = new Date(timestamp + UTC_PLUS_8_OFFSET_MS);
    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
        hour: date.getUTCHours(),
        minute: date.getUTCMinutes(),
    };
};

export const getCurrentUtcPlus8Year = (now: Date = new Date()): number =>
    getUtcPlus8DateParts(now)?.year ?? now.getUTCFullYear();

/**
 * 年度报告使用 UTC+8 的 12 月至次年 11 月周期，需与后端年度口径一致。
 */
export const getCurrentAnnualReportYear = (now: Date = new Date()): number => {
    const date = getUtcPlus8DateParts(now);
    if (!date) return now.getUTCFullYear();
    return date.month === 12 ? date.year : date.year - 1;
};

export const getAnnualReportYear = (
    requestedYear: string | null | undefined,
    now: Date = new Date()
): number => {
    if (typeof requestedYear === 'string' && /^\d{4}$/.test(requestedYear)) {
        const year = Number(requestedYear);
        if (Number.isSafeInteger(year)) return year;
    }
    return getCurrentAnnualReportYear(now);
};

export const toAnnualYearTitleOrNull = (value: unknown): AnnualYearTitle | null => {
    const title = asRecord(value);
    if (!title) return null;

    const key = toAnnualTextOrNull(title.key);
    const name = toAnnualTextOrNull(title.name);
    const description = toAnnualTextOrNull(title.description);
    const prefix = toAnnualTextOrNull(title.prefix);
    if (!key || !name || !description || !prefix) return null;

    return { key, name, description, prefix };
};

/**
 * 年度称号接口只接受约定的 title 字段，避免把错误或不可得状态当成称号。
 */
export const getAnnualYearTitleData = (value: unknown): AnnualYearTitleData => {
    const data = asRecord(value);
    const title = toAnnualYearTitleOrNull(data?.title);
    return {
        title,
        unavailableReason: title ? null : toAnnualTextOrNull(data?.unavailableReason),
        claimed: data?.claimed === true,
    };
};

/**
 * 领取接口的成功载荷为 { data: title }，不兼容错误层级或旧的裸称号响应。
 */
export const getAnnualClaimedTitle = (value: unknown): AnnualYearTitle | null =>
    asRecord(value)?.EPF_code === 200 ? toAnnualYearTitleOrNull(asRecord(value)?.data) : null;

/**
 * 分享接口使用 EPF 外层 data 包裹元数据，实际年度区段位于 data.data。
 */
export const getAnnualSharePayload = (value: unknown): AnnualSharePayload => {
    const response = asRecord(value);
    const payload = asRecord(response?.data);
    const year = toNonNegativeAnnualMetric(payload?.year);
    return {
        sections: asRecord(payload?.data) ?? {},
        aiEvaluation: toAnnualTextOrNull(payload?.aiEvaluation),
        type: toAnnualTextOrNull(payload?.type),
        year:
            year !== null && Number.isSafeInteger(year) && year >= 1000 && year <= 9999
                ? year
                : null,
    };
};

/**
 * 新事实优先提供总计和 ENTER；旧缓存缺字段时才使用明确的兼容推导。
 */
export const buildAnnualGameStats = (
    source: unknown,
    unknownGameName: string,
    getGameName: (gameKey: string) => string
): AnnualGameStats => {
    const gameStats = asRecord(source);
    if (!gameStats) {
        return {
            totalGames: null,
            totalWins: null,
            totalKills: null,
            favoriteMode: null,
            favoriteModeGames: null,
            favoriteModeWinRate: null,
            favoriteModeMaxKills: null,
        };
    }
    const gameModeStats = Array.isArray(gameStats?.gameModeStats) ? gameStats.gameModeStats : [];
    let derivedTotalGames: number | null = gameModeStats.length > 0 ? 0 : null;
    let derivedTotalWins: number | null = gameModeStats.length > 0 ? 0 : null;
    let derivedTotalKills: number | null = gameModeStats.length > 0 ? 0 : null;
    let favoriteMode: { name: string; games: number; maxKills: number | null } | null = null;
    let hasUnknownFavoriteMode = false;

    const addMetric = (current: number | null, value: number | null): number | null =>
        current === null || value === null ? null : current + value;
    const resolveReportedMetric = (key: string, derived: number | null): number | null =>
        Object.prototype.hasOwnProperty.call(gameStats, key)
            ? toNonNegativeAnnualMetric(gameStats[key])
            : derived;

    for (const rawMode of gameModeStats) {
        const mode = asRecord(rawMode);
        if (!mode) {
            derivedTotalGames = null;
            derivedTotalWins = null;
            derivedTotalKills = null;
            hasUnknownFavoriteMode = true;
            continue;
        }

        const win = toNonNegativeAnnualMetric(mode.WIN);
        const kill = toNonNegativeAnnualMetric(mode.KILL);
        const entered = toNonNegativeAnnualMetric(mode.ENTER);
        const modeGames =
            entered ?? (win !== null && kill !== null ? (win > 0 ? win : kill > 0 ? 1 : 0) : null);

        derivedTotalGames = addMetric(derivedTotalGames, modeGames);
        derivedTotalWins = addMetric(derivedTotalWins, win);
        derivedTotalKills = addMetric(derivedTotalKills, kill);

        if (modeGames === null) {
            hasUnknownFavoriteMode = true;
            continue;
        }
        if (!favoriteMode || modeGames > favoriteMode.games) {
            const gameKey = toAnnualTextOrNull(mode.game);
            favoriteMode = {
                name: gameKey ? getGameName(gameKey) : unknownGameName,
                games: modeGames,
                maxKills: kill,
            };
        }
    }

    const resolvedFavoriteMode = hasUnknownFavoriteMode ? null : favoriteMode;
    return {
        totalGames: resolveReportedMetric('totalGames', derivedTotalGames),
        totalWins: resolveReportedMetric('totalWins', derivedTotalWins),
        totalKills: resolveReportedMetric('totalKills', derivedTotalKills),
        favoriteMode: resolvedFavoriteMode?.name ?? null,
        favoriteModeGames: resolvedFavoriteMode?.games ?? null,
        favoriteModeWinRate: null,
        favoriteModeMaxKills: resolvedFavoriteMode?.maxKills ?? null,
    };
};

export const normalizeAnnualReportFacts = <T extends AnnualReportFacts>(
    data: T,
    sources: AnnualReportFactSources
): T => {
    const replayStats = asRecord(asRecord(sources.gameStats)?.replayStats);
    const replayMap = replayStats?.replayMostPlayedMap;
    const replayMapRecord = asRecord(replayMap);
    const rankData = asRecord(sources.rankData);
    const currencyData = asRecord(sources.currencyData);
    const socialData = asRecord(sources.socialData);

    const replayTotalCount = toNonNegativeAnnualMetric(replayStats?.replayTotalCount);
    const replayOverwatchCount = toNonNegativeAnnualMetric(replayStats?.replayOverwatchCount);
    const versusRank = toNonNegativeAnnualMetric(asRecord(rankData?.s8VersusRank)?.score);
    const casualRank = toNonNegativeAnnualMetric(asRecord(rankData?.s8CasualRank)?.score);

    return {
        ...data,
        replayTotalCount,
        replayMostPlayedMap: toAnnualTextOrNull(replayMapRecord?.map ?? replayMap),
        replayOverwatchCount,
        versusRank,
        versusRankName: versusRank === null ? null : data.versusRankName,
        casualRank,
        casualRankName: casualRank === null ? null : data.casualRankName,
        currentEcCoin: toNonNegativeAnnualMetric(currencyData?.currentEcCoin),
        currentDiamond: toNonNegativeAnnualMetric(currencyData?.currentDiamond),
        currentPoint: toNonNegativeAnnualMetric(currencyData?.currentPoint),
        rechargeCount: toNonNegativeAnnualMetric(currencyData?.rechargeCount),
        friendCount: toNonNegativeAnnualMetric(socialData?.friendCount),
        teammateGames: toNonNegativeAnnualMetric(socialData?.teamCount),
        bestTeammate:
            toAnnualTextOrNull(socialData?.mostTeammateName) ??
            toAnnualTextOrNull(socialData?.mostTeammateEcid),
    };
};
