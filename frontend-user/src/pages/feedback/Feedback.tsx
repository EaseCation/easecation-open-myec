// 反馈中心主页面 - 社区讨论风格

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    App,
    Button,
    Input,
    Space,
    Grid,
    Card,
    Typography,
    Skeleton,
    Tag,
    Segmented,
    Pagination,
} from 'antd';
import {
    SettingOutlined,
    SearchOutlined,
    CheckCircleOutlined,
    BellOutlined,
    FilterOutlined,
    CloseOutlined,
    ArrowRightOutlined,
    GiftOutlined,
    TrophyOutlined,
    CoffeeOutlined,
} from '@ant-design/icons';
import { ResponsiveModal, ResponsiveDrawer } from '@common/components/Overlay';
import { useNavigate } from 'react-router';
import { gLang } from '@common/language';
import {
    PageGuideCard,
    PageGuideSteps,
    PageHeader,
    PageShell,
} from '@common/components/PageLayout';
import FeedbackListItem from './components/FeedbackListItem';
import FeedbackDateGroupedList from './components/FeedbackDateGroupedList';
import { FeedbackListItemDto } from '@ecuc/shared/types/ticket.types';
import { TicketType } from '@ecuc/shared/types/ticket.types';
import { fetchData } from '@common/axiosConfig';
import usePageTitle from '@common/hooks/usePageTitle';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import { useTheme } from '@common/contexts/ThemeContext';
import { useFeedbackFilters } from '@common/hooks/useFeedbackFilters';
import { FeedbackListLayout } from '@common/components/FeedbackListLayout';
import FeedbackSettingsModal from './components/FeedbackSettingsModal';
import FeedbackTagSelect from '@common/components/Feedback/FeedbackTagSelect';
import { useAuth } from '@common/contexts/AuthContext';
type FeedbackTab = 'recentlySolved' | 'hotChat';

const { useBreakpoint } = Grid;
const { Text } = Typography;

const STORAGE_KEY = 'feedback-list-filters';

