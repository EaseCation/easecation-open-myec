// Java 版专区列表页（前端按工单 TID 白名单过滤）

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    App,
    Button,
    Card,
    Empty,
    Grid,
    Input,
    Segmented,
    Skeleton,
    Space,
    Tag,
    Typography,
} from 'antd';
import { CloseOutlined, FilterOutlined, SearchOutlined } from '@ant-design/icons';
import { FEEDBACK_JAVA_ZONE_TICKET_TIDS } from '@ecuc/shared/constants/feedback-java.constants';
import { Feedback, FeedbackListItemDto } from '@ecuc/shared/types/ticket.types';
import { fetchData } from '@common/axiosConfig';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import { FeedbackListLayout } from '@common/components/FeedbackListLayout';
import usePageTitle from '@common/hooks/usePageTitle';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import { useTheme } from '@common/contexts/ThemeContext';
import { gLang } from '@common/language';
import {
    filterAndSortFeedbackListItems,
    hasFeedbackListActiveFilters,
} from '@common/utils/feedbackListClient';
import type { FeedbackOrder, FeedbackSortBy } from '@common/hooks/useFeedbackFilters';
import FeedbackListItem from './components/FeedbackListItem';
import FeedbackJavaZoneHero from './components/FeedbackJavaZoneHero';
import { ResponsiveDrawer } from '@common/components/Overlay';

const { Text } = Typography;
const { useBreakpoint } = Grid;

const STORAGE_KEY = 'feedback-java-filters';
const DEFAULT_SORT_BY: FeedbackSortBy = 'heatDecay';
const DEFAULT_ORDER: FeedbackOrder = 'desc';

/** 将详情接口响应转为列表项；详情接口不一定带 replyCount/lastReplyTime，需从 details 兜底 */
const feedbackToListItem = (feedback: Feedback): FeedbackListItemDto => {
    const details = feedback.details ?? [];
    // 主帖为第 1 条，其余为回复（与列表接口 reply_count 语义一致）
    const derivedReplyCount = Math.max(0, details.length - 1);
    const derivedLastReplyTime =
        derivedReplyCount > 0 ? (details[details.length - 1]?.create_time ?? null) : null;
    const maybeSubscriptionCount = (feedback as Feedback & { subscriptionCount?: number })
        .subscriptionCount;

    return {
        tid: feedback.tid,
        status: feedback.status,
        type: feedback.type,
        title: feedback.title,
        priority: feedback.priority,
        create_time: feedback.create_time,
        publicTags: feedback.publicTags ?? [],
        progressTag: feedback.progressTag ?? null,
        feedbackType: feedback.feedbackType,
        isPoll: feedback.isPoll,
        lastReplyTime:
            typeof feedback.lastReplyTime === 'string'
                ? feedback.lastReplyTime
                : derivedLastReplyTime,
        replyCount:
            typeof feedback.replyCount === 'number' ? feedback.replyCount : derivedReplyCount,
        complete_time: feedback.complete_time,
        // 详情接口通常不返回订阅人数，有则透传，否则显示 0
        subscriptionCount: typeof maybeSubscriptionCount === 'number' ? maybeSubscriptionCount : 0,
    };
};

