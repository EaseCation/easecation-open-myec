import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Empty, Progress, Select, Spin } from 'antd';
import {
    AimOutlined,
    BarChartOutlined,
    CrownOutlined,
    GiftOutlined,
    FireOutlined,
    HeartOutlined,
    OrderedListOutlined,
    RocketOutlined,
    SmileOutlined,
    StarOutlined,
    ThunderboltOutlined,
    TrophyOutlined,
    TeamOutlined,
    WalletOutlined,
    DownloadOutlined,
    ShareAltOutlined,
    PauseCircleOutlined,
    PlayCircleOutlined,
} from '@ant-design/icons';
import { useLocation, useParams } from 'react-router';
import { gLang } from '@common/language';
import { useTheme } from '@common/contexts/ThemeContext';
import usePageTitle from '@common/hooks/usePageTitle';
import { fetchData } from '@common/axiosConfig';
import { PageBackLink } from '@common/components/PageLayout';
import { PlayerBindListData } from '@ecuc/shared/types/player.types';
import { getScoreTopGameLabel, getScoreTopTypeLabel } from '../../utils/scoreTopLabels';
import {
    fetchPlayerData,
    fetchPlayerHeadIconBlobUrl,
    fetchWeeklyReportConfig,
    fetchWeeklyLeaderboardSummary,
    fetchWeeklySummary,
    fetchWeeklyRankSummary,
    fetchWeeklyTeaming,
    fetchWeeklyWalletSummary,
    WeeklyLeaderboardSummaryData,
    TeamingLogData,
    TeamingLogEntry,
    PlayerData,
    RankSummaryData,
    WalletSummaryData,
    WeeklyBestDayData,
    WeeklyReportStats,
} from '../../services/weeklyReport.service';
import './WeeklyReport.css';

const CHINA_TZ_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_CHINA_TIME_MS = Date.UTC(2026, 5, 1, 0, 0, 0) - CHINA_TZ_OFFSET_MS;
const RANK_SEASON = 'SEASON_S10';
const DEFAULT_REPORT_WEEK = 5;
const WEEKLY_REPORT_MUSIC_SRC = '/media/weekly-report/weekly-report-bgm.mp3';
const wrLang = (key: string, params?: { [key: string]: string | number }) =>
    gLang(`weeklyReport.${key}`, params);
const EMPTY_WEEKLY_STATS: WeeklyReportStats = {
    totalGames: 0,
    totalWins: 0,
    totalKills: 0,
    totalAssists: 0,
    totalDeaths: 0,
    winRate: 0,
    avgKills: 0,
    kda: 0,
    bestKills: 0,
    maxWinStreak: 0,
    topGame: null,
    gameStats: [],
};
type WeeklyReportLocationState = {
    weeklyAccounts?: PlayerBindListData[];
    weeklyAccount?: PlayerBindListData;
    playerData?: Partial<PlayerData & { name?: string; diamonds?: number }>;
};

const padDatePart = (value: number) => String(value).padStart(2, '0');
const getChinaParts = (date: Date) => {
    const shifted = new Date(date.getTime() + CHINA_TZ_OFFSET_MS);
    return {
        year: shifted.getUTCFullYear(),
        month: shifted.getUTCMonth() + 1,
        day: shifted.getUTCDate(),
        hour: shifted.getUTCHours(),
        minute: shifted.getUTCMinutes(),
        second: shifted.getUTCSeconds(),
    };
};
const getWeekStart = (week: number) => new Date(BASE_CHINA_TIME_MS + (week - 1) * 7 * DAY_MS);
const fmtShort = (date: Date) => {
    const parts = getChinaParts(date);
    return wrLang('shortDate', { month: parts.month, day: parts.day });
};
const fmtDotDate = (date: Date) => {
    const parts = getChinaParts(date);
    return `${parts.year}.${parts.month}.${parts.day}`;
};
const formatApiDateTime = (date: Date) => {
    const parts = getChinaParts(date);
    return `${parts.year}-${padDatePart(parts.month)}-${padDatePart(parts.day)} ${padDatePart(parts.hour)}:${padDatePart(parts.minute)}:${padDatePart(parts.second)}`;
};
const formatChinaShortDateTime = (value: string) => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return value;
    const parts = getChinaParts(date);
    return `${wrLang('shortDate', { month: parts.month, day: parts.day })} ${padDatePart(parts.hour)}:${padDatePart(parts.minute)}`;
};
const getWeekOptions = (maxReportWeek: number) => {
    const options = [];
    for (let w = 1; w <= maxReportWeek; w += 1) {
        const start = getWeekStart(w);
        const end = new Date(start.getTime() + 6 * DAY_MS);
        const startParts = getChinaParts(start);
        const endParts = getChinaParts(end);
        options.push({
            label: wrLang('weekOption', {
                week: w,
                startMonth: startParts.month,
                startDay: startParts.day,
                endMonth: endParts.month,
                endDay: endParts.day,
            }),
            value: w,
        });
    }
    return options;
};

const S10_RANK_LEVEL_NAMES: Record<string, string> = {
    stone: wrLang('rankLevels.stone'),
    coal: wrLang('rankLevels.coal'),
    iron: wrLang('rankLevels.iron'),
    gold: wrLang('rankLevels.gold'),
    diamond: wrLang('rankLevels.diamond'),
    bedrock: wrLang('rankLevels.bedrock'),
    crystal: wrLang('rankLevels.crystal'),
};
const S10_RANK_LEVEL_ALIASES: Record<string, string> = {
    [wrLang('rankAliases.stoneOld')]: 'stone',
    [wrLang('rankAliases.charcoal')]: 'stone',
    [wrLang('rankLevels.stone')]: 'stone',
    [wrLang('rankAliases.coalOld')]: 'coal',
    [wrLang('rankLevels.coal')]: 'coal',
    [wrLang('rankAliases.ironOld')]: 'iron',
    [wrLang('rankAliases.ironShort')]: 'iron',
    [wrLang('rankLevels.iron')]: 'iron',
    [wrLang('rankAliases.goldOld')]: 'gold',
    [wrLang('rankAliases.ingotGold')]: 'gold',
    [wrLang('rankLevels.gold')]: 'gold',
    [wrLang('rankAliases.diamondOld')]: 'diamond',
    [wrLang('rankLevels.diamond')]: 'diamond',
    [wrLang('rankAliases.bedrockOld')]: 'bedrock',
    [wrLang('rankLevels.bedrock')]: 'bedrock',
    [wrLang('rankAliases.crystalOld')]: 'crystal',
    [wrLang('rankAliases.waterCrystal')]: 'crystal',
    [wrLang('rankLevels.crystal')]: 'crystal',
};
const S10_RANK_STRUCTURES: Record<
    string,
    Record<string, { subLevels: number | null; stars: number; starScore: number }>
> = {
    versus: {
        stone: { subLevels: 4, stars: 3, starScore: 100 },
        coal: { subLevels: 4, stars: 4, starScore: 100 },
        iron: { subLevels: 4, stars: 5, starScore: 100 },
        gold: { subLevels: 4, stars: 6, starScore: 100 },
        diamond: { subLevels: 4, stars: 8, starScore: 100 },
        bedrock: { subLevels: 4, stars: 10, starScore: 100 },
        crystal: { subLevels: null, stars: 1, starScore: 600 },
    },
    casual: {
        stone: { subLevels: 4, stars: 2, starScore: 100 },
        coal: { subLevels: 4, stars: 3, starScore: 100 },
        iron: { subLevels: 4, stars: 4, starScore: 100 },
        gold: { subLevels: 4, stars: 5, starScore: 100 },
        diamond: { subLevels: 4, stars: 6, starScore: 100 },
        bedrock: { subLevels: 4, stars: 7, starScore: 100 },
    },
};
const ROMAN_SUB_LEVELS = ['I', 'II', 'III', 'IV'];

const normalizeRankLevelName = (levelName?: string) => {
    const raw = levelName || '';
    const key = raw.split('.').pop() || raw;
    return key
        .replace(/[（(].*?[）)]/g, '')
        .replace(/\s+\d+\s*星.*$/, '')
        .replace(/\d+\s*星.*$/, '')
        .replace(/\s+[IVX]+$/, '')
        .trim();
};

const rankStar = (level: { levelName?: string; star?: number }) => {
    const star = Number(level.star) || 0;
    if (star) return star;
    const match = (level.levelName || '').match(/(\d+)\s*星/);
    return match ? Number(match[1]) || 0 : 0;
};

const rankKey = (levelName?: string) => {
    const key = normalizeRankLevelName(levelName);
    return S10_RANK_LEVEL_ALIASES[key] || key;
};
const formatRankLevel = (
    game: string,
    level: { levelName?: string; subLevel?: number; star?: number } | null | undefined
) => {
    if (!level) return wrLang('noRankLevel');
    const key = rankKey(level.levelName);
    const structure = S10_RANK_STRUCTURES[game]?.[key];
    const subLevel = Number(level.subLevel) || 0;
    const star = rankStar(level);
    const subLevelText = structure?.subLevels
        ? (ROMAN_SUB_LEVELS[
              subLevel >= 0 && subLevel < structure.subLevels
                  ? structure.subLevels - subLevel - 1
                  : structure.subLevels - subLevel
          ] ?? String(subLevel))
        : '';
    return [
        S10_RANK_LEVEL_NAMES[key] || level.levelName || wrLang('unknownRankLevel'),
        subLevelText,
        star ? wrLang('starUnit', { star }) : wrLang('zeroStar'),
    ]
        .filter(Boolean)
        .join(' ');
};
const getRankProgressFallback = (
    game: string,
    level: { levelName?: string } | null | undefined
) => {
    const structure = level ? S10_RANK_STRUCTURES[game]?.[rankKey(level.levelName)] : null;
    if (!structure) return null;
    return {
        toNextStar: structure.starScore,
        toNextSubLevel: structure.stars * structure.starScore,
        toNextLevel: (structure.subLevels ?? 1) * structure.stars * structure.starScore,
    };
};
const formatScore = (value: unknown) => {
    const num = Number(value);
    return Number.isFinite(num) ? wrLang('scoreUnit', { score: num }) : wrLang('noRecord');
};
const CURRENCY_LABELS: Record<string, string> = {
    coin: wrLang('ecCoin'),
    coins: wrLang('ecCoin'),
    ec_coin: wrLang('ecCoin'),
    ec_coins: wrLang('ecCoin'),
    diamond: wrLang('diamond'),
    diamonds: wrLang('diamond'),
    credits: wrLang('credit'),
    credit: wrLang('credit'),
    point: wrLang('credit'),
    points: wrLang('credit'),
    free_credits: wrLang('freeCredit'),
    free_credit: wrLang('freeCredit'),
    reward_credits: wrLang('freeCredit'),
};
const normalizeCurrency = (currency?: string) =>
    CURRENCY_LABELS[(currency || '').toLowerCase()] || currency || wrLang('unknownCurrency');
