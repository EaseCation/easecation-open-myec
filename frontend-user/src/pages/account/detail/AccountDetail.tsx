import React, { useEffect, useState, useCallback } from 'react';
import { App, Button, Grid, Tabs, theme } from 'antd';
import {
    TrophyOutlined,
    HistoryOutlined,
    ShoppingOutlined,
    ExperimentOutlined,
    CrownOutlined,
    LineChartOutlined,
    PlayCircleOutlined,
    ThunderboltOutlined,
    VideoCameraOutlined,
    TeamOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router';
import { fetchData, submitData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { BindPlayerDetailBasic, UserGiftVipandUnexpired } from '@ecuc/shared/types/player.types';
import type { ReplayRecordListDataDto } from '@easecation/ecapi-sdk';
import type { TacticalAnalysisAccess } from '@ecuc/shared/types/tactical-analysis.types';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import { PageShell } from '@common/components/PageLayout';
import ErrorDisplay from '../../../components/ErrorDisplay';
import { playerRecordLang } from '../../../utils/playerRecordLang';
import {
    createRecentReplayTimeRange,
    getTacticalAnalysisAccess,
    listReplayRecords,
} from '../../../services/replay.service';

import PlayerHero from './components/PlayerHero';
import AssetOverview from './components/AssetOverview';
import GiftVipModal from './components/GiftVipModal';
import GameStatsSection from './components/GameStatsSection';
import LeaderboardPlacementsCard from './components/LeaderboardPlacementsCard';
import RankProgressPanel from './components/RankProgressPanel';
import RecentPlayedTable from './components/RecentPlayedTable';
import TacticalAnalysisTable from './components/TacticalAnalysisTable';
import PerformanceOverview from './components/PerformanceOverview';
import LotteryRecordTable from './components/LotteryRecordTable';
import BuhcMatchTable from './components/BuhcMatchTable';
import FarmVisitorPage from './components/FarmVisitorPage';
import FriendsPanel from './components/FriendsPanel';

import type {
    ApiResponse,
    GameStats,
    BuhcMatch,
    LotteryRecord,
    LastPlayedRecord,
    FarmSummary,
    PerformancePayload,
    LastPlayedPayload,
    FriendListPayload,
    PlayerPresence,
    LeaderboardPlacementsPayload,
} from '../../../types/gameData';
import { ResponsiveModal } from '@common/components/Overlay';

const { useBreakpoint } = Grid;
const VIP_DETAIL_URL = 'https://wiki.easecation.net/%E4%BC%9A%E5%91%98%E4%B8%AD%E5%BF%83';
const TACTICAL_PROMO_STORAGE_KEY = 'ecuc:tactical-analysis-promo:v1';
const LOTTERY_PAGE_SIZE = 10;
const RECENT_MATCHES_PAGE_SIZE = 10;
const TACTICAL_REPLAYS_PAGE_SIZE = 5;

type QueryValue = string | number | boolean | null | undefined;
type PagedResult<T> = {
    data: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
};

const cleanQuery = (data: Record<string, QueryValue>) =>
    Object.fromEntries(
        Object.entries(data).filter(
            ([, value]) => value !== null && value !== undefined && value !== ''
        )
    );

const unwrapApiData = <T,>(response: ApiResponse<T>): T | null =>
    response.EPF_code === 200 ? (response.data ?? null) : null;

const getGameData = async <T,>(
    url: string,
    data: Record<string, QueryValue> = {}
): Promise<T | null> => {
    const response = await fetchData<ApiResponse<T>>({
        url,
        method: 'GET',
        data: cleanQuery(data),
        silentError: true,
    });
    return unwrapApiData(response);
};

const fetchBuhcMatchesPage = async (
    ecid: string,
    page = 1
): Promise<{ data: BuhcMatch[]; total: number }> => {
    const response = await fetchData<ApiResponse<BuhcMatch[]>>({
        url: '/ec/gamedata/buhc-matches',
        method: 'GET',
        data: { ecid, days: 180, page, pageSize: 5 },
        silentError: true,
    });
    return response.EPF_code === 200
        ? { data: response.data ?? [], total: response.pagination?.total ?? 0 }
        : { data: [], total: 0 };
};

const readPagedResponse = <T,>(
    response: ApiResponse<T[]>,
    fallbackPage: number,
    fallbackPageSize: number
): PagedResult<T> => {
    const data = response.EPF_code === 200 ? (response.data ?? []) : [];
    const pagination = response.pagination;
    const pageSize = pagination?.pageSize ?? fallbackPageSize;
    const total = pagination?.total ?? data.length;
    return {
        data,
        total,
        page: pagination?.page ?? pagination?.current ?? fallbackPage,
        pageSize,
        totalPages: pagination?.totalPages ?? Math.ceil(total / pageSize),
    };
};

const fetchLotteryRecordsPage = async (
    ecid: string,
    page = 1,
    pageSize = LOTTERY_PAGE_SIZE
): Promise<PagedResult<LotteryRecord>> => {
    const response = await fetchData<ApiResponse<LotteryRecord[]>>({
        url: '/ec/gamedata/lottery',
        method: 'GET',
        data: { ecid, days: 30, page, pageSize },
        silentError: true,
    });
    return readPagedResponse(response, page, pageSize);
};

const fetchWalletLotsRaw = async (ecid: string) => {
    const response = await getGameData<any>('/ec/gamedata/wallet-lots', { ecid });
    return response;
};

const fetchRecentMatchesForGame = async (
    ecid: string,
    game: string,
    opts: {
        page?: number;
        pageSize?: number;
        days?: number;
        startTime?: string;
        endTime?: string;
    } = {}
): Promise<PagedResult<any>> => {
    const page = opts.page ?? 1;
    const pageSize = opts.pageSize ?? RECENT_MATCHES_PAGE_SIZE;
    const response = await fetchData<ApiResponse<any[]>>({
        url: '/ec/gamedata/recent-matches',
        method: 'GET',
        data: cleanQuery({
            ecid,
            game,
            page,
            pageSize,
            days: opts.days,
            startTime: opts.startTime,
            endTime: opts.endTime,
        }),
        silentError: true,
    });
    return readPagedResponse(response, page, pageSize);
};

const fetchSwGamelogMatches = async (ecid: string, days = 180, count = 20): Promise<any[]> =>
    (await getGameData<any[]>('/ec/sw-rating/sw-gamelog', { ecid, days, count })) ?? [];

const AccountDetail: React.FC = () => {
    const { ecid } = useParams();
    const navigate = useNavigate();
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const { style: animationStyle } = useEnterAnimation('accountDetail');

    const accent = isBO ? palette.accent : token.colorPrimary;
    const [giftModalOpen, setGiftModalOpen] = useState(false);
    const [giftVipStatus, setGiftVipStatus] = useState<UserGiftVipandUnexpired | undefined>();
    const [giftVipStatusLoading, setGiftVipStatusLoading] = useState(false);
    const { modal } = App.useApp();
    const { message: messageApi } = App.useApp();
    const [activeTab, setActiveTab] = useState('overview');
    const [tacticalPromoOpen, setTacticalPromoOpen] = useState(false);

    const [player, setPlayer] = useState<BindPlayerDetailBasic | null>(null);
    const [playerLoading, setPlayerLoading] = useState(true);
    const [playerError, setPlayerError] = useState(false);
    const [playerPresence, setPlayerPresence] = useState<PlayerPresence | null>(null);
    const [playerPresenceLoading, setPlayerPresenceLoading] = useState(true);
    const [stats, setStats] = useState<GameStats | null>(null);
    const [statsLoading, setStatsLoading] = useState(true);
    const [leaderboardPlacements, setLeaderboardPlacements] =
        useState<LeaderboardPlacementsPayload | null>(null);
    const [leaderboardPlacementsLoading, setLeaderboardPlacementsLoading] = useState(true);
    const [leaderboardPlacementsError, setLeaderboardPlacementsError] = useState(false);
    const [buhcMatches, setBuhcMatches] = useState<BuhcMatch[]>([]);
    const [buhcTotal, setBuhcTotal] = useState(0);
    const [buhcPage, setBuhcPage] = useState(1);
    const [buhcLoading, setBuhcLoading] = useState(true);
    const [lotteryRecords, setLotteryRecords] = useState<LotteryRecord[]>([]);
    const [lotteryLoading, setLotteryLoading] = useState(true);
    const [lotteryTotal, setLotteryTotal] = useState(0);
    const [lotteryPage, setLotteryPage] = useState(1);
    const [lastPlayed, setLastPlayed] = useState<LastPlayedRecord[]>([]);
    const [performance, setPerformance] = useState<PerformancePayload | null>(null);
    const [lastPlayedLoading, setLastPlayedLoading] = useState(true);
    const [walletLotsRaw, setWalletLotsRaw] = useState<any>(null);
    const [walletLoading, setWalletLoading] = useState(true);
    const [rankCasual, setRankCasual] = useState<any>(null);
    const [rankVersus, setRankVersus] = useState<any>(null);
    const [rankLoading, setRankLoading] = useState(true);
    const [farmData, setFarmData] = useState<FarmSummary | null>(null);
    const [farmLoading, setFarmLoading] = useState(true);
    const [filteredGame, setFilteredGame] = useState<string | null>(null);
    const [bedwarsGameLogMatches, setBedwarsGameLogMatches] = useState<any[]>([]);
    const [recentMatchesLoading, setRecentMatchesLoading] = useState(true);
    const [recentMatchesTotal, setRecentMatchesTotal] = useState(0);
    const [recentMatchesPage, setRecentMatchesPage] = useState(1);
    const [swGameLogMatches, setSwGameLogMatches] = useState<any[]>([]);
    const [merchLang, setMerchLang] = useState<Record<string, any>>({});
    const [tacticalAccess, setTacticalAccess] = useState<TacticalAnalysisAccess | null>(null);
    const [tacticalAccessLoading, setTacticalAccessLoading] = useState(true);
    const [tacticalRecords, setTacticalRecords] = useState<ReplayRecordListDataDto | null>(null);
    const [tacticalRecordsLoading, setTacticalRecordsLoading] = useState(false);
    const [friends, setFriends] = useState<FriendListPayload | null>(null);
    const [friendsLoaded, setFriendsLoaded] = useState(false);
    const [friendsLoading, setFriendsLoading] = useState(false);
    const [friendsRefreshing, setFriendsRefreshing] = useState(false);
    const [friendsError, setFriendsError] = useState(false);

    const fetchPlayerData = useCallback(() => {
        setPlayerLoading(true);
        setPlayerError(false);
        fetchData({
            url: '/ec/detail',
            method: 'GET',
            data: { ecid },
            setData: setPlayer,
            silentError: true,
        })
            .catch(() => setPlayerError(true))
            .finally(() => setPlayerLoading(false));
    }, [ecid]);

    const loadPlayerPresence = useCallback(async () => {
        if (!ecid) {
            setPlayerPresence(null);
            setPlayerPresenceLoading(false);
            return;
        }
        setPlayerPresenceLoading(true);
        try {
            setPlayerPresence(await getGameData<PlayerPresence>('/ec/gamedata/presence', { ecid }));
        } catch {
            setPlayerPresence(null);
        } finally {
            setPlayerPresenceLoading(false);
        }
    }, [ecid]);

    const loadGiftVipStatus = useCallback(async () => {
        if (!ecid) return;
        setGiftVipStatusLoading(true);
        try {
            await fetchData({
                url: '/ec/gift',
                method: 'GET',
                data: { ecid },
                setData: response => {
                    const status = response?.data ?? response;
                    setGiftVipStatus(status as UserGiftVipandUnexpired);
                },
            });
        } catch (e: any) {
            messageApi.error(e?.message || playerRecordLang('account.operationFailed'));
        } finally {
            setGiftVipStatusLoading(false);
        }
    }, [ecid, messageApi]);

    const loadBuhcMatches = useCallback(
        (page = 1) => {
            if (!ecid) return;
            setBuhcLoading(true);
            fetchBuhcMatchesPage(ecid, page)
                .then(({ data, total }) => {
                    setBuhcMatches(data);
                    setBuhcTotal(total);
                })
                .finally(() => setBuhcLoading(false));
        },
        [ecid]
    );

    const loadLotteryRecords = useCallback(
        (page = 1) => {
            if (!ecid) return;
            setLotteryLoading(true);
            fetchLotteryRecordsPage(ecid, page, LOTTERY_PAGE_SIZE)
                .then(({ data, total, page: resolvedPage }) => {
                    setLotteryRecords(data);
                    setLotteryTotal(total);
                    setLotteryPage(resolvedPage);
                })
                .finally(() => setLotteryLoading(false));
        },
        [ecid]
    );

    const loadRecentMatches = useCallback(
        (page = 1) => {
            if (!ecid) return;
            setRecentMatchesLoading(true);
            fetchRecentMatchesForGame(ecid, 'bedwars', {
                page,
                pageSize: RECENT_MATCHES_PAGE_SIZE,
                days: 180,
            })
                .then(({ data, total, page: resolvedPage }) => {
                    setBedwarsGameLogMatches(data);
                    setRecentMatchesTotal(total);
                    setRecentMatchesPage(resolvedPage);
                })
                .catch(() => {
                    setBedwarsGameLogMatches([]);
                    setRecentMatchesTotal(0);
                })
                .finally(() => setRecentMatchesLoading(false));
        },
        [ecid]
    );

    const loadTacticalRecords = useCallback(
        async (page = 1, accessOverride?: TacticalAnalysisAccess | null) => {
            const access = accessOverride ?? tacticalAccess;
            if (!ecid || !access?.canUse) {
                setTacticalRecords(null);
                return;
            }
            setTacticalRecordsLoading(true);
            try {
                const records = await listReplayRecords(
                    ecid,
                    {
                        ...createRecentReplayTimeRange(access.replayDays ?? 180),
                        current: page,
                        pageSize: TACTICAL_REPLAYS_PAGE_SIZE,
                        gamePrefix: 'bedwars',
                    },
                    true
                );
                setTacticalRecords(records);
            } catch {
                if (page === 1) setTacticalRecords(null);
            } finally {
                setTacticalRecordsLoading(false);
            }
        },
        [ecid, tacticalAccess]
    );

    const preloadTacticalAnalysis = useCallback(async () => {
        if (!ecid) return;
        setTacticalAccess(null);
        setTacticalRecords(null);
        setTacticalRecordsLoading(false);
        setTacticalAccessLoading(true);
        try {
            const access = await getTacticalAnalysisAccess(ecid, true);
            setTacticalAccess(access);
            if (access.canUse) {
                setTacticalRecordsLoading(true);
                try {
                    const records = await listReplayRecords(
                        ecid,
                        {
                            ...createRecentReplayTimeRange(access.replayDays ?? 180),
                            current: 1,
                            pageSize: TACTICAL_REPLAYS_PAGE_SIZE,
                            gamePrefix: 'bedwars',
                        },
                        true
                    );
                    setTacticalRecords(records);
                } finally {
                    setTacticalRecordsLoading(false);
                }
            }
        } catch {
            setTacticalAccess(null);
            setTacticalRecords(null);
        } finally {
            setTacticalAccessLoading(false);
        }
    }, [ecid]);

    const loadLeaderboardPlacements = useCallback(async () => {
        if (!ecid) return;
        setLeaderboardPlacementsLoading(true);
        setLeaderboardPlacementsError(false);
        try {
            const data = await getGameData<LeaderboardPlacementsPayload>(
                '/ec/gamedata/leaderboard-placements',
                { ecid }
            );
            if (!data) throw new Error('Leaderboard placements response is missing data');
            setLeaderboardPlacements(data);
        } catch {
            setLeaderboardPlacements(null);
            setLeaderboardPlacementsError(true);
        } finally {
            setLeaderboardPlacementsLoading(false);
        }
    }, [ecid]);

    const getLatestLeaderboardPlacements = useCallback(async () => {
        if (!ecid) return null;
        const data = await getGameData<LeaderboardPlacementsPayload>(
            '/ec/gamedata/leaderboard-placements',
            { ecid }
        );
        if (!data) throw new Error('Leaderboard placements response is missing data');
        setLeaderboardPlacements(data);
        return data;
    }, [ecid]);

    const loadOverviewData = useCallback(() => {
        if (!ecid) return;
        setStats(null);
        setStatsLoading(true);
        getGameData<GameStats>('/ec/gamedata/stats', { ecid })
            .then(d => setStats(d))
            .finally(() => setStatsLoading(false));

        setRankLoading(true);
        Promise.all([
            getGameData<any>('/ec/gamedata/rank-progress', { ecid, game: 'casual' }).catch(
                () => null
            ),
            getGameData<any>('/ec/gamedata/rank-progress', { ecid, game: 'versus' }).catch(
                () => null
            ),
        ])
            .then(([c, v]) => {
                setRankCasual(c);
                setRankVersus(v);
            })
            .finally(() => setRankLoading(false));

        void loadLeaderboardPlacements();
    }, [ecid, loadLeaderboardPlacements]);

    const loadFriends = useCallback(async () => {
        if (!ecid || friendsLoading || friendsRefreshing) return;

        const isInitialLoad = !friendsLoaded;
        if (isInitialLoad) {
            setFriendsLoading(true);
        } else {
            setFriendsRefreshing(true);
        }
        setFriendsError(false);

        try {
            const response = await fetchData<ApiResponse<FriendListPayload>>({
                url: '/ec/gamedata/friends',
                method: 'GET',
                data: { ecid },
                silentError: true,
            });
            const data = unwrapApiData(response);
            if (!data) throw new Error('Friend list response is missing data');
            setFriends(data);
            setFriendsLoaded(true);
        } catch {
            setFriendsError(true);
        } finally {
            setFriendsLoading(false);
            setFriendsRefreshing(false);
        }
    }, [ecid, friendsLoaded, friendsLoading, friendsRefreshing]);

    const preloadSecondaryData = useCallback(() => {
        if (!ecid) return;
        setLotteryPage(1);
        loadLotteryRecords(1);

        setLastPlayedLoading(true);
        getGameData<LastPlayedPayload | LastPlayedRecord[]>('/ec/gamedata/last-played', {
            ecid,
            count: 30,
        })
            .then(d => {
                if (Array.isArray(d)) {
                    setLastPlayed(d);
                    setPerformance(null);
                    return;
                }
                setLastPlayed(d?.records ?? []);
                setPerformance(d?.performance ?? null);
            })
            .finally(() => setLastPlayedLoading(false));

        setFarmLoading(true);
        getGameData<FarmSummary>('/ec/gamedata/farm', { ecid })
            .then(d => setFarmData(d))
            .finally(() => setFarmLoading(false));

        fetchData<ApiResponse<Record<string, any>>>({
            url: '/ec/gamedata/merchandise-lang',
            method: 'GET',
            silentError: true,
        })
            .then(response => {
                const d = response.EPF_code === 200 ? response.data : null;
                const map: Record<string, string> = {};
                if (d && !Array.isArray(d) && !('groups' in d)) {
                    for (const [id, name] of Object.entries(d)) {
                        if (typeof name === 'string') map[id] = name;
                    }
                } else {
                    const groups = Array.isArray(d) ? d : (d?.groups ?? []);
                    for (const group of groups) {
                        const items = group?.items ?? [];
                        for (const item of items) {
                            const id = item?.id || item?.key;
                            const name = item?.workshop?.name;
                            if (id && name) {
                                map[String(id)] = String(name);
                                if (item?.key && item.key !== id)
                                    map[String(item.key)] = String(name);
                            }
                        }
                    }
                }
                setMerchLang(map);
            })
            .catch(() => {});

        setWalletLoading(true);
        fetchWalletLotsRaw(ecid)
            .then(raw => setWalletLotsRaw(raw))
            .finally(() => setWalletLoading(false));

        // Match summaries now include only backend-sanitized display stats.
        setRecentMatchesPage(1);
        loadRecentMatches(1);

        fetchSwGamelogMatches(ecid, 180, 20)
            .then(swMatches => setSwGameLogMatches(swMatches ?? []))
            .catch(() => {});

        setBuhcPage(1);
        loadBuhcMatches(1);

        void preloadTacticalAnalysis();
    }, [ecid, loadBuhcMatches, loadLotteryRecords, loadRecentMatches, preloadTacticalAnalysis]);

    useEffect(() => {
        fetchPlayerData();
        void loadPlayerPresence();
        loadOverviewData();
        preloadSecondaryData();
    }, [fetchPlayerData, loadPlayerPresence, loadOverviewData, preloadSecondaryData]);

    useEffect(() => {
        setFriends(null);
        setFriendsLoaded(false);
        setFriendsLoading(false);
        setFriendsRefreshing(false);
        setFriendsError(false);
    }, [ecid]);

    useEffect(() => {
        if (!player || playerLoading || typeof window === 'undefined') return;
        if (window.localStorage.getItem(TACTICAL_PROMO_STORAGE_KEY) === 'dismissed') return;
        setTacticalPromoOpen(true);
    }, [player, playerLoading]);

    const closeTacticalPromo = useCallback(() => {
        setTacticalPromoOpen(false);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(TACTICAL_PROMO_STORAGE_KEY, 'dismissed');
        }
    }, []);

    const openVipDetail = useCallback(() => {
        window.open(VIP_DETAIL_URL, '_blank', 'noopener,noreferrer');
    }, []);

    const viewTacticalAnalysis = useCallback(() => {
        closeTacticalPromo();
        setActiveTab('recent');
    }, [closeTacticalPromo]);

    const handleAction = useCallback(
        async (key: string) => {
            if (key === 'manage') {
                navigate(`/account/${ecid}/manage`);
            } else if (key === 'clearCache') {
                try {
                    if (
                        await modal.confirm({
                            title: playerRecordLang('account.confirmClearCacheTitle'),
                            content: playerRecordLang('account.confirmClearCacheContent'),
                            okText: playerRecordLang('common.confirm'),
                            cancelText: playerRecordLang('common.cancel'),
                        })
                    ) {
                        await submitData({
                            data: { ecid },
                            url: '/ec/del-respack-cache',
                            successMessage: 'success',
                            method: 'POST',
                            setIsFormDisabled: () => {},
                            setIsModalOpen: () => {},
                        });
                        messageApi.success(playerRecordLang('account.clearCacheSuccess'));
                    }
                } catch (e: any) {
                    messageApi.error(e?.message || playerRecordLang('account.operationFailed'));
                }
            } else if (key === 'giftVip') {
                await loadGiftVipStatus();
                setGiftModalOpen(true);
            }
        },
        [ecid, navigate, modal, messageApi, loadGiftVipStatus]
    );

    const handleBuhcPageChange = useCallback(
        (page: number) => {
            setBuhcPage(page);
            loadBuhcMatches(page);
        },
        [loadBuhcMatches]
    );

    const handleLotteryPageChange = useCallback(
        (page: number) => {
            setLotteryPage(page);
            loadLotteryRecords(page);
        },
        [loadLotteryRecords]
    );

    const handleRecentMatchesPageChange = useCallback(
        (page: number) => {
            setRecentMatchesPage(page);
            loadRecentMatches(page);
        },
        [loadRecentMatches]
    );

    const handleTabChange = useCallback(
        (key: string) => {
            setActiveTab(key);
            if (key === 'friends' && !friendsLoaded) void loadFriends();
        },
        [friendsLoaded, loadFriends]
    );

    const tabs = [
        { key: 'overview', label: playerRecordLang('account.gameStats'), icon: <TrophyOutlined /> },
        {
            key: 'recent',
            label: playerRecordLang('account.recentMatches'),
            icon: <HistoryOutlined />,
        },
        { key: 'buhc', label: 'BUHC', icon: <TrophyOutlined /> },
        {
            key: 'lottery',
            label: playerRecordLang('account.lotteryRecords'),
            icon: <ShoppingOutlined />,
        },
        { key: 'farm', label: playerRecordLang('account.farm'), icon: <ExperimentOutlined /> },
        { key: 'friends', label: playerRecordLang('account.friends'), icon: <TeamOutlined /> },
    ];

    const borderColor = isBO ? palette.border : isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0';
    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';

    return (
        <>
            <PageShell
                variant="wide"
                className="profile-shell"
                style={{
                    minWidth: 0,
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                    // 入场动画作用于内容区而非整页背景，避免背景色随页面淡入产生闪变
                    ...animationStyle(0),
                }}
            >
                {/* Player Hero */}
                <div
                    style={{
                        marginTop: 'var(--ec-space-3)',
                        marginBottom: 'var(--ec-space-5)',
                    }}
                >
                    {playerError ? (
                        <ErrorDisplay onRetry={fetchPlayerData} />
                    ) : (
                        <PlayerHero
                            player={player}
                            loading={playerLoading}
                            onAction={handleAction}
                            presence={playerPresence}
                            presenceLoading={playerPresenceLoading}
                        />
                    )}
                </div>

                {/* Asset Overview */}
                <div style={{ marginBottom: 'var(--ec-space-3)' }}>
                    <AssetOverview
                        walletLotsRaw={walletLotsRaw}
                        loading={walletLoading}
                        player={player}
                    />
                </div>

                {/* Tabs */}
                <Tabs
                    activeKey={activeTab}
                    items={tabs.map(tab => ({
                        key: tab.key,
                        label: (
                            <span>
                                {tab.icon} {tab.label}
                            </span>
                        ),
                    }))}
                    onChange={handleTabChange}
                    style={{ marginBottom: 'var(--ec-space-3)' }}
                    tabBarStyle={{ marginBottom: 0 }}
                />

                {/* Tab Content */}
                {activeTab === 'overview' && (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 'var(--ec-space-5)',
                        }}
                    >
                        <GameStatsSection stats={stats} loading={statsLoading} />
                        <RankProgressPanel
                            casualData={rankCasual}
                            versusData={rankVersus}
                            loading={rankLoading}
                        />
                        <LeaderboardPlacementsCard
                            data={leaderboardPlacements}
                            ecid={player?.ecid ?? ecid ?? ''}
                            nickname={player?.name ?? ecid ?? ''}
                            loading={leaderboardPlacementsLoading}
                            error={leaderboardPlacementsError}
                            onRetry={loadLeaderboardPlacements}
                            onGetLatestData={getLatestLeaderboardPlacements}
                        />
                    </div>
                )}

                {activeTab === 'recent' && (
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 'var(--ec-space-5)',
                        }}
                    >
                        <PerformanceOverview
                            performance={performance}
                            loading={lastPlayedLoading}
                            onGameChange={setFilteredGame}
                        />
                        <TacticalAnalysisTable
                            ecid={ecid || ''}
                            access={tacticalAccess}
                            accessLoading={tacticalAccessLoading}
                            records={tacticalRecords}
                            recordsLoading={tacticalRecordsLoading}
                            onRecordsPageChange={loadTacticalRecords}
                        />
                        <RecentPlayedTable
                            records={lastPlayed}
                            loading={lastPlayedLoading}
                            filterGame={filteredGame}
                            currentEcid={ecid}
                            bedwarsGameLogMatches={bedwarsGameLogMatches}
                            setBedwarsGameLogMatches={setBedwarsGameLogMatches}
                            recentLoading={recentMatchesLoading}
                            recentPage={recentMatchesPage}
                            recentPageSize={RECENT_MATCHES_PAGE_SIZE}
                            recentTotal={recentMatchesTotal}
                            onRecentPageChange={handleRecentMatchesPageChange}
                            swGameLogMatches={swGameLogMatches}
                            setSwGameLogMatches={setSwGameLogMatches}
                        />
                    </div>
                )}

                {activeTab === 'lottery' && (
                    <LotteryRecordTable
                        records={lotteryRecords}
                        loading={lotteryLoading}
                        merchLang={merchLang}
                        page={lotteryPage}
                        pageSize={LOTTERY_PAGE_SIZE}
                        total={lotteryTotal}
                        onPageChange={handleLotteryPageChange}
                    />
                )}

                {activeTab === 'buhc' && (
                    <BuhcMatchTable
                        ecid={ecid || ''}
                        matches={buhcMatches}
                        total={buhcTotal}
                        page={buhcPage}
                        loading={buhcLoading}
                        onPageChange={handleBuhcPageChange}
                    />
                )}

                {activeTab === 'farm' && (
                    <div className={isDark ? 'farm-home--dark' : undefined}>
                        <FarmVisitorPage
                            farmData={farmData}
                            loading={farmLoading}
                            player={player}
                        />
                    </div>
                )}

                {activeTab === 'friends' && (
                    <FriendsPanel
                        data={friends}
                        error={friendsError}
                        loading={friendsLoading}
                        onRefresh={loadFriends}
                        refreshing={friendsRefreshing}
                    />
                )}

                <ResponsiveModal
                    size="standard"

                    footer={[
                        <Button key="later" onClick={closeTacticalPromo}>
                            {gLang('tacticalAnalysis.promo.later')}
                        </Button>,
                        <Button key="vip" onClick={openVipDetail}>
                            {gLang('tacticalAnalysis.vipDetail')}
                        </Button>,
                        <Button key="recent" onClick={viewTacticalAnalysis} type="primary">
                            {gLang('tacticalAnalysis.promo.view')}
                        </Button>,
                    ]}
                    onCancel={closeTacticalPromo}
                    open={tacticalPromoOpen}
                    title={null}
                >
                    <div
                        style={{
                            display: 'grid',
                            gap: 18,
                            padding: isMobile ? '4px 0 2px' : '6px 2px 4px',
                        }}
                    >
                        <div
                            style={{
                                border: `1px solid ${isBO ? palette.border : isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)'}`,
                                borderRadius: 12,
                                background: 'var(--ec-surface-alt)',
                                padding: isMobile ? 16 : 20,
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    marginBottom: 12,
                                }}
                            >
                                <span
                                    style={{
                                        display: 'grid',
                                        placeItems: 'center',
                                        width: 38,
                                        height: 38,
                                        borderRadius: 10,
                                        background: `${accent}22`,
                                        color: accent,
                                    }}
                                >
                                    <ThunderboltOutlined />
                                </span>
                                <div>
                                    <div
                                        style={{
                                            color: textPrimary,
                                            fontSize: isMobile ? 18 : 21,
                                            fontWeight: 900,
                                        }}
                                    >
                                        {gLang('tacticalAnalysis.promo.title')}
                                    </div>
                                    <div
                                        style={{
                                            color: textSecondary,
                                            fontSize: 'var(--ec-font-xs)',
                                            marginTop: 3,
                                        }}
                                    >
                                        {gLang('tacticalAnalysis.promo.subtitle')}
                                    </div>
                                </div>
                            </div>
                            <div
                                style={{
                                    color: textSecondary,
                                    fontSize: 'var(--ec-font-sm)',
                                    lineHeight: 1.75,
                                }}
                            >
                                {gLang('tacticalAnalysis.promo.body')}
                            </div>
                        </div>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                                gap: 10,
                            }}
                        >
                            {[
                                {
                                    icon: <PlayCircleOutlined />,
                                    title: gLang('tacticalAnalysis.promo.replayTitle'),
                                    desc: gLang('tacticalAnalysis.promo.replayDesc'),
                                },
                                {
                                    icon: <LineChartOutlined />,
                                    title: gLang('tacticalAnalysis.promo.predictionTitle'),
                                    desc: gLang('tacticalAnalysis.promo.predictionDesc'),
                                },
                                {
                                    icon: <CrownOutlined />,
                                    title: gLang('tacticalAnalysis.promo.ratingTitle'),
                                    desc: gLang('tacticalAnalysis.promo.ratingDesc'),
                                },
                                {
                                    icon: <VideoCameraOutlined />,
                                    title: gLang('tacticalAnalysis.promo.exportTitle'),
                                    desc: gLang('tacticalAnalysis.promo.exportDesc'),
                                },
                            ].map(item => (
                                <div
                                    key={item.title}
                                    style={{
                                        display: 'flex',
                                        gap: 10,
                                        alignItems: 'flex-start',
                                        padding: '10px 12px',
                                        borderRadius: 10,
                                        border: `1px solid ${borderColor}`,
                                        background: isDark
                                            ? 'rgba(255,255,255,0.035)'
                                            : 'rgba(255,255,255,0.72)',
                                    }}
                                >
                                    <span style={{ color: accent, lineHeight: 1.4 }}>
                                        {item.icon}
                                    </span>
                                    <span>
                                        <strong
                                            style={{
                                                display: 'block',
                                                color: textPrimary,
                                                fontSize: 'var(--ec-font-sm)',
                                            }}
                                        >
                                            {item.title}
                                        </strong>
                                        <small style={{ color: textSecondary, lineHeight: 1.55 }}>
                                            {item.desc}
                                        </small>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </ResponsiveModal>

                {/* Gift VIP Modal */}
                <GiftVipModal
                    isOpen={giftModalOpen}
                    onClose={() => setGiftModalOpen(false)}
                    ecid={ecid}
                    player={player ?? undefined}
                    vipLeftandUnexpired={giftVipStatus}
                    loading={giftVipStatusLoading}
                    onSubmitted={loadGiftVipStatus}
                />
            </PageShell>
        </>
    );
};

export default AccountDetail;