const FeedbackJava: React.FC = () => {
    usePageTitle(gLang('feedback.javaZone.title'));
    const { message: messageApi } = App.useApp();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { getThemeColor } = useTheme();
    const cardIndex = useRef(0);

    const [sourceList, setSourceList] = useState<FeedbackListItemDto[]>([]);
    const [sortBy, setSortBy] = useState<FeedbackSortBy>(DEFAULT_SORT_BY);
    const [order, setOrder] = useState<FeedbackOrder>(DEFAULT_ORDER);
    const [searchValue, setSearchValue] = useState(() => {
        try {
            return sessionStorage.getItem(`${STORAGE_KEY}_keyword`) ?? '';
        } catch {
            return '';
        }
    });
    const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
    const [isSpinning, setIsSpinning] = useState(true);
    const { style: animationStyle } = useEnterAnimation('feedback');

    const sortByOptions = useMemo<Array<{ label: string; value: FeedbackSortBy }>>(
        () => [
            { label: gLang('feedback.sortCreateTime'), value: 'createTime' },
            { label: gLang('feedback.sortLastReplyTime'), value: 'lastReplyTime' },
            { label: gLang('feedback.sortHeatDecay'), value: 'heatDecay' },
            { label: gLang('feedback.sortHeat'), value: 'heat' },
        ],
        []
    );

    const orderOptions = useMemo(
        () =>
            sortBy === 'heat' || sortBy === 'heatDecay'
                ? [
                      { label: gLang('feedback.sortHighToLow'), value: 'desc' as const },
                      { label: gLang('feedback.sortLowToHigh'), value: 'asc' as const },
                  ]
                : [
                      { label: gLang('feedback.sortNewToOld'), value: 'desc' as const },
                      { label: gLang('feedback.sortOldToNew'), value: 'asc' as const },
                  ],
        [sortBy]
    );

    const activeFilterCount =
        (sortBy !== DEFAULT_SORT_BY ? 1 : 0) + (order !== DEFAULT_ORDER ? 1 : 0);

    const loadList = useCallback(async () => {
        setIsSpinning(true);
        try {
            const responses = await Promise.all(
                FEEDBACK_JAVA_ZONE_TICKET_TIDS.map(async zoneTid => {
                    try {
                        const responseData = await fetchData<Feedback & { EPF_code?: number }>({
                            url: '/feedback/detail',
                            method: 'GET',
                            data: { tid: zoneTid },
                        });
                        if (responseData?.EPF_code === 200) {
                            return feedbackToListItem(responseData);
                        }
                    } catch {
                        // 单个工单加载失败时跳过
                    }
                    return null;
                })
            );
            setSourceList(responses.filter((item): item is FeedbackListItemDto => item != null));
        } catch {
            messageApi.error(gLang('feedback.javaZone.loadFailed'));
            setSourceList([]);
        } finally {
            setIsSpinning(false);
        }
    }, [messageApi]);

    useEffect(() => {
        loadList();
    }, [loadList]);

    useEffect(() => {
        try {
            sessionStorage.setItem(`${STORAGE_KEY}_keyword`, searchValue);
        } catch {
            // ignore
        }
    }, [searchValue]);

    const resetSortFilters = () => {
        setSortBy(DEFAULT_SORT_BY);
        setOrder(DEFAULT_ORDER);
    };

    const displayedList = useMemo(
        () =>
            filterAndSortFeedbackListItems(sourceList, {
                keyword: searchValue,
                filterStatus: ['open', 'closed'],
                sortBy,
                order,
            }),
        [sourceList, searchValue, sortBy, order]
    );

    const hasActiveFilters = hasFeedbackListActiveFilters({ keyword: searchValue });
    cardIndex.current = 0;

    const sortFilterControls = (blockSegmented: boolean) => (
        <>
            <div>
                <Text
                    type="secondary"
                    style={{
                        fontSize: 'var(--ec-font-xs)',
                        marginBottom: blockSegmented ? 8 : 0,
                        display: blockSegmented ? 'block' : undefined,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {blockSegmented ? gLang('feedback.sortOrder') : gLang('feedback.sortBy')}
                </Text>
                <Segmented
                    options={sortByOptions}
                    value={sortBy}
                    onChange={value => setSortBy(value as FeedbackSortBy)}
                    block={blockSegmented}
                    size={blockSegmented ? undefined : 'small'}
                />
            </div>
            <div>
                <Text
                    type="secondary"
                    style={{
                        fontSize: 'var(--ec-font-xs)',
                        marginBottom: blockSegmented ? 8 : 0,
                        display: blockSegmented ? 'block' : undefined,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {gLang('feedback.sortDirection')}
                </Text>
                <Segmented
                    key={sortBy}
                    options={orderOptions}
                    value={order}
                    onChange={value => setOrder(value as FeedbackOrder)}
                    block={blockSegmented}
                    size={blockSegmented ? undefined : 'small'}
                />
            </div>
        </>
    );

    return (
        <PageShell variant="standard">
            <PageHeader
                variant="section"
                title={gLang('feedback.javaZone.title')}
                description={gLang('feedback.javaZone.subtitleParagraph1')}
                back={{ to: '/feedback', label: gLang('feedback.title') }}
            />
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <FeedbackJavaZoneHero isMobile={isMobile} />

                <div style={animationStyle(cardIndex.current++)}>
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
                            {isMobile ? (
                                <Input
                                    id="feedback-java-search-input"
                                    placeholder={gLang('feedback.searchPlaceholder')}
                                    prefix={<SearchOutlined />}
                                    value={searchValue}
                                    onChange={event => setSearchValue(event.target.value)}
                                    style={{ width: '100%' }}
                                    allowClear
                                    size="large"
                                />
                            ) : (
                                <Input
                                    id="feedback-java-search-input"
                                    placeholder={gLang('feedback.searchPlaceholder')}
                                    prefix={<SearchOutlined />}
                                    value={searchValue}
                                    onChange={event => setSearchValue(event.target.value)}
                                    style={{ width: 280 }}
                                    allowClear
                                />
                            )}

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
                                        {activeFilterCount > 0 && (
                                            <Tag color="blue" style={{ marginLeft: 8 }}>
                                                {activeFilterCount}
                                            </Tag>
                                        )}
                                    </Button>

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
                                            {sortFilterControls(true)}
                                            <Space style={{ width: '100%' }}>
                                                <Button
                                                    onClick={() => {
                                                        resetSortFilters();
                                                        setFilterDrawerOpen(false);
                                                    }}
                                                    block
                                                    style={{ flex: 1 }}
                                                >
                                                    {gLang('feedback.resetFilter')}
                                                </Button>
                                                <Button
                                                    type="primary"
                                                    onClick={() => setFilterDrawerOpen(false)}
                                                    block
                                                    style={{ flex: 1 }}
                                                >
                                                    {gLang('feedback.applyFilter')}
                                                </Button>
                                            </Space>
                                        </Space>
                                    </ResponsiveDrawer>
                                </>
                            ) : (
                                <div
                                    style={{
                                        padding: '12px 16px',
                                        background: getThemeColor({
                                            light: '#fafafa',
                                            dark: '#141414',
                                        }),
                                        borderRadius: 8,
                                        border: `1px solid ${getThemeColor({
                                            light: '#e8e8e8',
                                            dark: '#303030',
                                        })}`,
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
                                                options={sortByOptions}
                                                value={sortBy}
                                                onChange={value =>
                                                    setSortBy(value as FeedbackSortBy)
                                                }
                                                size="small"
                                            />
                                        </div>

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

                                        <Segmented
                                            key={sortBy}
                                            options={orderOptions}
                                            value={order}
                                            onChange={value => setOrder(value as FeedbackOrder)}
                                            size="small"
                                        />
                                    </div>
                                </div>
                            )}
                        </Space>
                    </Card>
                </div>

                {isSpinning ? (
                    <Skeleton active paragraph={{ rows: 5 }} />
                ) : displayedList.length > 0 ? (
                    <div style={animationStyle(cardIndex.current++)}>
                        <FeedbackListLayout
                            items={displayedList}
                            renderItem={ticket => (
                                <FeedbackListItem
                                    ticket={ticket}
                                    to={`/feedback/java/${ticket.tid}`}
                                />
                            )}
                            gap={12}
                        />
                    </div>
                ) : (
                    <Card style={{ borderRadius: 12, textAlign: 'center', padding: 40 }}>
                        <Empty
                            description={
                                hasActiveFilters
                                    ? gLang('feedback.noFeedback')
                                    : gLang('feedback.javaZone.empty')
                            }
                        />
                    </Card>
                )}
            </Space>
        </PageShell>
    );
};

export default FeedbackJava;