const formatAmount = (value: unknown) => {
    const num = Number(value);
    return Number.isFinite(num) ? num.toLocaleString('zh-CN') : wrLang('emptyText');
};
const displayMetric = (value: number | null) => value ?? wrLang('unknownMetric');

const formatSignedAmount = (value: number | null | undefined) => {
    if (value === null || value === undefined || !Number.isFinite(value)) return null;
    return `${value > 0 ? '+' : ''}${formatAmount(value)}`;
};
type WalletLotDisplay = WalletSummaryData['lots'][number];
const getLotRemainingAmount = (lot: WalletLotDisplay) => Number(lot.remainingAmount ?? 0) || 0;
const getLotTotalAmount = (lot: WalletLotDisplay) =>
    Number(lot.totalAmount ?? lot.remainingAmount ?? 0) || 0;
const formatLotExpire = (value?: string | null) => {
    if (!value) return wrLang('emptyText');
    const date = new Date(String(value));
    if (!Number.isFinite(date.getTime())) return String(value);
    const parts = getChinaParts(date);
    return wrLang('shortDate', { month: parts.month, day: parts.day });
};
const getPlayerAmount = (player: PlayerData | null, keys: string[]) => {
    for (const key of keys) {
        const value = player?.[key];
        const num = Number(value);
        if (Number.isFinite(num)) return num;
    }
    return null;
};
const getGameLabel = (value?: string, fallbackText?: string) =>
    getScoreTopGameLabel(value, fallbackText) || wrLang('unknownGame');
const getLeaderboardBoardLabel = (board: {
    game?: string;
    scoreType?: string;
    gameText?: string;
    typeText?: string;
    boardLabel?: string;
}) => {
    const game = getScoreTopGameLabel(board.game, board.gameText);
    const scoreType = getScoreTopTypeLabel(board.game, board.scoreType, board.typeText);
    return (
        [game, scoreType].filter(Boolean).join(' · ') || board.boardLabel || wrLang('unknownBoard')
    );
};
const EMPTY_LEADERBOARD_SUMMARY: WeeklyLeaderboardSummaryData = {
    rankedCount: 0,
    validCount: 0,
    best: null,
    topRanks: [],
};
const buildOverviewReview = (stats: WeeklyReportStats) => {
    if (stats.totalGames === 0) return wrLang('reviews.overviewZero');
    if (stats.totalGames >= 50) return wrLang('reviews.overviewMany', { games: stats.totalGames });
    if (stats.winRate >= 65) return wrLang('reviews.overviewHighWin', { winRate: stats.winRate });
    if (stats.winRate <= 25 && stats.totalGames >= 8)
        return wrLang('reviews.overviewLowWin', { winRate: stats.winRate });
    return wrLang('reviews.overviewDefault', { games: stats.totalGames });
};
const buildLeaderboardReview = (summary: WeeklyLeaderboardSummaryData) => {
    if (summary.best) return wrLang('reviews.leaderboardBest', { rank: summary.best.rank ?? '-' });
    if (summary.validCount > 0) return wrLang('reviews.leaderboardValid');
    return wrLang('reviews.leaderboardEmpty');
};
const buildBestDayReview = (bestDay: WeeklyBestDayData | null) => {
    if (!bestDay) return wrLang('reviews.bestDayEmpty');
    const date = bestDay.date.replace(/-/g, '.');
    if (bestDay.wins >= 10) return wrLang('reviews.bestDayWins', { date, wins: bestDay.wins });
    if (bestDay.kills >= 50) return wrLang('reviews.bestDayKills', { date, kills: bestDay.kills });
    return wrLang('reviews.bestDayDefault', { date });
};
const buildGamesReview = (stats: WeeklyReportStats) => {
    if (stats.gameStats.length === 0) return wrLang('reviews.gamesEmpty');
    if (stats.gameStats.length === 1)
        return wrLang('reviews.gamesSingle', { game: getGameLabel(stats.gameStats[0].game) });
    if (stats.gameStats.length >= 6)
        return wrLang('reviews.gamesMany', { count: stats.gameStats.length });
    return wrLang('reviews.gamesDefault', { game: getGameLabel(stats.gameStats[0].game) });
};
const buildWalletReview = (
    cards: { key: string; label: string; value: number | null }[],
    lotRemaining: number,
    soonestLot: WalletSummaryData['soonestLot']
) => {
    const visible = cards.filter(card => card.value != null && Number(card.value) > 0);
    if (soonestLot)
        return wrLang('reviews.walletExpire', {
            amount: formatAmount(soonestLot.amount),
            days: soonestLot.days,
        });
    if (lotRemaining > 0)
        return wrLang('reviews.walletFree', { amount: formatAmount(lotRemaining) });
    if (visible.length === 0) return wrLang('reviews.walletEmpty');
    return wrLang('reviews.walletDefault', { label: visible[0].label });
};
const buildTeamingReview = (
    logs: TeamingLogEntry[],
    bestMate?: { ecid: string; name?: string; count: number }
) => {
    if (bestMate && bestMate.count >= 10)
        return wrLang('reviews.teamStrong', {
            name: bestMate.name || bestMate.ecid,
            count: bestMate.count,
        });
    if (bestMate)
        return wrLang('reviews.teamMate', {
            name: bestMate.name || bestMate.ecid,
            count: bestMate.count,
        });
    if (logs.length > 0) return wrLang('reviews.teamLogs');
    return wrLang('reviews.teamEmpty');
};
const buildRankReview = (progress: RankSummaryData['current']) => {
    const versusScore = Number(progress.versus?.currentScore);
    const casualScore = Number(progress.casual?.currentScore);
    if (Number.isFinite(versusScore) && Number.isFinite(casualScore)) {
        if (versusScore > casualScore) return wrLang('reviews.rankVersus');
        if (casualScore > versusScore) return wrLang('reviews.rankCasual');
        return wrLang('reviews.rankSame');
    }
    return wrLang('reviews.rankEmpty');
};
const buildHighlightsReview = (stats: WeeklyReportStats) => {
    if (stats.maxWinStreak >= 5)
        return wrLang('reviews.highlightsStreak', { streak: stats.maxWinStreak });
    if (stats.bestKills >= 20) return wrLang('reviews.highlightsKills', { kills: stats.bestKills });
    if (stats.totalKills === 0) return wrLang('reviews.highlightsEmpty');
    return wrLang('reviews.highlightsDefault', { kills: stats.totalKills });
};
const withTimeout = async <T,>(promise: Promise<T>, timeoutMs = 8000): Promise<T | null> => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
        return await Promise.race([
            promise,
            new Promise<null>(resolve => {
                timer = setTimeout(() => resolve(null), timeoutMs);
            }),
        ]);
    } catch {
        return null;
    } finally {
        if (timer) clearTimeout(timer);
    }
};

type WeeklyRequestStatus = 'idle' | 'pending' | 'success' | 'error';
const isSettledStatus = (status: WeeklyRequestStatus) => status === 'success' || status === 'error';
type WeeklyRequestKey =
    'summary' | 'player-data' | 'rank-summary' | 'wallet' | 'teaming' | 'weekly-ranks';
type WeeklyRequestStatusMap = Record<WeeklyRequestKey, WeeklyRequestStatus>;

const WEEKLY_REQUEST_KEYS: WeeklyRequestKey[] = [
    'summary',
    'player-data',
    'rank-summary',
    'wallet',
    'teaming',
    'weekly-ranks',
];

const createWeeklyRequestStatus = (
    overrides: Partial<WeeklyRequestStatusMap> = {}
): WeeklyRequestStatusMap =>
    WEEKLY_REQUEST_KEYS.reduce((acc, key) => {
        acc[key] = overrides[key] ?? 'idle';
        return acc;
    }, {} as WeeklyRequestStatusMap);

interface TitleDef {
    icon: React.ReactNode;
    title: string;
    desc: string;
    color: string;
}

const genTitle = (stats: WeeklyReportStats): TitleDef => {
    if (stats.totalGames === 0)
        return {
            icon: <SmileOutlined />,
            title: wrLang('titles.walker'),
            desc: wrLang('titles.walkerDesc'),
            color: '#13c2c2',
        };
    if (stats.winRate >= 65 && stats.totalGames >= 20)
        return {
            icon: <CrownOutlined />,
            title: wrLang('titles.winner'),
            desc: wrLang('titles.winnerDesc', { winRate: stats.winRate, games: stats.totalGames }),
            color: '#faad14',
        };
    if (stats.avgKills >= 5 && stats.maxWinStreak >= 3)
        return {
            icon: <AimOutlined />,
            title: wrLang('titles.killer'),
            desc: wrLang('titles.killerDesc', { avgKills: stats.avgKills }),
            color: '#ff4d4f',
        };
    if (stats.maxWinStreak >= 5)
        return {
            icon: <RocketOutlined />,
            title: wrLang('titles.streak'),
            desc: wrLang('titles.streakDesc', { streak: stats.maxWinStreak }),
            color: '#722ed1',
        };
    if (stats.totalGames >= 50)
        return {
            icon: <FireOutlined />,
            title: wrLang('titles.active'),
            desc: wrLang('titles.activeDesc', { games: stats.totalGames }),
            color: '#eb2f96',
        };
    return {
        icon: <StarOutlined />,
        title: stats.topGame ? wrLang('titles.specialist') : wrLang('titles.player'),
        desc: stats.topGame
            ? wrLang('titles.specialistDesc', { game: getGameLabel(stats.topGame) })
            : wrLang('titles.playerDesc'),
        color: '#1677ff',
    };
};

const loadCanvasImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) => {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
};

const drawCoverImage = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number
) => {
    const scale = Math.max(width / image.width, height / image.height);
    const sw = width / scale;
    const sh = height / scale;
    const sx = Math.max(0, (image.width - sw) * 0.58);
    const sy = Math.max(0, (image.height - sh) * 0.5);
    ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height);
};

const WeeklyReportCover: React.FC<{
    playerName: string;
    week: number;
    start: Date;
    end: Date;
    headIconUrl: string;
    statusText?: string;
    statusTone?: 'loading' | 'error';
}> = ({ playerName, week, start, end, headIconUrl, statusText, statusTone }) => (
    <section className="wr-report-cover">
        <img
            className="wr-report-cover-bg"
            src="/image/media/backgrounds/Background@1x.png"
            alt=""
        />
        <div className="wr-report-cover-shade" />
        <div className="wr-report-cover-content">
            {headIconUrl && (
                <img
                    className="wr-report-cover-avatar"
                    src={headIconUrl}
                    alt=""
                    onError={event => {
                        event.currentTarget.style.display = 'none';
                    }}
                />
            )}
            <div className="wr-report-cover-kicker">{wrLang('fullTitle')}</div>
            <h1>{playerName}</h1>
            <p>
                {wrLang('coverWeekRange', { week, start: fmtDotDate(start), end: fmtDotDate(end) })}
            </p>
            <div className="wr-report-cover-tag">{wrLang('tapToRead')}</div>
            {statusText && (
                <div
                    className={`wr-report-cover-status ${statusTone === 'error' ? 'is-error' : ''}`}
                >
                    {statusTone === 'loading' && <Spin size="small" />}
                    <span>{statusText}</span>
                </div>
            )}
        </div>
    </section>
);

const WeeklySectionState: React.FC<{
    status: WeeklyRequestStatus;
    loadingText: string;
    errorText?: string;
    children: React.ReactNode;
}> = ({ status, loadingText, errorText, children }) => {
    if (status === 'idle' || status === 'pending') {
        return (
            <div className="wr-card wr-state-card">
                <Spin size="large" />
                <p>{loadingText}</p>
            </div>
        );
    }
    if (status === 'error') {
        return (
            <div className="wr-card wr-state-card wr-state-card-error">
                <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={errorText || wrLang('sectionLoadFailed')}
                />
            </div>
        );
    }
    return <>{children}</>;
};