const Feedback: React.FC = () => {
    usePageTitle();
    const { message: messageApi } = App.useApp();
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { getThemeColor } = useTheme();
    const { user } = useAuth();

    // Tab 状态 - 从 sessionStorage 恢复
    const [activeTab, setActiveTab] = useState<FeedbackTab>(() => {
        try {
            const stored = sessionStorage.getItem(`${STORAGE_KEY}_tab`);
            if (stored === 'recentlySolved') return 'recentlySolved';
            if (stored === 'hotChat') return 'hotChat';
        } catch {
            /* ignore */
        }
        return 'hotChat';
    });

    // 持久化 tab 状态
    useEffect(() => {
        try {
            sessionStorage.setItem(`${STORAGE_KEY}_tab`, activeTab);
        } catch {
            /* ignore */
        }
    }, [activeTab]);

    // 使用共享的筛选 Hook - 初始值根据 tab 设置
    const filters = useFeedbackFilters({
        pageSize: 20,
        storageKey: STORAGE_KEY,
        initialFilters:
            activeTab === 'recentlySolved'
                ? { filterStatus: 'ended', sortBy: 'completeTime', order: 'desc' }
                : { filterStatus: ['open', 'closed'], sortBy: 'heatDecay', order: 'desc' },
    });
    const {
        publicTagIds,
        filterType,
        filterStatus,
        sortBy,
        order,
        page,
        pageSize,
        setPublicTagIds,
        setFilterType,
        setFilterStatus,
        setSortBy,
        setOrder,
        setPage,
    } = filters;

    const [allTicketList, setAllTicketList] = useState<FeedbackListItemDto[] | undefined>(
        undefined
    );
    const [total, setTotal] = useState(0);
    const [searchValue, setSearchValue] = useState(() => {
        try {
            return sessionStorage.getItem(`${STORAGE_KEY}_keyword`) ?? '';
        } catch {
            return '';
        }
    });
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [isSpinning, setIsSpinning] = useState(true);
    const [isListLoading, setIsListLoading] = useState(false);
    const [experience, setExperience] = useState(0);
    const [canCheckinToday, setCanCheckinToday] = useState(false);
    const [isCheckingIn, setIsCheckingIn] = useState(false);
    const [isCheckinModalOpen, setIsCheckinModalOpen] = useState(false);
    const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
    const [settingsModalOpen, setSettingsModalOpen] = useState(false);

    const switchToSearchMode = () => {
        setActiveTab('hotChat');
        setPublicTagIds(undefined);
        setFilterType(undefined);
        setFilterStatus(['open', 'closed']);
        setSortBy('heatDecay');
        setOrder('desc');
        setPage(1);
        loadList(false, {
            sortBy: 'heatDecay',
            publicTagIds: undefined,
            filterType: undefined,
            filterStatus: ['open', 'closed'],
            order: 'desc',
            page: 1,
            keyword: searchValue.trim() || undefined,
        });
    };

    const focusSearchInput = () => {
        switchToSearchMode();
        const input = document.querySelector(
            '#feedback-search-input input'
        ) as HTMLInputElement | null;
        input?.focus();
        input?.select();
    };

    const handleCreateSuggestion = () => {
        if (!user) {
            window.location.href =
                '/login?return_to=' +
                encodeURIComponent(
                    `${window.location.origin}/ticket/new?type=${TicketType.Suggestion}&from=feedback`
                );
            return;
        }

        navigate(`/ticket/new?type=${TicketType.Suggestion}&from=feedback`, {
            state: {
                fromFeedbackCenter: true,
                preselectedType: TicketType.Suggestion,
            },
        });
    };

    const loadList = useCallback(
        (
            isInitialLoad = false,
            overrides?: {
                sortBy?: 'createTime' | 'lastReplyTime' | 'heat' | 'heatDecay' | 'completeTime';
                order?: 'asc' | 'desc';
                page?: number;
                publicTagIds?: number[];
                filterType?: string;
                filterStatus?: string | string[];
                /** 关键词搜索（服务端搜索全部数据后分页） */
                keyword?: string;
            }
        ) => {
            // 首次加载显示全页面骨架屏，后续只显示列表加载
            if (isInitialLoad) {
                setIsSpinning(true);
            } else {
                setIsListLoading(true);
            }

            const params: Record<string, string | number | string[] | number[]> = {
                sortBy: overrides?.sortBy ?? sortBy,
                order: overrides?.order ?? order,
                page: String(overrides?.page ?? page),
                pageSize: String(pageSize),
            };
            const nextPublicTagIds =
                overrides?.publicTagIds !== undefined ? overrides.publicTagIds : publicTagIds;
            const type = overrides?.filterType !== undefined ? overrides.filterType : filterType;
            const status =
                overrides?.filterStatus !== undefined ? overrides.filterStatus : filterStatus;
            // 优先用 overrides.keyword，否则用当前输入框关键词（翻页/筛选时保留搜索）
            const keyword =
                overrides?.keyword !== undefined
                    ? overrides.keyword
                    : searchValue.trim() || undefined;

            if (nextPublicTagIds != null && nextPublicTagIds.length > 0)
                params.publicTagIds = nextPublicTagIds;
            if (type != null && type !== '') params.type = type;
            if (status != null) {
                if (Array.isArray(status) && status.length > 0) {
                    params.status = status;
                } else if (typeof status === 'string' && status !== '') {
                    params.status = status;
                }
            }
            if (keyword != null && keyword !== '') params.keyword = keyword;

            fetchData({
                url: '/feedback/list',
                method: 'GET',
                data: params,
                setData: (data: { list?: FeedbackListItemDto[]; total?: number }) => {
                    setAllTicketList(data?.list ?? []);
                    setTotal(data?.total ?? 0);
                    setIsSpinning(false);
                    setIsListLoading(false);
                },
            }).catch(() => {
                setIsSpinning(false);
                setIsListLoading(false);
            });
        },
        [sortBy, order, page, publicTagIds, filterType, filterStatus, pageSize, searchValue]
    );

    // Tab 切换处理
    const handleTabChange = useCallback(
        (tab: FeedbackTab) => {
            setActiveTab(tab);
            setPage(1);
            if (tab === 'recentlySolved') {
                setFilterStatus('ended');
                setSortBy('completeTime');
                setOrder('desc');
                loadList(false, {
                    filterStatus: 'ended',
                    sortBy: 'completeTime',
                    order: 'desc',
                    page: 1,
                });
            } else {
                setFilterStatus(['open', 'closed']);
                setSortBy('heatDecay');
                setOrder('desc');
                loadList(false, {
                    filterStatus: ['open', 'closed'],
                    sortBy: 'heatDecay',
                    order: 'desc',
                    page: 1,
                });
            }
        },
        [loadList, setPage, setFilterStatus, setSortBy, setOrder]
    );

    // 搜索关键词防抖：输入后 300ms 请求服务端搜索全部数据（跳过首次挂载，避免与 loadList(true) 重复）
    const searchEffectFirstRun = useRef(true);
    useEffect(() => {
        if (searchEffectFirstRun.current) {
            searchEffectFirstRun.current = false;
            return;
        }
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = setTimeout(() => {
            searchDebounceRef.current = null;
            setPage(1);
            loadList(false, { keyword: searchValue.trim() || undefined, page: 1 });
        }, 300);
        return () => {
            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        };
    }, [searchValue]);

    useEffect(() => {
        try {
            sessionStorage.setItem(`${STORAGE_KEY}_keyword`, searchValue);
        } catch {
            // ignore
        }
    }, [searchValue]);

    const loadExperienceData = () => {
        if (!user?.openid) {
            setExperience(0);
            setCanCheckinToday(false);
            return;
        }
        fetchData({
            url: '/feedback/experience',
            method: 'GET',
            data: {},
            setData: (data: any) => {
                setExperience(Number(data?.experience || 0));
                setCanCheckinToday(Boolean(data?.canCheckinToday));
            },
        }).catch(() => undefined);
    };

    // 首次加载
    useEffect(() => {
        loadList(true);
    }, []);

    useEffect(() => {
        loadExperienceData();
    }, [user?.openid]);

    const handleLogin = () => {
        const currentUrl = window.location.href;
        window.location.href = '/login?return_to=' + encodeURIComponent(currentUrl);
    };

    const openCheckinModal = () => {
        setIsCheckinModalOpen(true);
        loadExperienceData();
    };

    const handleCheckin = async () => {
        setIsCheckingIn(true);
        try {
            await fetchData({
                url: '/feedback/checkin',
                method: 'POST',
                data: {},
                setData: (data: any) => {
                    setExperience(Number(data?.experience || 0));
                    setCanCheckinToday(false);
                    if (data?.awarded) {
                        messageApi.success(gLang('feedback.checkinSuccess'));
                    } else {
                        messageApi.info(gLang('feedback.checkedInToday'));
                    }
                },
            });
        } catch {
            // 错误提示由 fetchData 统一处理
        } finally {
            setIsCheckingIn(false);
        }
    };

    const { style: animationStyle } = useEnterAnimation('feedback');
    let cardIndex = 0;

    return (
        <PageShell variant="standard">
            <PageHeader variant="center" title={gLang('feedback.title')} />
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
                {/* 引导卡 */}
                <div style={animationStyle(cardIndex++)}>
                    <PageGuideCard>
                        <Space direction="vertical" style={{ width: '100%' }} size="middle">
                            <Text type="secondary" style={{ display: 'block', lineHeight: 1.7 }}>
                                {gLang('feedback.journeyDesc')}
                            </Text>

                            <PageGuideSteps
                                items={[
                                    {
                                        title: gLang('feedback.journeyStepSearchTitle'),
                                        description: gLang('feedback.journeyStepSearchDesc'),
                                    },
                                    {
                                        title: gLang('feedback.journeyStepJoinTitle'),
                                        description: gLang('feedback.journeyStepJoinDesc'),
                                    },
                                    {
                                        title: gLang('feedback.journeyStepCreateTitle'),
                                        description: gLang('feedback.journeyStepCreateDesc'),
                                    },
                                ]}
                            />

                            <Space wrap>
                                <Button
                                    type="primary"
                                    icon={<SearchOutlined />}
                                    onClick={focusSearchInput}
                                >
                                    {gLang('feedback.journeySearchAction')}
                                </Button>
                                <Button
                                    icon={<ArrowRightOutlined />}
                                    onClick={handleCreateSuggestion}
                                >
                                    {gLang(
                                        user
                                            ? 'feedback.journeyCreateAction'
                                            : 'feedback.journeyCreateLoginAction'
                                    )}
                                </Button>
                                <Button href="/ticket">
                                    {gLang('feedback.journeyServiceAction')}
                                </Button>
                            </Space>

                            <Text type="secondary" style={{ lineHeight: 1.7 }}>
                                <Text strong>{gLang('feedback.journeyServiceSplitTitle')}</Text>{' '}
                                {gLang('feedback.journeyServiceSplitDesc')}
                            </Text>
                        </Space>
                    </PageGuideCard>
                </div>

                <div style={animationStyle(cardIndex++)}>
                    <Segmented
                        options={[
                            {
                                label: `✅ ${gLang('feedback.tabRecentlySolved')}`,
                                value: 'recentlySolved',
                            },
                            {
                                label: `🔥 ${gLang('feedback.tabHotChat')}`,
                                value: 'hotChat',
                            },
                            {
                                label: `📊 ${gLang('poll.tab')}`,
                                value: 'poll',
                            },
                        ]}
                        value={activeTab}
                        onChange={v => {
                            if (v === 'poll') {
                                navigate('/feedback/poll');
                                return;
                            }
                            handleTabChange(v as FeedbackTab);
                        }}
                        block
                        size="large"
                    />
                </div>

                {/* 顶部操作栏 - 响应式布局 */}
                <div style={animationStyle(cardIndex++)}>
                    <Card
                        size="small"
                        style={{
                            borderRadius: 8,
                            background: getThemeColor({
                                light: '#fafafa',
                                dark: '#1a1a1a',
                            }),
                        }}
                        bodyStyle={{ padding: isMobile ? '12px' : '16px' }}
                    >
                        <Space direction="vertical" style={{ width: '100%' }} size="middle">
                            {/* 筛选器 - 桌面端直接显示，移动端使用抽屉 */}
                            {isMobile ? (
                                <>
                                    {/* 移动端：搜索栏 */}
                                    <Input
                                        id="feedback-search-input"
                                        placeholder={gLang('feedback.searchPlaceholder')}
                                        prefix={<SearchOutlined />}
                                        value={searchValue}
                                        onChange={e => setSearchValue(e.target.value)}
                                        style={{ width: '100%' }}
                                        allowClear
                                        size="large"
                                    />

                                    {/* 移动端：快捷操作按钮 */}
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                                            gap: 8,
                                            width: '100%',
                                        }}
                                    >
                                        {user ? (
                                            <>
                                                <Button
                                                    icon={<CheckCircleOutlined />}
                                                    onClick={openCheckinModal}
                                                    style={{ width: '100%', minWidth: 0 }}
                                                >
                                                    {gLang('feedback.checkin')}
                                                </Button>
                                                <Button
                                                    icon={<GiftOutlined />}
                                                    href="/feedback/draw"
                                                    style={{ width: '100%', minWidth: 0 }}
                                                >
                                                    {gLang('feedback.draw.entry')}
                                                </Button>
                                                <Button
                                                    icon={<TrophyOutlined />}
                                                    href="/feedback/leaderboard"
                                                    style={{ width: '100%', minWidth: 0 }}
                                                >
                                                    {gLang('feedback.draw.leaderboardEntry')}
                                                </Button>
                                                <Button
                                                    icon={<CoffeeOutlined />}
                                                    href="/feedback/java"
                                                    style={{ width: '100%', minWidth: 0 }}
                                                >
                                                    {gLang('feedback.javaZone.entry')}
                                                </Button>
                                                <Button
                                                    icon={<SettingOutlined />}
                                                    onClick={() => setSettingsModalOpen(true)}
                                                    style={{ width: '100%', minWidth: 0 }}
                                                >
                                                    {gLang('feedback.settings')}
                                                </Button>
                                                <Button
                                                    type="primary"
                                                    icon={<BellOutlined />}
                                                    href="/feedback/subscriptions"
                                                    style={{ width: '100%', minWidth: 0 }}
                                                >
                                                    {gLang('feedback.mySubscriptions')}
                                                </Button>
                                            </>
                                        ) : (
                                            <Button
                                                type="primary"
                                                onClick={handleLogin}
                                                style={{ gridColumn: '1 / -1', width: '100%' }}
                                            >
                                                {gLang('feedback.loginToParticipate')}
                                            </Button>
                                        )}
                                    </div>
                                </>
                            ) : (
                                /* 桌面端：搜索框 + 按钮 + 筛选器在同一区域 */
                                <div
                                    style={{
                                        display: 'flex',
                                        gap: 12,
                                        alignItems: 'flex-start',
                                        flexWrap: 'wrap',
                                    }}
                                >
                                    {/* 左侧：搜索框 */}
                                    <Input
                                        id="feedback-search-input"
                                        placeholder={gLang('feedback.searchPlaceholder')}
                                        prefix={<SearchOutlined />}
                                        value={searchValue}
                                        onChange={e => setSearchValue(e.target.value)}
                                        style={{ width: 280 }}
                                        allowClear
                                    />

                                    {/* 中间：快捷按钮 */}
                                    {user ? (
                                        <Space>
                                            <Button
                                                onClick={openCheckinModal}
                                                icon={<CheckCircleOutlined />}
                                            >
                                                {gLang('feedback.checkin')}
                                            </Button>
                                            <Button icon={<GiftOutlined />} href="/feedback/draw">
                                                {gLang('feedback.draw.entry')}
                                            </Button>
                                            <Button
                                                icon={<TrophyOutlined />}
                                                href="/feedback/leaderboard"
                                            >
                                                {gLang('feedback.draw.leaderboardEntry')}
                                            </Button>
                                            <Button icon={<CoffeeOutlined />} href="/feedback/java">
                                                {gLang('feedback.javaZone.entry')}
                                            </Button>
                                            <Button
                                                icon={<SettingOutlined />}
                                                onClick={() => setSettingsModalOpen(true)}
                                            >
                                                {gLang('feedback.settings')}
                                            </Button>
                                            <Button type="primary" href="/feedback/subscriptions">
                                                {gLang('feedback.mySubscriptions')}
                                            </Button>
                                        </Space>
                                    ) : (
                                        <Button type="primary" onClick={handleLogin}>
                                            {gLang('feedback.loginToParticipate')}
                                        </Button>
                                    )}
                                </div>
                            )}

                            {/* 移动端筛选抽屉 */}
                            {isMobile ? (
                                <>
                                    <Button
                                        icon={<FilterOutlined />}
                                        onClick={() => setFilterDrawerOpen(true)}
                                        block
                                        style={{
                                            height: 40,
                                            borderStyle: 'dashed',
                                        }}
                                    >
                                        {gLang('feedback.filterOptions')}
                                        {(filterType ||
                                            filterStatus ||
                                            (publicTagIds?.length ?? 0) > 0) && (
                                            <Tag color="blue" style={{ marginLeft: 8 }}>
                                                {
                                                    [
                                                        filterType,
                                                        filterStatus,
                                                        ...(publicTagIds?.map(() => 'tag') ?? []),
                                                    ].filter(Boolean).length
                                                }
                                            </Tag>
                                        )}
                                    </Button>

                                    {/* 移动端筛选抽屉 */}
                                    <ResponsiveDrawer
                                        size="small"
                                        title={gLang('feedback.filterOptions')}

                                        open={filterDrawerOpen}
                                        onClose={() => setFilterDrawerOpen(false)}
                                        closable={false}
                                        extra={
                                            <Button
                                                type="text"
                                                icon={<CloseOutlined />}
                                                onClick={() => setFilterDrawerOpen(false)}
                                            />
                                        }
                                    >
                                        <Space
                                            direction="vertical"
                                            style={{ width: '100%' }}
                                            size="large"
                                        >
                                            {/* 类型筛选 */}
                                            <div>
                                                <Text
                                                    type="secondary"
                                                    style={{
                                                        fontSize: 'var(--ec-font-xs)',
                                                        marginBottom: 8,
                                                        display: 'block',
                                                    }}
                                                >
                                                    {gLang('feedback.filterType')}
                                                </Text>
                                                <Segmented
                                                    options={[
                                                        {
                                                            label: gLang('feedback.typeAll'),
                                                            value: '',
                                                        },
                                                        {
                                                            label: gLang('feedback.typeSuggestion'),
                                                            value: 'SUGGESTION',
                                                        },
                                                        {
                                                            label: gLang('feedback.typeBug'),
                                                            value: 'BUG',
                                                        },
                                                    ]}
                                                    value={filterType ?? ''}
                                                    onChange={v =>
                                                        setFilterType(
                                                            v === '' ? undefined : String(v)
                                                        )
                                                    }
                                                    block
                                                />
                                            </div>

                                            {/* 状态筛选 - 近期解决 tab 下隐藏 */}
                                            {activeTab !== 'recentlySolved' && (
                                                <div>
                                                    <Text
                                                        type="secondary"
                                                        style={{
                                                            fontSize: 'var(--ec-font-xs)',
                                                            marginBottom: 8,
                                                            display: 'block',
                                                        }}
                                                    >
                                                        {gLang('feedback.filterStatus')}
                                                    </Text>
                                                    <Segmented
                                                        options={[
                                                            {
                                                                label: gLang('feedback.allStatus'),
                                                                value: '',
                                                            },
                                                            {
                                                                label: gLang(
                                                                    'feedback.status.open'
                                                                ),
                                                                value: 'open',
                                                            },
                                                            {
                                                                label: gLang(
                                                                    'feedback.status.closed'
                                                                ),
                                                                value: 'closed',
                                                            },
                                                        ]}
                                                        value={
                                                            Array.isArray(filterStatus)
                                                                ? ''
                                                                : (filterStatus ?? '')
                                                        }
                                                        onChange={v =>
                                                            setFilterStatus(
                                                                v === ''
                                                                    ? ['open', 'closed']
                                                                    : String(v)
                                                            )
                                                        }
                                                        block
                                                    />
                                                </div>
                                            )}

                                            {/* 排序方式 */}
                                            <div>
                                                <Text
                                                    type="secondary"
                                                    style={{
                                                        fontSize: 'var(--ec-font-xs)',
                                                        marginBottom: 8,
                                                        display: 'block',
                                                    }}
                                                >
                                                    {gLang('feedback.sortOrder')}
                                                </Text>
                                                <Segmented
                                                    options={[
                                                        ...(activeTab === 'recentlySolved'
                                                            ? [
                                                                  {
                                                                      label: gLang(
                                                                          'feedback.sortCompleteTime'
                                                                      ),
                                                                      value: 'completeTime',
                                                                  },
                                                              ]
                                                            : []),
                                                        {
                                                            label: gLang('feedback.sortCreateTime'),
                                                            value: 'createTime',
                                                        },
                                                        {
                                                            label: gLang(
                                                                'feedback.sortLastReplyTime'
                                                            ),
                                                            value: 'lastReplyTime',
                                                        },
                                                        {
                                                            label: gLang('feedback.sortHeatDecay'),
                                                            value: 'heatDecay',
                                                        },
                                                        {
                                                            label: gLang('feedback.sortHeat'),
                                                            value: 'heat',
                                                        },
                                                    ]}
                                                    value={sortBy}
                                                    onChange={v => setSortBy(v as any)}
                                                    block
                                                />
                                            </div>

                                            {/* 排序方向 - 根据排序方式显示不同文案 */}
                                            <div>
                                                <Text
                                                    type="secondary"
                                                    style={{
                                                        fontSize: 'var(--ec-font-xs)',
                                                        marginBottom: 8,
                                                        display: 'block',
                                                    }}
                                                >
                                                    {gLang('feedback.sortDirection')}
                                                </Text>
                                                <Segmented
                                                    options={
                                                        sortBy === 'heat' || sortBy === 'heatDecay'
                                                            ? [
                                                                  {
                                                                      label: gLang(
                                                                          'feedback.sortHighToLow'
                                                                      ),
                                                                      value: 'desc',
                                                                  },
                                                                  {
                                                                      label: gLang(
                                                                          'feedback.sortLowToHigh'
                                                                      ),
                                                                      value: 'asc',
                                                                  },
                                                              ]
                                                            : [
                                                                  {
                                                                      label: gLang(
                                                                          'feedback.sortNewToOld'
                                                                      ),
                                                                      value: 'desc',
                                                                  },
                                                                  {
                                                                      label: gLang(
                                                                          'feedback.sortOldToNew'
                                                                      ),
                                                                      value: 'asc',
                                                                  },
                                                              ]
                                                    }
                                                    value={order}
                                                    onChange={v => setOrder(v as any)}
                                                    block
                                                />
                                            </div>

                                            {/* 标签筛选 */}
                                            <div>
                                                <Text
                                                    type="secondary"
                                                    style={{
                                                        fontSize: 'var(--ec-font-xs)',
                                                        marginBottom: 8,
                                                        display: 'block',
                                                    }}
                                                >
                                                    {gLang('feedback.tag')}
                                                </Text>
                                                <FeedbackTagSelect
                                                    scope="PUBLIC"
                                                    value={publicTagIds ?? []}
                                                    onChange={value =>
                                                        setPublicTagIds(
                                                            value.length > 0 ? value : undefined
                                                        )
                                                    }
                                                    placeholder={gLang(
                                                        'feedback.filterPublicTagPlaceholder'
                                                    )}
                                                    style={{ width: '100%' }}
                                                />
                                            </div>

                                            {/* 操作按钮 */}
                                            <Space style={{ width: '100%' }}>
                                                <Button
                                                    onClick={() => {
                                                        setFilterType(undefined);
                                                        setPublicTagIds(undefined);
                                                        setOrder('desc');
                                                        setPage(1);
                                                        if (activeTab === 'recentlySolved') {
                                                            setFilterStatus('ended');
                                                            setSortBy('completeTime');
                                                            loadList(false, {
                                                                filterType: undefined,
                                                                filterStatus: 'ended',
                                                                publicTagIds: undefined,
                                                                sortBy: 'completeTime',
                                                                order: 'desc',
                                                                page: 1,
                                                            });
                                                        } else {
                                                            setFilterStatus(['open', 'closed']);
                                                            setSortBy('heatDecay');
                                                            loadList(false, {
                                                                filterType: undefined,
                                                                filterStatus: ['open', 'closed'],
                                                                publicTagIds: undefined,
                                                                sortBy: 'heatDecay',
                                                                order: 'desc',
                                                                page: 1,
                                                            });
                                                        }
                                                        setFilterDrawerOpen(false);
                                                    }}
                                                    block
                                                    style={{ flex: 1 }}
                                                >
                                                    {gLang('feedback.resetFilter')}
                                                </Button>
                                                <Button
                                                    type="primary"
                                                    onClick={() => {
                                                        setPage(1);
                                                        loadList(false, { page: 1 });
                                                        setFilterDrawerOpen(false);
                                                    }}
                                                    block
                                                    style={{ flex: 1 }}
                                                >
                                                    {gLang('feedback.applyFilter')}
                                                </Button>
                                            </Space>
                                        </Space>
                                    </ResponsiveDrawer>
                                </>
                            ) : null}

                            {/* 桌面端筛选器 - 与搜索框和按钮在同一个卡片 */}
                            {!isMobile && (
                                <div
                                    style={{
                                        padding: '12px 16px',
                                        background: getThemeColor({
                                            light: '#fafafa',
                                            dark: '#141414',
                                        }),
                                        borderRadius: 8,
                                        border: `1px solid ${getThemeColor({ light: '#e8e8e8', dark: '#303030' })}`,
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            gap: 16,
                                            alignItems: 'center',
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        {/* 类型 */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                            }}
                                        >
                                            <Text
                                                type="secondary"
                                                style={{
                                                    fontSize: 'var(--ec-font-xs)',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {gLang('feedback.filterType')}
                                            </Text>
                                            <Segmented
                                                options={[
                                                    {
                                                        label: gLang('feedback.typeAll'),
                                                        value: '',
                                                    },
                                                    {
                                                        label: gLang('feedback.typeSuggestion'),
                                                        value: 'SUGGESTION',
                                                    },
                                                    {
                                                        label: gLang('feedback.typeBug'),
                                                        value: 'BUG',
                                                    },
                                                ]}
                                                value={filterType ?? ''}
                                                onChange={v => {
                                                    const newType =
                                                        v === '' ? undefined : String(v);
                                                    setFilterType(newType);
                                                    setPage(1);
                                                    loadList(false, {
                                                        filterType: newType,
                                                        page: 1,
                                                    });
                                                }}
                                                size="small"
                                            />
                                        </div>

                                        {/* 状态 - 近期解决 tab 下隐藏（语义固定为 ended） */}
                                        {activeTab !== 'recentlySolved' && (
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 8,
                                                }}
                                            >
                                                <Text
                                                    type="secondary"
                                                    style={{
                                                        fontSize: 'var(--ec-font-xs)',
                                                        whiteSpace: 'nowrap',
                                                    }}
                                                >
                                                    {gLang('feedback.filterStatus')}
                                                </Text>
                                                <Segmented
                                                    options={[
                                                        {
                                                            label: gLang('feedback.allStatus'),
                                                            value: '',
                                                        },
                                                        {
                                                            label: gLang('feedback.status.open'),
                                                            value: 'open',
                                                        },
                                                        {
                                                            label: gLang('feedback.status.closed'),
                                                            value: 'closed',
                                                        },
                                                    ]}
                                                    value={
                                                        Array.isArray(filterStatus)
                                                            ? ''
                                                            : (filterStatus ?? '')
                                                    }
                                                    onChange={v => {
                                                        const newStatus =
                                                            v === ''
                                                                ? ['open', 'closed']
                                                                : String(v);
                                                        setFilterStatus(newStatus);
                                                        setPage(1);
                                                        loadList(false, {
                                                            filterStatus: newStatus,
                                                            page: 1,
                                                        });
                                                    }}
                                                    size="small"
                                                />
                                            </div>
                                        )}

                                        {/* 标签 */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                            }}
                                        >
                                            <Text
                                                type="secondary"
                                                style={{
                                                    fontSize: 'var(--ec-font-xs)',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {gLang('feedback.tag')}
                                            </Text>
                                            <FeedbackTagSelect
                                                scope="PUBLIC"
                                                value={publicTagIds ?? []}
                                                onChange={value => {
                                                    const nextValue =
                                                        value.length > 0 ? value : undefined;
                                                    setPublicTagIds(nextValue);
                                                    setPage(1);
                                                    loadList(false, {
                                                        publicTagIds: nextValue,
                                                        page: 1,
                                                    });
                                                }}
                                                placeholder={gLang('feedback.publicTagPlaceholder')}
                                                style={{ width: 220 }}
                                            />
                                        </div>

                                        {/* 分隔线 */}
                                        <div
                                            style={{
                                                width: 1,
                                                height: 24,
                                                background: getThemeColor({
                                                    light: '#e8e8e8',
                                                    dark: '#303030',
                                                }),
                                            }}
                                        />

                                        {/* 排序方式 */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                            }}
                                        >
                                            <Text
                                                type="secondary"
                                                style={{
                                                    fontSize: 'var(--ec-font-xs)',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {gLang('feedback.sortBy')}
                                            </Text>
                                            <Segmented
                                                options={[
                                                    ...(activeTab === 'recentlySolved'
                                                        ? [
                                                              {
                                                                  label: gLang(
                                                                      'feedback.sortCompleteTime'
                                                                  ),
                                                                  value: 'completeTime',
                                                              },
                                                          ]
                                                        : []),
                                                    {
                                                        label: gLang('feedback.sortCreateTime'),
                                                        value: 'createTime',
                                                    },
                                                    {
                                                        label: gLang('feedback.sortLastReplyTime'),
                                                        value: 'lastReplyTime',
                                                    },
                                                    {
                                                        label: gLang('feedback.sortHeatDecay'),
                                                        value: 'heatDecay',
                                                    },
                                                    {
                                                        label: gLang('feedback.sortHeat'),
                                                        value: 'heat',
                                                    },
                                                ]}
                                                value={sortBy}
                                                onChange={v => {
                                                    const newSortBy = v as
                                                        | 'createTime'
                                                        | 'lastReplyTime'
                                                        | 'heat'
                                                        | 'heatDecay'
                                                        | 'completeTime';
                                                    setSortBy(newSortBy);
                                                    setPage(1);
                                                    loadList(false, {
                                                        sortBy: newSortBy,
                                                        page: 1,
                                                    });
                                                }}
                                                size="small"
                                            />
                                        </div>

                                        {/* 排序方向 */}
                                        <Segmented
                                            key={sortBy}
                                            options={
                                                sortBy === 'heat' || sortBy === 'heatDecay'
                                                    ? [
                                                          {
                                                              label: gLang(
                                                                  'feedback.sortHighToLow'
                                                              ),
                                                              value: 'desc',
                                                          },
                                                          {
                                                              label: gLang(
                                                                  'feedback.sortLowToHigh'
                                                              ),
                                                              value: 'asc',
                                                          },
                                                      ]
                                                    : [
                                                          {
                                                              label: gLang('feedback.sortNewToOld'),
                                                              value: 'desc',
                                                          },
                                                          {
                                                              label: gLang('feedback.sortOldToNew'),
                                                              value: 'asc',
                                                          },
                                                      ]
                                            }
                                            value={order}
                                            onChange={v => {
                                                const newOrder = v as 'asc' | 'desc';
                                                setOrder(newOrder);
                                                setPage(1);
                                                loadList(false, {
                                                    order: newOrder,
                                                    page: 1,
                                                });
                                            }}
                                            size="small"
                                        />
                                    </div>
                                </div>
                            )}
                        </Space>
                    </Card>
                </div>

                {/* 帖子列表 */}
                {isSpinning || isListLoading ? (
                    <Skeleton active paragraph={{ rows: 5 }} />
                ) : (
                    <div style={animationStyle(cardIndex++)}>
                        {allTicketList && allTicketList.length > 0 ? (
                            <>
                                {activeTab === 'recentlySolved' && sortBy === 'completeTime' ? (
                                    <FeedbackDateGroupedList
                                        items={allTicketList}
                                        renderItem={ticket => (
                                            <FeedbackListItem
                                                ticket={ticket}
                                                to={`/feedback/${ticket.tid}`}
                                                showCompleteTime
                                            />
                                        )}
                                        gap={12}
                                    />
                                ) : (
                                    <FeedbackListLayout
                                        items={allTicketList}
                                        renderItem={ticket => (
                                            <FeedbackListItem
                                                ticket={ticket}
                                                to={`/feedback/${ticket.tid}`}
                                                showCompleteTime={activeTab === 'recentlySolved'}
                                            />
                                        )}
                                        gap={12}
                                    />
                                )}

                                {/* 分页组件 */}
                                {total > pageSize && (
                                    <div
                                        style={{
                                            marginTop: 24,
                                            display: 'flex',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <Pagination
                                            current={page}
                                            pageSize={pageSize}
                                            total={total}
                                            onChange={newPage => {
                                                setPage(newPage);
                                                loadList(false, { page: newPage });
                                                // 滚动到顶部
                                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                            }}
                                            showTotal={total =>
                                                gLang('feedback.totalFeedback', {
                                                    total: String(total),
                                                })
                                            }
                                            showSizeChanger={false}
                                            responsive
                                            size={isMobile ? 'small' : undefined}
                                        />
                                    </div>
                                )}
                            </>
                        ) : (
                            <div>
                                <Card
                                    style={{
                                        borderRadius: 12,
                                        textAlign: 'center',
                                        padding: 40,
                                    }}
                                >
                                    <Text
                                        type="secondary"
                                        style={{ fontSize: 'var(--ec-font-md)' }}
                                    >
                                        {gLang('feedback.noFeedbackContent')}
                                    </Text>
                                </Card>
                            </div>
                        )}
                    </div>
                )}
            </Space>
            {user && (
                <ResponsiveModal
                    size="standard"
                    title={gLang('feedback.checkinModalTitle')}
                    open={isCheckinModalOpen}
                    onCancel={() => setIsCheckinModalOpen(false)}
                    onOk={handleCheckin}
                    okText={gLang('feedback.checkin')}
                    cancelText={gLang('cancel')}
                    confirmLoading={isCheckingIn}
                    okButtonProps={{ disabled: !canCheckinToday }}
                >
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                        <div>
                            <Text type="secondary">{gLang('feedback.seedBalanceLabel')}</Text>
                            <div
                                style={{
                                    fontSize: 'var(--ec-font-xl)',
                                    fontWeight: 700,
                                    marginTop: 4,
                                }}
                            >
                                {experience}
                            </div>
                        </div>
                        <div>
                            <Text strong>{gLang('feedback.seedRulesTitle')}</Text>
                            <Space
                                direction="vertical"
                                size={4}
                                style={{ width: '100%', marginTop: 8 }}
                            >
                                {[
                                    'feedback.seedRuleCheckin',
                                    'feedback.seedRulePublish',
                                    'feedback.seedRuleReply',
                                    'feedback.seedRuleSubscribe',
                                    'feedback.seedRuleSubscribed',
                                    'feedback.seedRuleProgress',
                                ].map(ruleKey => (
                                    <Text key={ruleKey} type="secondary">
                                        {gLang(ruleKey)}
                                    </Text>
                                ))}
                            </Space>
                        </div>
                        {!canCheckinToday && (
                            <Text type="secondary">{gLang('feedback.checkedInToday')}</Text>
                        )}
                    </Space>
                </ResponsiveModal>
            )}

            {/* 设置 Modal */}
            {user && (
                <FeedbackSettingsModal
                    open={settingsModalOpen}
                    onClose={() => setSettingsModalOpen(false)}
                />
            )}
        </PageShell>
    );
};

export default Feedback;