const WeeklyReport: React.FC = () => {
    usePageTitle(wrLang('title'));
    const { ecid: routeEcid } = useParams<{ ecid?: string }>();
    const location = useLocation();
    const { getThemeColor, isDark } = useTheme();
    const { message: messageApi } = App.useApp();
    const routeState = (location.state ?? {}) as WeeklyReportLocationState;
    const stateAccounts = useMemo(() => {
        const list = Array.isArray(routeState.weeklyAccounts) ? routeState.weeklyAccounts : [];
        if (list.length > 0) return list;
        return routeState.weeklyAccount ? [routeState.weeklyAccount] : [];
    }, [routeState.weeklyAccount, routeState.weeklyAccounts]);
    const routePlayerData = useMemo<PlayerData | null>(() => {
        const player = routeState.playerData;
        if (!player) return null;
        return {
            ecid: String(player.ecid || routeEcid || ''),
            displayName: player.displayName || player.name,
            coin: Number(player.coin ?? player.coins ?? player.ecCoin ?? player.ecCoins ?? 0),
            diamond: Number(player.diamond ?? player.diamonds ?? 0),
        };
    }, [routeEcid, routeState.playerData]);

    const [loadingAcc, setLoadingAcc] = useState(() => stateAccounts.length === 0);
    const [accounts, setAccounts] = useState<PlayerBindListData[]>(stateAccounts);
    const [ecid, setEcid] = useState<string | null>(routeEcid || null);
    const [week, setWeek] = useState(DEFAULT_REPORT_WEEK);
    const [maxReportWeek, setMaxReportWeek] = useState(DEFAULT_REPORT_WEEK);
    const [activeSlideKey, setActiveSlideKey] = useState('cover');
    const [loading, setLoading] = useState(false);
    const [requestStatus, setRequestStatus] = useState<WeeklyRequestStatusMap>(() =>
        createWeeklyRequestStatus()
    );
    const [stats, setStats] = useState<WeeklyReportStats>(EMPTY_WEEKLY_STATS);
    const [bestDay, setBestDay] = useState<WeeklyBestDayData | null>(null);
    const [pData, setPData] = useState<PlayerData | null>(routePlayerData);
    const [rankSummary, setRankSummary] = useState<RankSummaryData | null>(null);
    const [walletSummary, setWalletSummary] = useState<WalletSummaryData | null>(null);
    const [teaming, setTeaming] = useState<TeamingLogData | null>(null);
    const [leaderboardSummary, setLeaderboardSummary] =
        useState<WeeklyLeaderboardSummaryData | null>(null);
    const [shareImage, setShareImage] = useState('');
    const [isGeneratingShare, setIsGeneratingShare] = useState(false);
    const [isMusicOn, setIsMusicOn] = useState(true);
    const [controlsOpen, setControlsOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [headIconUrl, setHeadIconUrl] = useState('');
    const requestSeqRef = useRef(0);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const controlsTimerRef = useRef<number | null>(null);
    const previousActivePageRef = useRef(0);

    const ws = useMemo(() => getWeekStart(week), [week]);
    const we = useMemo(() => new Date(ws.getTime() + 7 * DAY_MS), [ws]);
    const displayEnd = useMemo(() => new Date(we.getTime() - 1000), [we]);

    useEffect(() => {
        let cancelled = false;
        void fetchWeeklyReportConfig()
            .then(response => {
                if (cancelled) return;
                const nextMaxWeek = Math.max(
                    1,
                    Number(response?.data?.maxReportWeek) || DEFAULT_REPORT_WEEK
                );
                const nextReportWeek = Math.min(
                    nextMaxWeek,
                    Math.max(1, Number(response?.data?.reportWeek) || nextMaxWeek)
                );
                setMaxReportWeek(nextMaxWeek);
                setWeek(current => Math.min(nextMaxWeek, Math.max(current, nextReportWeek)));
            })
            .catch(() => {
                if (!cancelled) {
                    setMaxReportWeek(DEFAULT_REPORT_WEEK);
                    setWeek(current => Math.min(current, DEFAULT_REPORT_WEEK));
                }
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!ecid) {
            setHeadIconUrl(prev => {
                if (prev) URL.revokeObjectURL(prev);
                return '';
            });
            return;
        }

        let activeUrl = '';
        let cancelled = false;

        void fetchPlayerHeadIconBlobUrl({ ecid, size: 128, frame: true })
            .then(url => {
                if (cancelled) {
                    URL.revokeObjectURL(url);
                    return;
                }
                activeUrl = url;
                setHeadIconUrl(prev => {
                    if (prev) URL.revokeObjectURL(prev);
                    return url;
                });
            })
            .catch(() => {
                if (!cancelled) {
                    setHeadIconUrl(prev => {
                        if (prev) URL.revokeObjectURL(prev);
                        return '';
                    });
                }
            });

        return () => {
            cancelled = true;
            if (activeUrl) URL.revokeObjectURL(activeUrl);
        };
    }, [ecid]);

    useEffect(() => {
        if (stateAccounts.length > 0) {
            setAccounts(stateAccounts);
            if (!routeEcid && stateAccounts[0]) setEcid(stateAccounts[0].ecid);
            setLoadingAcc(false);
            return;
        }
        setLoadingAcc(true);
        fetchData({
            url: '/ec/list',
            method: 'GET',
            data: {},
            setData: (result: any) => {
                const list: PlayerBindListData[] = result?.data ?? result ?? [];
                setAccounts(list);
                if (!routeEcid && list.length > 0) setEcid(list[0].ecid);
                setLoadingAcc(false);
            },
            setSpin: () => setLoadingAcc(false),
        });
    }, [routeEcid, stateAccounts]);

    const loadReport = useCallback(async () => {
        if (!ecid) return;
        const requestSeq = requestSeqRef.current + 1;
        requestSeqRef.current = requestSeq;
        const hasRoutePlayerAmounts = Boolean(
            routePlayerData &&
            getPlayerAmount(routePlayerData, ['coin', 'coins', 'ecCoin', 'ecCoins']) != null &&
            getPlayerAmount(routePlayerData, ['diamond', 'diamonds']) != null
        );
        const markStatus = (key: WeeklyRequestKey, status: WeeklyRequestStatus) => {
            if (requestSeq === requestSeqRef.current) {
                setRequestStatus(prev => ({ ...prev, [key]: status }));
            }
        };
        setLoading(true);
        setError(null);
        setRequestStatus(
            createWeeklyRequestStatus({
                summary: 'pending',
                'player-data': hasRoutePlayerAmounts ? 'success' : 'pending',
                'rank-summary': 'pending',
                wallet: 'pending',
                teaming: 'pending',
                'weekly-ranks': 'pending',
            })
        );
        setStats(EMPTY_WEEKLY_STATS);
        setBestDay(null);
        setPData(routePlayerData);
        setRankSummary(null);
        setWalletSummary(null);
        setTeaming(null);
        setLeaderboardSummary(null);
        const startTime = formatApiDateTime(ws);
        const endTime = formatApiDateTime(new Date(we.getTime() - 1000));
        const stillCurrent = () => requestSeq === requestSeqRef.current;
        const requests: Promise<unknown>[] = [];

        requests.push(
            withTimeout(
                fetchWeeklySummary({ ecid, startTime, endTime, current: 1, pageSize: 100 }),
                10000
            ).then(summary => {
                if (!stillCurrent()) return;
                if (!summary?.data?.stats) {
                    markStatus('summary', 'error');
                    setError(gLang('weeklyReport.loadFailed'));
                    return;
                }
                setStats({
                    ...EMPTY_WEEKLY_STATS,
                    ...summary.data.stats,
                    gameStats: summary.data.stats.gameStats ?? [],
                });
                setBestDay(summary.data.bestDay ?? null);
                markStatus('summary', 'success');
            })
        );

        if (!hasRoutePlayerAmounts) {
            requests.push(
                withTimeout(fetchPlayerData(ecid), 6000).then(player => {
                    if (!stillCurrent()) return;
                    if (player?.data) setPData(player.data);
                    markStatus('player-data', player?.data ? 'success' : 'error');
                })
            );
        }

        requests.push(
            withTimeout(
                fetchWeeklyRankSummary({ ecid, season: RANK_SEASON, week }).then(
                    res => res.data ?? null
                ),
                7000
            ).then(rankData => {
                if (!stillCurrent()) return;
                setRankSummary(rankData);
                markStatus('rank-summary', rankData ? 'success' : 'error');
            })
        );

        requests.push(
            withTimeout(
                fetchWeeklyWalletSummary({ ecid, week }).then(res => res.data ?? null),
                6000
            ).then(walletData => {
                if (!stillCurrent()) return;
                setWalletSummary(walletData);
                markStatus('wallet', walletData ? 'success' : 'error');
            })
        );

        requests.push(
            withTimeout(
                fetchWeeklyTeaming({ ecid, startTime, endTime, current: 1, pageSize: 100 }).then(
                    res => res.data ?? null
                ),
                6000
            ).then(teamingData => {
                if (!stillCurrent()) return;
                const teamingAvailable = teamingData?.available === true;
                setTeaming(teamingAvailable ? teamingData : null);
                markStatus('teaming', teamingAvailable ? 'success' : 'error');
            })
        );

        requests.push(
            withTimeout(
                fetchWeeklyLeaderboardSummary({ ecid, week }).then(res => res.data ?? null),
                9000
            ).then(weeklyRanks => {
                if (!stillCurrent()) return;
                setLeaderboardSummary(weeklyRanks);
                markStatus('weekly-ranks', weeklyRanks ? 'success' : 'error');
            })
        );

        void Promise.allSettled(requests).then(() => {
            if (stillCurrent()) setLoading(false);
        });
    }, [ecid, routePlayerData, week, ws, we]);

    useEffect(() => {
        if (ecid) loadReport();
    }, [ecid, loadReport]);
    useEffect(() => {
        setActiveSlideKey('cover');
    }, [ecid, week]);

    const playMusic = useCallback(async () => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.volume = 0.42;
        try {
            await audio.play();
            setIsMusicOn(true);
        } catch {
            // Browsers may block autoplay until the first user gesture.
        }
    }, []);

    const pauseMusic = useCallback(() => {
        audioRef.current?.pause();
        setIsMusicOn(false);
    }, []);

    const toggleMusic = useCallback(() => {
        if (audioRef.current && !audioRef.current.paused) {
            pauseMusic();
            return;
        }
        void playMusic();
    }, [pauseMusic, playMusic]);

    const revealControls = useCallback((hold = false) => {
        if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
        setControlsOpen(true);
        if (!hold) {
            controlsTimerRef.current = window.setTimeout(() => setControlsOpen(false), 3600);
        }
    }, []);

    const scheduleHideControls = useCallback(() => {
        if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
        controlsTimerRef.current = window.setTimeout(() => setControlsOpen(false), 1400);
    }, []);

    useEffect(
        () => () => {
            if (controlsTimerRef.current) window.clearTimeout(controlsTimerRef.current);
        },
        []
    );

    useEffect(() => {
        if (!loadingAcc && !loading && !error && isMusicOn) void playMusic();
    }, [error, isMusicOn, loading, loadingAcc, playMusic]);

    const title = useMemo(() => genTitle(stats), [stats]);
    const currentAccount = accounts.find(account => account.ecid === ecid);
    const playerName =
        currentAccount?.name || pData?.displayName || ecid || wrLang('defaultPlayerName');
    const reportPlayerName =
        currentAccount?.name ||
        (typeof pData?.displayName === 'string' ? pData.displayName : '') ||
        wrLang('defaultPlayerName');
    const creditLots = useMemo(
        () =>
            [...(walletSummary?.lots ?? [])]
                .filter(lot => getLotRemainingAmount(lot) > 0)
                .sort((a, b) => {
                    const aTime = a.expireAt
                        ? new Date(String(a.expireAt)).getTime()
                        : Number.POSITIVE_INFINITY;
                    const bTime = b.expireAt
                        ? new Date(String(b.expireAt)).getTime()
                        : Number.POSITIVE_INFINITY;
                    return aTime - bTime;
                }),
        [walletSummary]
    );
    const teamLogs = useMemo(() => (Array.isArray(teaming?.logs) ? teaming.logs : []), [teaming]);
    const bestMate = teaming?.bestMate || null;
    const lotRemaining = walletSummary?.freeCreditRemaining ?? 0;
    const soonestLot = walletSummary?.soonestLot ?? null;
    const finalizedWalletSnapshot = walletSummary?.finalizedSnapshot ?? null;
    const currencyCards = useMemo(
        () => [
            {
                key: 'coin',
                label: wrLang('ecCoin'),
                value:
                    finalizedWalletSnapshot?.coin ??
                    getPlayerAmount(pData, ['coin', 'coins', 'ecCoin', 'ecCoins']),
                delta: walletSummary?.comparison?.coin ?? null,
            },
            {
                key: 'diamond',
                label: wrLang('diamond'),
                value:
                    finalizedWalletSnapshot?.diamond ??
                    getPlayerAmount(pData, ['diamond', 'diamonds']),
                delta: walletSummary?.comparison?.diamond ?? null,
            },
            {
                key: 'credits',
                label: wrLang('credit'),
                value:
                    finalizedWalletSnapshot?.creditBalance ?? walletSummary?.creditBalance ?? null,
                delta: walletSummary?.comparison?.creditBalance ?? null,
            },
            {
                key: 'free_credits',
                label: wrLang('freeCredit'),
                value: finalizedWalletSnapshot?.freeCreditRemaining ?? lotRemaining,
                delta: walletSummary?.comparison?.freeCreditRemaining ?? null,
            },
        ],
        [finalizedWalletSnapshot, lotRemaining, pData, walletSummary]
    );
    const weeklyRankSummary = leaderboardSummary ?? EMPTY_LEADERBOARD_SUMMARY;
    const showLeaderboardSlide = Boolean(leaderboardSummary && weeklyRankSummary.rankedCount > 0);
    const reviews = useMemo(
        () => ({
            overview: buildOverviewReview(stats),
            leaderboard: buildLeaderboardReview(weeklyRankSummary),
            bestDay: buildBestDayReview(bestDay),
            games: buildGamesReview(stats),
            wallet: buildWalletReview(currencyCards, lotRemaining, soonestLot),
            teaming: buildTeamingReview(teamLogs, bestMate ?? undefined),
            rank: buildRankReview(rankSummary?.current ?? { casual: null, versus: null }),
            highlights: buildHighlightsReview(stats),
        }),
        [
            bestDay,
            bestMate,
            currencyCards,
            lotRemaining,
            rankSummary,
            soonestLot,
            stats,
            teamLogs,
            weeklyRankSummary,
        ]
    );
    const summaryStatus = requestStatus.summary;
    const leaderboardPageStatus = requestStatus['weekly-ranks'];
    const walletPageStatus: WeeklyRequestStatus =
        requestStatus.wallet === 'pending' || requestStatus['player-data'] === 'pending'
            ? 'pending'
            : requestStatus.wallet === 'error'
              ? 'error'
              : 'success';
    const teamingPageStatus = requestStatus.teaming;
    const rankPageStatus = requestStatus['rank-summary'];

    const generateShareSnapshot = useCallback(async () => {
        if (isGeneratingShare) return;
        setIsGeneratingShare(true);
        try {
            const canvas = document.createElement('canvas');
            const scale = 2;
            const width = 900;
            const height = 1200;
            canvas.width = width * scale;
            canvas.height = height * scale;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas unavailable');
            ctx.scale(scale, scale);
            ctx.fillStyle = '#eef2f7';
            ctx.fillRect(0, 0, width, height);

            try {
                const bgImage = await loadCanvasImage('/image/media/backgrounds/Background@1x.png');
                drawCoverImage(ctx, bgImage, 0, 0, width, height);
            } catch {
                ctx.fillStyle = '#111827';
                ctx.fillRect(0, 0, width, height);
            }

            const gradient = ctx.createLinearGradient(0, 0, 0, height);
            gradient.addColorStop(0, 'rgba(3,7,18,0.20)');
            gradient.addColorStop(0.55, 'rgba(3,7,18,0.58)');
            gradient.addColorStop(1, 'rgba(3,7,18,0.92)');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);

            drawRoundedRect(ctx, 72, 78, 756, 1044, 42);
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.fill();

            if (headIconUrl) {
                try {
                    const avatar = await loadCanvasImage(headIconUrl);
                    drawRoundedRect(ctx, 110, 118, 116, 116, 28);
                    ctx.save();
                    ctx.clip();
                    ctx.drawImage(avatar, 110, 118, 116, 116);
                    ctx.restore();
                } catch {
                    ctx.fillStyle = '#dbeafe';
                    drawRoundedRect(ctx, 110, 118, 116, 116, 28);
                    ctx.fill();
                }
            }

            ctx.fillStyle = '#0f172a';
            ctx.font = '900 54px sans-serif';
            ctx.fillText(reportPlayerName, 252, 158);
            ctx.font = '800 26px sans-serif';
            ctx.fillStyle = '#2563eb';
            ctx.fillText(
                wrLang('coverWeekRange', {
                    week,
                    start: fmtDotDate(ws),
                    end: fmtDotDate(displayEnd),
                }),
                252,
                202
            );
            ctx.fillStyle = '#64748b';
            ctx.font = '700 24px sans-serif';
            ctx.fillText(`${fmtDotDate(ws)} - ${fmtDotDate(displayEnd)}`, 252, 238);

            ctx.fillStyle = title.color;
            ctx.font = '900 62px sans-serif';
            ctx.fillText(title.title, 110, 352);
            ctx.fillStyle = '#475569';
            ctx.font = '700 26px sans-serif';
            const desc = String(title.desc || '').slice(0, 34);
            ctx.fillText(desc, 110, 402);

            const metrics = [
                [wrLang('games'), String(stats.totalGames), '#2563eb'],
                [
                    wrLang('winRate'),
                    `${stats.winRate}%`,
                    stats.winRate >= 50 ? '#16a34a' : '#ef4444',
                ],
                [wrLang('scoreKill'), String(stats.totalKills), '#ef4444'],
                [wrLang('maxWinStreak'), String(stats.maxWinStreak), '#9333ea'],
            ];
            metrics.forEach(([label, value, color], index) => {
                const x = 110 + (index % 2) * 340;
                const y = 484 + Math.floor(index / 2) * 158;
                drawRoundedRect(ctx, x, y, 300, 120, 26);
                ctx.fillStyle = '#f8fafc';
                ctx.fill();
                ctx.fillStyle = color;
                ctx.font = '900 42px sans-serif';
                ctx.fillText(value, x + 28, y + 56);
                ctx.fillStyle = '#64748b';
                ctx.font = '800 22px sans-serif';
                ctx.fillText(label, x + 28, y + 92);
            });

            ctx.fillStyle = '#0f172a';
            ctx.font = '900 30px sans-serif';
            ctx.fillText(wrLang('highlightsTitle'), 110, 858);
            ctx.fillStyle = '#475569';
            ctx.font = '700 25px sans-serif';
            const bestText = bestDay
                ? `${bestDay.date.replace(/-/g, '.')} ${getGameLabel(bestDay.topGame || undefined)} ${wrLang('scoreWin')} ${bestDay.wins}`
                : wrLang('reviews.bestDayEmpty');
            ctx.fillText(bestText.slice(0, 32), 110, 908);
            const boardText = weeklyRankSummary.best
                ? `${weeklyRankSummary.best.boardLabel} ${wrLang('rankText', { rank: weeklyRankSummary.best.rank ?? '-' })}`
                : wrLang('noWeeklyBoard');
            ctx.fillText(boardText.slice(0, 32), 110, 952);

            ctx.fillStyle = '#94a3b8';
            ctx.font = '800 22px sans-serif';
            ctx.fillText(wrLang('shareFooter'), 110, 1060);

            const image = canvas.toDataURL('image/png');
            setShareImage(image);
            messageApi.success(wrLang('snapshotSuccess'));
        } catch {
            messageApi.error(wrLang('snapshotFail'));
        } finally {
            setIsGeneratingShare(false);
        }
    }, [
        bestDay,
        displayEnd,
        headIconUrl,
        isGeneratingShare,
        messageApi,
        reportPlayerName,
        stats,
        title,
        week,
        weeklyRankSummary,
        ws,
    ]);

    const downloadShareSnapshot = useCallback(() => {
        if (!shareImage) {
            messageApi.info(wrLang('snapshotFirst'));
            return;
        }
        const link = document.createElement('a');
        link.href = shareImage;
        link.download = `MyEC-weekly-report-${week}.png`;
        link.click();
    }, [messageApi, shareImage, week]);

    const shareSnapshot = useCallback(async () => {
        if (!shareImage) {
            messageApi.info(wrLang('snapshotFirst'));
            return;
        }
        try {
            const blob = await (await fetch(shareImage)).blob();
            const file = new File([blob], `MyEC-weekly-report-${week}.png`, {
                type: 'image/png',
            });
            if (navigator.share && navigator.canShare?.({ files: [file] })) {
                await navigator.share({ title: wrLang('shareTitle'), files: [file] });
            } else {
                downloadShareSnapshot();
            }
        } catch {
            downloadShareSnapshot();
        }
    }, [downloadShareSnapshot, messageApi, shareImage, week]);

    const card = getThemeColor({ light: '#ffffff', dark: '#1a1a1a' });
    const txt = getThemeColor({ light: '#111827', dark: '#f0f0f0' });
    const sub = getThemeColor({ light: '#6b7280', dark: '#9ca3af' });

    const rankSlides = useMemo(() => {
        const periodScoresByMode = {
            casual: rankSummary?.periodScoresByMode.casual ?? [],
            versus: rankSummary?.periodScoresByMode.versus ?? [],
        };
        const availablePeriods = rankSummary?.availablePeriods.length
            ? rankSummary.availablePeriods
            : Array.from(
                  new Set([
                      ...periodScoresByMode.casual.map(period => period.period),
                      ...periodScoresByMode.versus.map(period => period.period),
                  ])
              ).filter(Boolean);
        const periodLabel =
            availablePeriods.length > 0
                ? wrLang('availablePeriods', { count: availablePeriods.join(' / ') })
                : null;
        const historicalSeasons = (rankSummary?.historicalSeasons ?? [])
            .filter(season => Boolean(season?.casual || season?.versus))
            .slice(0, 3);
        const weeklyTrend = (rankSummary?.weeklyTrend ?? []).filter(
            point =>
                Number.isFinite(point.reportWeek) &&
                (Number.isFinite(point.casualScore) || Number.isFinite(point.versusScore))
        );

        return { periodLabel, historicalSeasons, periodScoresByMode, weeklyTrend };
    }, [rankSummary]);

    const slides = useMemo(() => {
        const renderWithState = (
            status: WeeklyRequestStatus,
            loadingText: string,
            node: React.ReactNode,
            errorText?: string
        ) => (
            <WeeklySectionState status={status} loadingText={loadingText} errorText={errorText}>
                {node}
            </WeeklySectionState>
        );
        const orderedSlides = [
            {
                key: 'cover',
                node: (
                    <WeeklyReportCover
                        playerName={reportPlayerName}
                        week={week}
                        start={ws}
                        end={displayEnd}
                        headIconUrl={headIconUrl}
                        statusText={
                            summaryStatus === 'pending'
                                ? wrLang('summaryLoading')
                                : error || undefined
                        }
                        statusTone={
                            summaryStatus === 'pending' ? 'loading' : error ? 'error' : undefined
                        }
                    />
                ),
            },
            {
                key: 'overview',
                node: renderWithState(
                    summaryStatus,
                    wrLang('summaryLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <BarChartOutlined /> {wrLang('overviewTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.overview}
                        </p>
                        <div className="wr-grid-4">
                            {[
                                { v: stats.totalGames, l: wrLang('totalMatches'), c: '#1677ff' },
                                { v: stats.totalWins, l: wrLang('victory'), c: '#52c41a' },
                                {
                                    v: `${stats.winRate}%`,
                                    l: wrLang('winRate'),
                                    c: stats.winRate >= 50 ? '#52c41a' : '#ff4d4f',
                                },
                                { v: displayMetric(stats.kda), l: 'KDA', c: '#722ed1' },
                            ].map(item => (
                                <div key={item.l} className="wr-cell">
                                    <div className="wr-cell-num" style={{ color: item.c }}>
                                        {item.v}
                                    </div>
                                    <div className="wr-cell-lbl" style={{ color: sub }}>
                                        {item.l}
                                    </div>
                                </div>
                            ))}
                        </div>
                        {stats.totalGames > 0 && (
                            <div className="wr-bar-wrap">
                                <Progress
                                    percent={stats.winRate}
                                    showInfo={false}
                                    strokeColor={stats.winRate >= 50 ? '#52c41a' : '#ff4d4f'}
                                />
                                <span className="wr-bar-text" style={{ color: sub }}>
                                    {wrLang('winLose', {
                                        losses: stats.totalGames - stats.totalWins,
                                    }).replace(
                                        wrLang('victory'),
                                        `${stats.totalWins}${wrLang('scoreWin')}`
                                    )}
                                </span>
                            </div>
                        )}
                    </div>,
                    error || wrLang('loadFailed')
                ),
            },
            {
                key: 'leaderboard',
                node: renderWithState(
                    leaderboardPageStatus,
                    wrLang('leaderboardLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <OrderedListOutlined /> {wrLang('leaderboardTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.leaderboard}
                        </p>
                        <p className="wr-rank-copy" style={{ color: sub }}>
                            {wrLang('leaderboardScope')}
                            {fmtShort(ws)} ~ {fmtShort(displayEnd)}
                        </p>
                        <div className="wr-board-hero">
                            <div className={weeklyRankSummary.rankedCount > 0 ? 'is-ranked' : ''}>
                                <span style={{ color: sub }}>{wrLang('isRanked')}</span>
                                <strong style={{ color: txt }}>
                                    {weeklyRankSummary.rankedCount > 0
                                        ? wrLang('ranked')
                                        : wrLang('notRanked')}
                                </strong>
                            </div>
                            <div>
                                <span style={{ color: sub }}>{wrLang('hitWeeklyBoard')}</span>
                                <strong style={{ color: txt }}>
                                    {weeklyRankSummary.rankedCount} / {weeklyRankSummary.validCount}
                                </strong>
                            </div>
                        </div>
                        {weeklyRankSummary.best ? (
                            <div className="wr-board-best">
                                <div>
                                    <span style={{ color: sub }}>{wrLang('bestRank')}</span>
                                    <b style={{ color: txt }}>
                                        {wrLang('rankText', {
                                            rank: weeklyRankSummary.best.rank ?? '-',
                                        })}
                                    </b>
                                </div>
                                <div>
                                    <span style={{ color: sub }}>{wrLang('board')}</span>
                                    <b style={{ color: txt }}>
                                        {getLeaderboardBoardLabel(weeklyRankSummary.best)}
                                    </b>
                                </div>
                                <div>
                                    <span style={{ color: sub }}>{wrLang('score')}</span>
                                    <b style={{ color: txt }}>
                                        {formatAmount(weeklyRankSummary.best.score)}
                                    </b>
                                </div>
                                <div>
                                    <span style={{ color: sub }}>{wrLang('boardPlayers')}</span>
                                    <b style={{ color: txt }}>
                                        {formatAmount(weeklyRankSummary.best.total)}
                                    </b>
                                </div>
                            </div>
                        ) : (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={wrLang('noWeeklyBoard')}
                            />
                        )}
                        {weeklyRankSummary.topRanks.length > 1 && (
                            <div className="wr-board-list">
                                {weeklyRankSummary.topRanks.map((rank, index) => (
                                    <div
                                        className="wr-board-row"
                                        key={`${rank.game}-${rank.scoreType}-${rank.rank ?? index}`}
                                    >
                                        <span>{getLeaderboardBoardLabel(rank)}</span>
                                        <b>{wrLang('rankText', { rank: rank.rank ?? '-' })}</b>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>,
                    wrLang('leaderboardLoadFailed')
                ),
            },
            {
                key: 'best-day',
                node: renderWithState(
                    summaryStatus,
                    wrLang('summaryLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <FireOutlined /> {wrLang('bestDayTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.bestDay}
                        </p>
                        {bestDay ? (
                            <>
                                <div className="wr-best-day-hero">
                                    <div>
                                        <span style={{ color: sub }}>
                                            {wrLang('highlightDate')}
                                        </span>
                                        <strong style={{ color: txt }}>
                                            {bestDay.date.replace(/-/g, '.')}
                                        </strong>
                                    </div>
                                    <div>
                                        <span style={{ color: sub }}>{wrLang('mainMode')}</span>
                                        <strong style={{ color: txt }}>
                                            {getGameLabel(bestDay.topGame || undefined)}
                                        </strong>
                                    </div>
                                </div>
                                <div className="wr-best-day-grid">
                                    <div>
                                        <b>{bestDay.wins}</b>
                                        <span>{wrLang('scoreWin')}</span>
                                    </div>
                                    <div>
                                        <b>{bestDay.kills}</b>
                                        <span>{wrLang('scoreKill')}</span>
                                    </div>
                                    <div>
                                        <b>{bestDay.assists}</b>
                                        <span>{wrLang('assists')}</span>
                                    </div>
                                    <div>
                                        <b>{displayMetric(bestDay.beds)}</b>
                                        <span>{wrLang('bedsDestroyed')}</span>
                                    </div>
                                </div>
                                <p className="wr-social-copy" style={{ color: sub }}>
                                    {wrLang('bestDaySummary', {
                                        games: bestDay.games,
                                        wins: bestDay.wins,
                                    })}
                                </p>
                            </>
                        ) : (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={wrLang('noBestDay')}
                            />
                        )}
                    </div>,
                    error || wrLang('loadFailed')
                ),
            },
            {
                key: 'highlights',
                node: renderWithState(
                    summaryStatus,
                    wrLang('summaryLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <TrophyOutlined /> {wrLang('highlightsTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.highlights}
                        </p>
                        <div className="wr-grid-3">
                            {[
                                {
                                    v: stats.totalKills,
                                    l: wrLang('totalKills'),
                                    ic: <AimOutlined />,
                                    c: '#ff4d4f',
                                },
                                {
                                    v: stats.avgKills,
                                    l: wrLang('avgKillsLabel'),
                                    ic: <ThunderboltOutlined />,
                                    c: '#faad14',
                                },
                                {
                                    v: stats.bestKills,
                                    l: wrLang('singleBest'),
                                    ic: <StarOutlined />,
                                    c: '#722ed1',
                                },
                                {
                                    v: stats.maxWinStreak,
                                    l: wrLang('maxWinStreak'),
                                    ic: <RocketOutlined />,
                                    c: '#eb2f96',
                                },
                                {
                                    v: stats.totalAssists,
                                    l: wrLang('totalAssistsLabel'),
                                    ic: <FireOutlined />,
                                    c: '#1677ff',
                                },
                                {
                                    v: displayMetric(stats.totalDeaths),
                                    l: wrLang('totalDeaths'),
                                    ic: <HeartOutlined />,
                                    c: '#13c2c2',
                                },
                            ].map(item => (
                                <div key={item.l} className="wr-hl-card">
                                    <span style={{ fontSize: 24, color: item.c }}>{item.ic}</span>
                                    <div className="wr-hl-num">{item.v}</div>
                                    <div className="wr-hl-lbl" style={{ color: sub }}>
                                        {item.l}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>,
                    error || wrLang('loadFailed')
                ),
            },
            {
                key: 'games',
                node: renderWithState(
                    summaryStatus,
                    wrLang('summaryLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <StarOutlined /> {wrLang('gamesProfileTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.games}
                        </p>
                        {stats.gameStats.length === 0 ? (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={wrLang('noGameRecord')}
                            />
                        ) : (
                            <div className="wr-game-list">
                                {stats.gameStats.map((game, index) => (
                                    <div className="wr-game-row" key={game.game}>
                                        <div
                                            className="wr-game-rank"
                                            style={{
                                                background:
                                                    index < 3
                                                        ? ['#faad14', '#d9d9d9', '#b87333'][index] +
                                                          '20'
                                                        : '#f0f0f015',
                                                color:
                                                    index < 3
                                                        ? ['#faad14', '#bfbfbf', '#b87333'][index]
                                                        : sub,
                                            }}
                                        >
                                            {index + 1}
                                        </div>
                                        <div className="wr-game-info">
                                            <div className="wr-game-name" style={{ color: txt }}>
                                                {getGameLabel(game.game)}
                                            </div>
                                            <div className="wr-game-sub" style={{ color: sub }}>
                                                {wrLang('gameRowMeta', {
                                                    games: game.games,
                                                    winRate: game.wr,
                                                    kills: game.kills,
                                                })}
                                            </div>
                                        </div>
                                        <div className="wr-game-bar">
                                            <Progress
                                                percent={game.wr}
                                                showInfo={false}
                                                strokeColor={game.wr >= 50 ? '#52c41a' : '#ff4d4f'}
                                                size="small"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>,
                    error || wrLang('loadFailed')
                ),
            },
            {
                key: 'wallet',
                node: renderWithState(
                    walletPageStatus,
                    wrLang('walletLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <WalletOutlined /> {wrLang('walletTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.wallet}
                        </p>
                        <div className="wr-wallet-grid">
                            {currencyCards.map(item => (
                                <div key={item.key} className="wr-wallet-card">
                                    <div className="wr-wallet-label" style={{ color: sub }}>
                                        {item.label}
                                    </div>
                                    <div className="wr-wallet-value" style={{ color: txt }}>
                                        {item.value != null
                                            ? formatAmount(item.value)
                                            : wrLang('noRecord')}
                                    </div>
                                    {item.delta !== null && walletSummary?.comparison && (
                                        <div
                                            className={`wr-wallet-delta ${item.delta > 0 ? 'is-up' : item.delta < 0 ? 'is-down' : ''}`}
                                        >
                                            {wrLang('wealthComparedWithPreviousWeek', {
                                                week: walletSummary.comparison.previousWeek,
                                                amount: formatSignedAmount(item.delta) || '0',
                                            })}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="wr-wallet-note" style={{ color: sub }}>
                            <GiftOutlined />{' '}
                            {wrLang('freeCreditRemaining', { amount: formatAmount(lotRemaining) })}
                        </div>
                        <div className="wr-wallet-expire" style={{ color: txt }}>
                            {soonestLot
                                ? wrLang('freeCreditExpireSoon', {
                                      amount: formatAmount(soonestLot.amount),
                                      days: soonestLot.days,
                                  })
                                : wrLang('freeCreditNoExpire')}
                        </div>
                        {creditLots.length > 0 && (
                            <div className="wr-lot-list">
                                {creditLots.slice(0, 5).map((lot, index) => (
                                    <div
                                        className="wr-lot-row"
                                        key={`${lot.currency || 'lot'}-${lot.expireAt || index}-${index}`}
                                    >
                                        <span style={{ color: sub }}>
                                            {normalizeCurrency(lot.currency)}
                                        </span>
                                        <b style={{ color: txt }}>
                                            {formatAmount(getLotRemainingAmount(lot))}
                                        </b>
                                        <em>
                                            {formatAmount(getLotTotalAmount(lot))} /{' '}
                                            {formatLotExpire(lot.expireAt)}
                                        </em>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>,
                    wrLang('walletLoadFailed')
                ),
            },
            {
                key: 'teaming',
                node: renderWithState(
                    teamingPageStatus,
                    wrLang('teamingLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <TeamOutlined /> {wrLang('teamingTitle')}
                        </h2>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.teaming}
                        </p>
                        <div className="wr-social-hero">
                            <div>
                                <span style={{ color: sub }}>{wrLang('weeklyTeamLogs')}</span>
                                <strong style={{ color: txt }}>
                                    {teaming?.logCount ?? teamLogs.length}
                                </strong>
                            </div>
                            <div>
                                <span style={{ color: sub }}>{wrLang('bestMate')}</span>
                                <strong style={{ color: txt }}>
                                    {bestMate
                                        ? bestMate.name || bestMate.ecid
                                        : wrLang('noFixedMate')}
                                </strong>
                            </div>
                        </div>
                        {bestMate && (
                            <p className="wr-social-copy" style={{ color: sub }}>
                                {wrLang('teamSummary', {
                                    name: bestMate.name || bestMate.ecid,
                                    count: bestMate.count,
                                })}
                            </p>
                        )}
                        {teamLogs.length > 0 ? (
                            <div className="wr-team-list">
                                {teamLogs.slice(0, 5).map((log, index) => {
                                    const members = (log.members ?? []).filter(
                                        member => member !== ecid
                                    );
                                    return (
                                        <div
                                            className="wr-team-row"
                                            key={`${log.date || index}-${index}`}
                                        >
                                            <div>
                                                <b style={{ color: txt }}>
                                                    {log.title || members[0] || wrLang('teamLog')}
                                                </b>
                                                <span style={{ color: sub }}>
                                                    {members.length > 0
                                                        ? members.join(' / ')
                                                        : wrLang('noMemberInfo')}
                                                </span>
                                            </div>
                                            <em>
                                                {log.date
                                                    ? formatChinaShortDateTime(log.date)
                                                    : `#${index + 1}`}
                                            </em>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={wrLang('noTeamLogs')}
                            />
                        )}
                    </div>,
                    wrLang('teamingLoadFailed')
                ),
            },
            {
                key: 'rank',
                node: renderWithState(
                    rankPageStatus,
                    wrLang('rankLoading'),
                    <div className="wr-card" style={{ background: card }}>
                        <h2 className="wr-card-title" style={{ color: txt }}>
                            <BarChartOutlined /> {wrLang('rankTitle')}
                        </h2>
                        <p className="wr-rank-copy" style={{ color: sub }}>
                            {wrLang('rankCopy')}
                        </p>
                        <p className="wr-eval" style={{ color: sub }}>
                            {reviews.rank}
                        </p>
                        {rankSlides.weeklyTrend.length >= 2 ? (
                            <div className="wr-rank-trend-grid">
                                {(['versus', 'casual'] as const).map(mode => {
                                    const accent = mode === 'versus' ? '#722ed1' : '#1677ff';
                                    const scoreKey =
                                        mode === 'versus' ? 'versusScore' : 'casualScore';
                                    const scores = rankSlides.weeklyTrend
                                        .map(point => point[scoreKey])
                                        .filter(
                                            (score): score is number =>
                                                score !== null && Number.isFinite(score)
                                        );
                                    const min = Math.min(...scores);
                                    const max = Math.max(...scores);
                                    const comparison = rankSummary?.comparison?.[mode] ?? null;
                                    return (
                                        <section
                                            className="wr-rank-trend-card"
                                            key={`trend-${mode}`}
                                            style={{ borderColor: `${accent}30` }}
                                        >
                                            <div className="wr-rank-trend-head">
                                                <span style={{ color: accent }}>
                                                    {mode === 'versus'
                                                        ? wrLang('versusMode')
                                                        : wrLang('casualMode')}
                                                </span>
                                                {comparison !== null && (
                                                    <b
                                                        className={
                                                            comparison > 0
                                                                ? 'is-up'
                                                                : comparison < 0
                                                                  ? 'is-down'
                                                                  : ''
                                                        }
                                                    >
                                                        {wrLang('rankComparedWithPreviousWeek', {
                                                            week:
                                                                rankSummary?.comparison
                                                                    ?.previousWeek ?? '-',
                                                            amount: `${formatSignedAmount(comparison) || '0'}${wrLang('scoreSuffix')}`,
                                                        })}
                                                    </b>
                                                )}
                                            </div>
                                            <div
                                                className="wr-rank-trend-bars"
                                                aria-label={wrLang('rankTrendLabel', {
                                                    mode:
                                                        mode === 'versus'
                                                            ? wrLang('versusMode')
                                                            : wrLang('casualMode'),
                                                })}
                                            >
                                                {rankSlides.weeklyTrend.map(point => {
                                                    const score = point[scoreKey];
                                                    const height =
                                                        score === null || !Number.isFinite(score)
                                                            ? 8
                                                            : max === min
                                                              ? 58
                                                              : 18 +
                                                                ((score - min) / (max - min)) * 72;
                                                    return (
                                                        <div
                                                            className="wr-rank-trend-point"
                                                            key={`${mode}-${point.reportWeek}`}
                                                        >
                                                            <span
                                                                className="wr-rank-trend-value"
                                                                style={{ color: txt }}
                                                            >
                                                                {formatScore(score)}
                                                            </span>
                                                            <div className="wr-rank-trend-track">
                                                                <i
                                                                    className={
                                                                        point.isCurrent
                                                                            ? 'is-current'
                                                                            : ''
                                                                    }
                                                                    style={{
                                                                        transform: `scaleY(${height / 100})`,
                                                                        background: accent,
                                                                    }}
                                                                />
                                                            </div>
                                                            <em style={{ color: sub }}>
                                                                {wrLang('rankTrendWeek', {
                                                                    week: point.reportWeek,
                                                                })}
                                                            </em>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </section>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="wr-rank-snapshot-note" style={{ color: sub }}>
                                {wrLang('rankSnapshotPending')}
                            </div>
                        )}
                        <div className="wr-rank-current-grid">
                            {(['versus', 'casual'] as const).map(mode => {
                                const progress = rankSummary?.current[mode] ?? null;
                                const accent = mode === 'versus' ? '#722ed1' : '#1677ff';
                                const level = progress?.currentLevel;
                                const rankProgress =
                                    progress?.progress ?? getRankProgressFallback(mode, level);
                                return (
                                    <div
                                        key={mode}
                                        className="wr-rank-cur-card"
                                        style={{
                                            borderColor: `${accent}30`,
                                            background: `${accent}0d`,
                                        }}
                                    >
                                        <div className="wr-rank-cur-head" style={{ color: accent }}>
                                            {mode === 'versus'
                                                ? wrLang('versusRankTitle')
                                                : wrLang('casualRankTitle')}
                                        </div>
                                        <div className="wr-rank-cur-level" style={{ color: txt }}>
                                            {formatRankLevel(mode, level)}
                                        </div>
                                        <div className="wr-rank-metrics">
                                            <span>
                                                <b>{formatScore(progress?.currentScore)}</b>
                                                <em>{wrLang('currentScore')}</em>
                                            </span>
                                            <span>
                                                <b>{formatScore(rankProgress?.toNextStar)}</b>
                                                <em>{wrLang('toNextStar')}</em>
                                            </span>
                                            <span>
                                                <b>
                                                    {formatScore(
                                                        rankProgress?.toNextSubLevel
                                                    )}
                                                </b>
                                                <em>{wrLang('toNextSubLevel')}</em>
                                            </span>
                                            <span>
                                                <b>
                                                    {formatScore(rankProgress?.toNextLevel)}
                                                </b>
                                                <em>{wrLang('toNextLevel')}</em>
                                            </span>
                                        </div>
                                        {rankSlides.periodScoresByMode[mode].length > 0 && (
                                            <div className="wr-rank-period-scores">
                                                <div
                                                    className="wr-rank-period-scores-title"
                                                    style={{ color: sub }}
                                                >
                                                    {wrLang('periodScoresTitle')}
                                                </div>
                                                {rankSlides.periodScoresByMode[mode].map(
                                                    (ps: any) => (
                                                        <div
                                                            key={ps.period}
                                                            className="wr-rank-period-row"
                                                        >
                                                            <span
                                                                className="wr-rank-period-name"
                                                                style={{ color: sub }}
                                                            >
                                                                {wrLang(
                                                                    'period' +
                                                                        ps.period.charAt(0) +
                                                                        ps.period
                                                                            .slice(1)
                                                                            .toLowerCase()
                                                                ) || ps.period}
                                                            </span>
                                                            <span
                                                                className="wr-rank-period-value"
                                                                style={{ color: txt }}
                                                            >
                                                                {formatScore(ps.score)}
                                                            </span>
                                                            {ps.rankLevel && (
                                                                <span
                                                                    className="wr-rank-period-level"
                                                                    style={{ color: sub }}
                                                                >
                                                                    {formatRankLevel(
                                                                        mode,
                                                                        ps.rankLevel
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        {rankSlides.historicalSeasons.length > 0 && (
                            <div className="wr-rank-history">
                                <div className="wr-rank-history-title" style={{ color: txt }}>
                                    {wrLang('rankHistoryTitle', {
                                        count: rankSlides.historicalSeasons.length,
                                    })}
                                </div>
                                {rankSlides.historicalSeasons.map(season => (
                                    <div className="wr-rank-history-row" key={season.season}>
                                        <div className="wr-rank-history-head">
                                            <b style={{ color: txt }}>
                                                {season.season.replace(/^SEASON_/, '')}
                                            </b>
                                            {season.dataCompleteness !== 'full' && (
                                                <span style={{ color: sub }}>
                                                    {wrLang('incompleteData')}
                                                </span>
                                            )}
                                        </div>
                                        {(['versus', 'casual'] as const).map(mode => {
                                            const modeData = season[mode];
                                            return (
                                                <div
                                                    className="wr-rank-history-modes"
                                                    key={`${season.season}-${mode}`}
                                                >
                                                    <span style={{ color: sub }}>
                                                        {mode === 'versus'
                                                            ? wrLang('versusMode')
                                                            : wrLang('casualMode')}
                                                    </span>
                                                    <b style={{ color: txt }}>
                                                        {modeData
                                                            ? formatRankLevel(
                                                                  mode,
                                                                  modeData.rankLevel
                                                              )
                                                            : wrLang('noRankLevel')}
                                                    </b>
                                                    <em style={{ color: sub }}>
                                                        {formatScore(modeData?.score)}
                                                    </em>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        )}
                        {rankSlides.periodLabel && (
                            <div className="wr-rank-period-hint" style={{ color: sub }}>
                                {rankSlides.periodLabel}
                            </div>
                        )}
                    </div>,
                    wrLang('rankLoadFailed')
                ),
            },
            {
                key: 'final',
                node: renderWithState(
                    summaryStatus,
                    wrLang('summaryLoading'),
                    <div
                        className="wr-card wr-final wr-share-final"
                        style={{
                            background: `linear-gradient(145deg, ${title.color}18, ${title.color}06)`,
                            borderColor: `${title.color}30`,
                        }}
                    >
                        <div className="wr-share-profile">
                            {headIconUrl && (
                                <img
                                    src={headIconUrl}
                                    alt=""
                                    onError={event => {
                                        event.currentTarget.style.display = 'none';
                                    }}
                                />
                            )}
                            <div>
                                <span style={{ color: sub }}>{wrLang('finalSummary')}</span>
                                <strong style={{ color: txt }}>{reportPlayerName}</strong>
                            </div>
                        </div>
                        <div className="wr-final-badge" style={{ borderColor: `${title.color}60` }}>
                            <span className="wr-final-icon" style={{ color: title.color }}>
                                {title.icon}
                            </span>
                            <div className="wr-final-name" style={{ color: title.color }}>
                                {title.title}
                            </div>
                        </div>
                        <p className="wr-final-desc">{title.desc}</p>
                        <div className="wr-share-metrics">
                            <span>
                                <b>{stats.totalGames}</b>
                                <em>{wrLang('games')}</em>
                            </span>
                            <span>
                                <b>{stats.winRate}%</b>
                                <em>{wrLang('winRate')}</em>
                            </span>
                            <span>
                                <b>{stats.totalKills}</b>
                                <em>{wrLang('scoreKill')}</em>
                            </span>
                        </div>
                        {shareImage && (
                            <img
                                className="wr-share-preview"
                                src={shareImage}
                                alt={wrLang('shareImageAlt')}
                            />
                        )}
                        <div
                            className="wr-share-actions"
                            onClick={event => event.stopPropagation()}
                        >
                            <button
                                type="button"
                                onClick={generateShareSnapshot}
                                disabled={isGeneratingShare}
                            >
                                <ShareAltOutlined />{' '}
                                {isGeneratingShare
                                    ? wrLang('generating')
                                    : shareImage
                                      ? wrLang('regenerate')
                                      : wrLang('generateSnapshot')}
                            </button>
                            <button
                                type="button"
                                onClick={downloadShareSnapshot}
                                disabled={!shareImage}
                            >
                                <DownloadOutlined /> {wrLang('saveImage')}
                            </button>
                            <button type="button" onClick={shareSnapshot} disabled={!shareImage}>
                                <ShareAltOutlined /> {wrLang('share')}
                            </button>
                        </div>
                        <div className="wr-final-home" onClick={event => event.stopPropagation()}>
                            <PageBackLink
                                className="wr-final-home-link"
                                to="/"
                                label={wrLang('home')}
                            />
                        </div>
                        <div className="wr-final-footer" style={{ color: sub }}>
                            {playerName} · {fmtShort(ws)} ~ {fmtShort(displayEnd)}
                        </div>
                    </div>,
                    error || wrLang('loadFailed')
                ),
            },
        ];
        const order = [
            'cover',
            'wallet',
            'teaming',
            'rank',
            ...(showLeaderboardSlide ? ['leaderboard'] : []),
            'overview',
            'best-day',
            'games',
            'highlights',
            'final',
        ];
        return orderedSlides
            .filter(slide => order.includes(slide.key))
            .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    }, [
        bestDay,
        bestMate,
        card,
        creditLots,
        currencyCards,
        displayEnd,
        downloadShareSnapshot,
        ecid,
        error,
        generateShareSnapshot,
        headIconUrl,
        isGeneratingShare,
        leaderboardPageStatus,
        lotRemaining,
        playerName,
        rankPageStatus,
        rankSummary,
        rankSlides,
        reportPlayerName,
        reviews,
        shareImage,
        shareSnapshot,
        showLeaderboardSlide,
        soonestLot,
        stats,
        sub,
        summaryStatus,
        teamLogs,
        teaming,
        teamingPageStatus,
        title,
        txt,
        walletPageStatus,
        walletSummary?.comparison,
        week,
        weeklyRankSummary,
        ws,
    ]);

    const activePage = useMemo(() => {
        const index = slides.findIndex(slide => slide.key === activeSlideKey);
        return index >= 0 ? index : 0;
    }, [activeSlideKey, slides]);

    useEffect(() => {
        if (slides.length === 0 || slides.some(slide => slide.key === activeSlideKey)) return;
        const fallbackIndex = Math.min(previousActivePageRef.current, slides.length - 1);
        setActiveSlideKey(slides[fallbackIndex]?.key ?? 'cover');
    }, [activeSlideKey, slides]);

    useEffect(() => {
        previousActivePageRef.current = activePage;
    }, [activePage]);

    const canAccessPage = useCallback(
        (targetIndex: number) => {
            const key = slides[targetIndex]?.key;
            if (!key || key === 'cover') return true;
            if (key === 'leaderboard') return isSettledStatus(leaderboardPageStatus);
            if (key === 'wallet') return isSettledStatus(walletPageStatus);
            if (key === 'teaming') return isSettledStatus(teamingPageStatus);
            if (key === 'rank') return isSettledStatus(rankPageStatus);
            return isSettledStatus(summaryStatus);
        },
        [
            leaderboardPageStatus,
            rankPageStatus,
            slides,
            summaryStatus,
            teamingPageStatus,
            walletPageStatus,
        ]
    );

    const advanceSlide = () => {
        if (isMusicOn && audioRef.current?.paused) void playMusic();
        const nextPage = Math.min(activePage + 1, slides.length - 1);
        if (canAccessPage(nextPage)) setActiveSlideKey(slides[nextPage]?.key ?? activeSlideKey);
    };

    const pageClassName = `wr-page wr-flip-page ${isDark ? 'is-dark' : 'is-light'}`;

    if (loadingAcc)
        return (
            <div className={pageClassName}>
                <div className="wr-loading">
                    <Spin size="large" />
                </div>
            </div>
        );
    if (accounts.length === 0)
        return (
            <div className={pageClassName}>
                <div className="wr-loading">
                    <Empty
                        description={
                            <span>
                                {wrLang('noBoundAccount')}
                                <a href="/account">{wrLang('goBind')}</a>
                            </span>
                        }
                    />
                </div>
            </div>
        );

    return (
        <div className={pageClassName} onClick={advanceSlide}>
            <audio ref={audioRef} src={WEEKLY_REPORT_MUSIC_SRC} loop preload="auto" />
            <button
                className="wr-controls-peek"
                type="button"
                aria-label={wrLang('expandControls')}
                onClick={event => {
                    event.stopPropagation();
                    revealControls();
                }}
                onMouseEnter={() => revealControls()}
                onTouchStart={event => {
                    event.stopPropagation();
                    revealControls();
                }}
            />
            <div
                className={`wr-controls wr-floating-controls ${controlsOpen ? 'is-open' : ''}`}
                onClick={event => {
                    event.stopPropagation();
                    revealControls(true);
                }}
                onMouseEnter={() => revealControls(true)}
                onMouseLeave={scheduleHideControls}
                onTouchStart={event => {
                    event.stopPropagation();
                    revealControls(true);
                }}
            >
                {!routeEcid && (
                    <Select
                        className="wr-ctrl-sel"
                        value={ecid}
                        onChange={value => setEcid(value)}
                        options={accounts.map(account => ({
                            label: account.name || account.ecid,
                            value: account.ecid,
                        }))}
                    />
                )}
                <Select
                    className="wr-ctrl-sel"
                    value={week}
                    onChange={value => setWeek(value)}
                    options={getWeekOptions(maxReportWeek)}
                />
                <button
                    className="wr-music-toggle"
                    type="button"
                    onClick={toggleMusic}
                    aria-label={isMusicOn ? wrLang('musicOff') : wrLang('musicOn')}
                >
                    {isMusicOn ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                </button>
            </div>

            <div className="wr-slide-stage">
                <div className="wr-slide-card" key={slides[activePage]?.key}>
                    {slides[activePage]?.node}
                </div>
            </div>
            <div className="wr-page-progress" onClick={event => event.stopPropagation()}>
                <button
                    type="button"
                    disabled={activePage === 0}
                    onClick={() =>
                        setActiveSlideKey(slides[Math.max(activePage - 1, 0)]?.key ?? 'cover')
                    }
                >
                    {wrLang('prevPage')}
                </button>
                <span>
                    {activePage + 1} / {slides.length}
                </span>
                <button
                    type="button"
                    disabled={activePage >= slides.length - 1 || !canAccessPage(activePage + 1)}
                    onClick={() => {
                        const nextPage = Math.min(activePage + 1, slides.length - 1);
                        if (canAccessPage(nextPage))
                            setActiveSlideKey(slides[nextPage]?.key ?? activeSlideKey);
                    }}
                >
                    {wrLang('nextPage')}
                </button>
            </div>
            <div className="wr-page-dots" onClick={event => event.stopPropagation()}>
                {slides.map((slide, index) => {
                    const accessible = canAccessPage(index);
                    return (
                        <button
                            key={slide.key}
                            type="button"
                            className={`${index === activePage ? 'is-active' : ''} ${accessible ? '' : 'is-locked'}`}
                            disabled={!accessible}
                            onClick={() => accessible && setActiveSlideKey(slide.key)}
                            aria-label={wrLang('pageLabel', { page: index + 1 })}
                        />
                    );
                })}
            </div>
        </div>
    );
};

export default WeeklyReport;
