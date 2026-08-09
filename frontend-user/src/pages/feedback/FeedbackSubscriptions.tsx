// 我的订阅页面 - 社区讨论风格

import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
    Checkbox,
    Flex,
    Divider,
} from 'antd';
import {
    SettingOutlined,
    SearchOutlined,
    BellOutlined,
    FilterOutlined,
    CloseOutlined,
    DeleteOutlined,
} from '@ant-design/icons';
import { gLang } from '@common/language';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import FeedbackListItem from './components/FeedbackListItem';
import { FeedbackListItemDto } from '@ecuc/shared/types/ticket.types';
import { fetchData } from '@common/axiosConfig';
import usePageTitle from '@common/hooks/usePageTitle';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import { useTheme } from '@common/contexts/ThemeContext';
import { useAuth } from '@common/contexts/AuthContext';
import FeedbackSettingsModal from './components/FeedbackSettingsModal';
import { useFeedbackFilters } from '@common/hooks/useFeedbackFilters';
import FeedbackTagSelect from '@common/components/Feedback/FeedbackTagSelect';
import {
    filterAndSortFeedbackListItems,
    hasFeedbackListActiveFilters,
    ticketStatusToFeedbackStatusFilter,
} from '@common/utils/feedbackListClient';
import { ResponsiveDrawer } from '@common/components/Overlay';

const { useBreakpoint } = Grid;
const { Text } = Typography;

const STORAGE_KEY = 'feedback-subscriptions-filters';

/** 筛选区块：标签 + 控件 */
const FilterField: React.FC<{
    label: string;
    block?: boolean;
    children: React.ReactNode;
}> = ({ label, block, children }) => (
    <div style={block ? undefined : { display: 'flex', alignItems: 'center', gap: 8 }}>
        <Text
            type="secondary"
            style={{
                fontSize: 'var(--ec-font-xs)',
                marginBottom: block ? 8 : 0,
                display: block ? 'block' : undefined,
                whiteSpace: 'nowrap',
            }}
        >
            {label}
        </Text>
        {children}
    </div>
);

const FeedbackSubscriptions: React.FC = () => {
    usePageTitle();
    const { message: messageApi, modal } = App.useApp();
    const { user } = useAuth();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { getThemeColor } = useTheme();
    const [searchValue, setSearchValue] = useState('');
    const [allTicketList, setAllTicketList] = useState<FeedbackListItemDto[] | undefined>(
        undefined
    );
    const [isSpinning, setIsSpinning] = useState(true);
    const [settingsModalOpen, setSettingsModalOpen] = useState(false);
    const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
    const [manageMode, setManageMode] = useState(false);
    const [selectedTids, setSelectedTids] = useState<Set<number>>(() => new Set());
    const [isUnsubscribing, setIsUnsubscribing] = useState(false);

    const {
        publicTagIds,
        filterType,
        filterStatus,
        sortBy,
        order,
        setPublicTagIds,
        setFilterType,
        setFilterStatus,
        setSortBy,
        setOrder,
    } = useFeedbackFilters({
        storageKey: STORAGE_KEY,
        initialFilters: { sortBy: 'lastReplyTime', order: 'desc' },
    });

    useEffect(() => {
        setIsSpinning(true);
        fetchData({
            url: '/feedback/subscriptions',
            method: 'GET',
            data: {},
            setData: (data: { list?: FeedbackListItemDto[] }) => {
                setAllTicketList(data?.list ?? []);
                setIsSpinning(false);
            },
        });
    }, []);

    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (filterType) count += 1;
        if (filterStatus != null) {
            if (Array.isArray(filterStatus)) {
                if (filterStatus.length > 0) count += 1;
            } else if (filterStatus !== '') {
                count += 1;
            }
        }
        if ((publicTagIds?.length ?? 0) > 0) count += publicTagIds?.length ?? 0;
        return count;
    }, [filterType, filterStatus, publicTagIds]);

    const resetFilters = () => {
        setFilterType(undefined);
        setPublicTagIds(undefined);
        setFilterStatus(undefined);
        setSortBy('lastReplyTime');
        setOrder('desc');
    };

    const ticketList = useMemo(() => {
        if (!allTicketList) return undefined;
        return filterAndSortFeedbackListItems(allTicketList, {
            keyword: searchValue,
            filterType,
            filterStatus,
            publicTagIds,
            sortBy,
            order,
        });
    }, [allTicketList, searchValue, filterType, filterStatus, publicTagIds, sortBy, order]);

    const hasActiveFilters = hasFeedbackListActiveFilters({
        keyword: searchValue,
        filterType,
        filterStatus,
        publicTagIds,
    });

    const completedSubscriptions = useMemo(
        () =>
            (allTicketList ?? []).filter(
                item => ticketStatusToFeedbackStatusFilter(item.status) === 'ended'
            ),
        [allTicketList]
    );

    const currentListTids = useMemo(() => (ticketList ?? []).map(item => item.tid), [ticketList]);

    const isAllCurrentSelected =
        currentListTids.length > 0 && currentListTids.every(tid => selectedTids.has(tid));

    const isCurrentSelectionIndeterminate =
        !isAllCurrentSelected && currentListTids.some(tid => selectedTids.has(tid));

    const exitManageMode = useCallback(() => {
        setManageMode(false);
        setSelectedTids(new Set());
    }, []);

    const toggleSelectTid = useCallback((tid: number, checked: boolean) => {
        setSelectedTids(prev => {
            const next = new Set(prev);
            if (checked) next.add(tid);
            else next.delete(tid);
            return next;
        });
    }, []);

    const toggleSelectAllCurrent = useCallback(
        (checked: boolean) => {
            setSelectedTids(prev => {
                const next = new Set(prev);
                if (checked) {
                    currentListTids.forEach(tid => next.add(tid));
                } else {
                    currentListTids.forEach(tid => next.delete(tid));
                }
                return next;
            });
        },
        [currentListTids]
    );

    const removeFromLocalList = useCallback((tids: number[]) => {
        const tidSet = new Set(tids);
        setAllTicketList(prev => prev?.filter(item => !tidSet.has(item.tid)));
        setSelectedTids(prev => {
            const next = new Set(prev);
            tids.forEach(tid => next.delete(tid));
            return next;
        });
    }, []);

    const unsubscribeTids = useCallback(
        async (tids: number[]): Promise<{ successTids: number[]; failCount: number }> => {
            const openid = user?.openid;
            if (!openid) {
                messageApi.error(gLang('feedback.subscriptionUpdateFailed'));
                return { successTids: [], failCount: tids.length };
            }

            const successTids: number[] = [];
            let failCount = 0;

            for (const tid of tids) {
                try {
                    const response = await fetchData<{ EPF_code?: number }>({
                        url: '/feedback/subscription',
                        method: 'POST',
                        data: {
                            tid,
                            subscribe: false,
                            openid,
                        },
                    });
                    if (response.EPF_code && response.EPF_code !== 200) {
                        failCount += 1;
                    } else {
                        successTids.push(tid);
                    }
                } catch {
                    failCount += 1;
                }
            }

            return { successTids, failCount };
        },
        [messageApi, user?.openid]
    );

    const runBatchUnsubscribe = useCallback(
        (tids: number[], confirmKey: string) => {
            if (tids.length === 0) return;

            modal.confirm({
                title: gLang(confirmKey).replace('{count}', String(tids.length)),
                okText: gLang('feedback.batchUnsubscribe'),
                cancelText: gLang('feedback.cancel'),
                okButtonProps: { danger: true },
                onOk: async () => {
                    setIsUnsubscribing(true);
                    const hide = messageApi.loading(gLang('feedback.unsubscribing'), 0);
                    try {
                        const { successTids, failCount } = await unsubscribeTids(tids);
                        removeFromLocalList(successTids);

                        if (failCount === 0) {
                            messageApi.success(
                                gLang('feedback.batchUnsubscribeSuccess').replace(
                                    '{count}',
                                    String(successTids.length)
                                )
                            );
                        } else if (successTids.length > 0) {
                            messageApi.warning(
                                gLang('feedback.batchUnsubscribePartial')
                                    .replace('{success}', String(successTids.length))
                                    .replace('{fail}', String(failCount))
                            );
                        } else {
                            messageApi.error(gLang('feedback.subscriptionUpdateFailed'));
                        }

                        if (successTids.length > 0 && selectedTids.size === 0) {
                            exitManageMode();
                        }
                    } finally {
                        hide();
                        setIsUnsubscribing(false);
                    }
                },
            });
        },
        [exitManageMode, messageApi, modal, removeFromLocalList, selectedTids.size, unsubscribeTids]
    );

    const handleBatchUnsubscribeSelected = () => {
        runBatchUnsubscribe([...selectedTids], 'feedback.batchUnsubscribeConfirm');
    };

    const handleUnsubscribeCompleted = () => {
        const tids = completedSubscriptions.map(item => item.tid);
        if (tids.length === 0) {
            messageApi.info(gLang('feedback.noCompletedSubscriptions'));
            return;
        }
        runBatchUnsubscribe(tids, 'feedback.unsubscribeCompletedConfirm');
    };

    const statusSegmentedValue = Array.isArray(filterStatus) ? '' : (filterStatus ?? '');

    const orderSegmentedOptions =
        sortBy === 'heat'
            ? [
                  { label: gLang('feedback.sortHighToLow'), value: 'desc' },
                  { label: gLang('feedback.sortLowToHigh'), value: 'asc' },
              ]
            : [
                  { label: gLang('feedback.sortNewToOld'), value: 'desc' },
                  { label: gLang('feedback.sortOldToNew'), value: 'asc' },
              ];

    const renderMobileFilterFields = () => (
        <Space direction="vertical" style={{ width: '100%' }} size="large">
            <FilterField label={gLang('feedback.filterType')} block>
                <Segmented
                    options={[
                        { label: gLang('feedback.typeAll'), value: '' },
                        { label: gLang('feedback.typeSuggestion'), value: 'SUGGESTION' },
                        { label: gLang('feedback.typeBug'), value: 'BUG' },
                    ]}
                    value={filterType ?? ''}
                    onChange={v => setFilterType(v === '' ? undefined : String(v))}
                    block
                />
            </FilterField>

            <FilterField label={gLang('feedback.filterStatus')} block>
                <Segmented
                    options={[
                        { label: gLang('feedback.allStatus'), value: '' },
                        { label: gLang('feedback.status.open'), value: 'open' },
                        { label: gLang('feedback.status.closed'), value: 'closed' },
                        { label: gLang('feedback.status.ended'), value: 'ended' },
                    ]}
                    value={statusSegmentedValue}
                    onChange={v => setFilterStatus(v === '' ? undefined : String(v))}
                    block
                />
            </FilterField>

            <FilterField label={gLang('feedback.sortOrder')} block>
                <Segmented
                    options={[
                        { label: gLang('feedback.sortCreateTime'), value: 'createTime' },
                        { label: gLang('feedback.sortLastReplyTime'), value: 'lastReplyTime' },
                        { label: gLang('feedback.sortHeat'), value: 'heat' },
                        { label: gLang('feedback.sortCompleteTime'), value: 'completeTime' },
                    ]}
                    value={sortBy}
                    onChange={v => setSortBy(v as typeof sortBy)}
                    block
                />
            </FilterField>

            <FilterField label={gLang('feedback.sortDirection')} block>
                <Segmented
                    key={sortBy}
                    options={orderSegmentedOptions}
                    value={order}
                    onChange={v => setOrder(v as typeof order)}
                    block
                />
            </FilterField>

            <FilterField label={gLang('feedback.tag')} block>
                <FeedbackTagSelect
                    scope="PUBLIC"
                    value={publicTagIds ?? []}
                    onChange={value => setPublicTagIds(value.length > 0 ? value : undefined)}
                    placeholder={gLang('feedback.filterPublicTagPlaceholder')}
                    style={{ width: '100%' }}
                />
            </FilterField>
        </Space>
    );

    const renderDesktopFilterFields = () => (
        <div
            style={{
                display: 'flex',
                gap: 16,
                alignItems: 'center',
                flexWrap: 'wrap',
            }}
        >
            <FilterField label={gLang('feedback.filterType')}>
                <Segmented
                    options={[
                        { label: gLang('feedback.typeAll'), value: '' },
                        { label: gLang('feedback.typeSuggestion'), value: 'SUGGESTION' },
                        { label: gLang('feedback.typeBug'), value: 'BUG' },
                    ]}
                    value={filterType ?? ''}
                    onChange={v => setFilterType(v === '' ? undefined : String(v))}
                    size="small"
                />
            </FilterField>

            <FilterField label={gLang('feedback.filterStatus')}>
                <Segmented
                    options={[
                        { label: gLang('feedback.allStatus'), value: '' },
                        { label: gLang('feedback.status.open'), value: 'open' },
                        { label: gLang('feedback.status.closed'), value: 'closed' },
                        { label: gLang('feedback.status.ended'), value: 'ended' },
                    ]}
                    value={statusSegmentedValue}
                    onChange={v => setFilterStatus(v === '' ? undefined : String(v))}
                    size="small"
                />
            </FilterField>

            <FilterField label={gLang('feedback.tag')}>
                <FeedbackTagSelect
                    scope="PUBLIC"
                    value={publicTagIds ?? []}
                    onChange={value => setPublicTagIds(value.length > 0 ? value : undefined)}
                    placeholder={gLang('feedback.publicTagPlaceholder')}
                    style={{ width: 220 }}
                />
            </FilterField>

            <div
                style={{
                    width: 1,
                    height: 24,
                    background: getThemeColor({ light: '#e8e8e8', dark: '#303030' }),
                }}
            />

            <FilterField label={gLang('feedback.sortBy')}>
                <Segmented
                    options={[
                        { label: gLang('feedback.sortCreateTime'), value: 'createTime' },
                        { label: gLang('feedback.sortLastReplyTime'), value: 'lastReplyTime' },
                        { label: gLang('feedback.sortHeat'), value: 'heat' },
                        { label: gLang('feedback.sortCompleteTime'), value: 'completeTime' },
                    ]}
                    value={sortBy}
                    onChange={v => setSortBy(v as typeof sortBy)}
                    size="small"
                />
            </FilterField>

            <Segmented
                key={sortBy}
                options={orderSegmentedOptions}
                value={order}
                onChange={v => setOrder(v as typeof order)}
                size="small"
            />
        </div>
    );

    const { style: animationStyle } = useEnterAnimation('feedbackSubscriptions');
    let cardIndex = 0;

    return (
        <PageShell variant="standard">
            <div style={animationStyle(cardIndex++)}>
                <PageHeader
                    variant="section"
                    title={gLang('feedback.mySubscriptions')}
                    description={gLang('feedback.mySubscriptionsDescription')}
                />
            </div>

            <Space direction="vertical" style={{ width: '100%' }} size="large">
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
                            {isMobile ? (
                                <>
                                    <Input
                                        placeholder={gLang('feedback.searchPlaceholder')}
                                        prefix={<SearchOutlined />}
                                        value={searchValue}
                                        onChange={e => setSearchValue(e.target.value)}
                                        style={{ width: '100%' }}
                                        allowClear
                                        size="large"
                                    />
                                    <Button
                                        icon={<FilterOutlined />}
                                        onClick={() => setFilterDrawerOpen(true)}
                                        block
                                        style={{ height: 40, borderStyle: 'dashed' }}
                                    >
                                        {gLang('feedback.filterOptions')}
                                        {activeFilterCount > 0 && (
                                            <Tag color="blue" style={{ marginLeft: 8 }}>
                                                {activeFilterCount}
                                            </Tag>
                                        )}
                                    </Button>
                                    <Button
                                        icon={<SettingOutlined />}
                                        onClick={() => setSettingsModalOpen(true)}
                                        block
                                        size="large"
                                    >
                                        {gLang('feedback.settings')}
                                    </Button>
                                </>
                            ) : (
                                <Space
                                    style={{ width: '100%', justifyContent: 'space-between' }}
                                    wrap
                                >
                                    <Input
                                        placeholder={gLang('feedback.searchPlaceholder')}
                                        prefix={<SearchOutlined />}
                                        value={searchValue}
                                        onChange={e => setSearchValue(e.target.value)}
                                        style={{ maxWidth: 400, flex: '0 0 auto' }}
                                        allowClear
                                        size="large"
                                    />
                                    <Button
                                        icon={<SettingOutlined />}
                                        onClick={() => setSettingsModalOpen(true)}
                                        size="large"
                                    >
                                        {gLang('feedback.settings')}
                                    </Button>
                                </Space>
                            )}

                            {isMobile && (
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
                                    {renderMobileFilterFields()}
                                    <Space style={{ width: '100%', marginTop: 16 }}>
                                        <Button
                                            onClick={() => {
                                                resetFilters();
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
                                </ResponsiveDrawer>
                            )}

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
                                    {renderDesktopFilterFields()}
                                </div>
                            )}
                        </Space>
                    </Card>
                </div>

                {isSpinning ? (
                    <Skeleton active paragraph={{ rows: 3 }} title={false} />
                ) : ticketList && ticketList.length > 0 ? (
                    <>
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
                            <Flex vertical gap={manageMode ? 12 : 0} style={{ width: '100%' }}>
                                <Flex
                                    justify="space-between"
                                    align="center"
                                    gap={8}
                                    wrap="wrap"
                                    style={{ width: '100%' }}
                                >
                                    <Button
                                        type={manageMode ? 'primary' : 'default'}
                                        onClick={() => {
                                            if (manageMode) exitManageMode();
                                            else setManageMode(true);
                                        }}
                                        disabled={isUnsubscribing}
                                        size={isMobile ? 'middle' : 'large'}
                                    >
                                        {manageMode
                                            ? gLang('feedback.doneManaging')
                                            : gLang('feedback.manageSubscriptions')}
                                    </Button>
                                    <Button
                                        danger
                                        type="dashed"
                                        icon={<DeleteOutlined />}
                                        loading={isUnsubscribing}
                                        disabled={completedSubscriptions.length === 0}
                                        onClick={handleUnsubscribeCompleted}
                                        size={isMobile ? 'middle' : 'large'}
                                        style={{ flexShrink: 0 }}
                                    >
                                        {gLang('feedback.unsubscribeCompleted')}
                                        {completedSubscriptions.length > 0
                                            ? ` (${completedSubscriptions.length})`
                                            : ''}
                                    </Button>
                                </Flex>
                                {manageMode && (
                                    <>
                                        <Divider style={{ margin: 0 }} />
                                        <Flex vertical gap={10} style={{ width: '100%' }}>
                                            <Checkbox
                                                indeterminate={isCurrentSelectionIndeterminate}
                                                checked={isAllCurrentSelected}
                                                onChange={e =>
                                                    toggleSelectAllCurrent(e.target.checked)
                                                }
                                                disabled={isUnsubscribing}
                                            >
                                                {gLang('feedback.selectAllCurrent')}
                                            </Checkbox>
                                            {selectedTids.size > 0 && (
                                                <Flex gap={8} wrap="wrap" style={{ width: '100%' }}>
                                                    <Button
                                                        danger
                                                        icon={<DeleteOutlined />}
                                                        loading={isUnsubscribing}
                                                        onClick={handleBatchUnsubscribeSelected}
                                                        block={isMobile}
                                                        style={
                                                            isMobile
                                                                ? undefined
                                                                : { flex: '0 0 auto' }
                                                        }
                                                    >
                                                        {gLang('feedback.batchUnsubscribe')} (
                                                        {selectedTids.size})
                                                    </Button>
                                                    <Button
                                                        type="link"
                                                        onClick={() => setSelectedTids(new Set())}
                                                        disabled={isUnsubscribing}
                                                        style={
                                                            isMobile
                                                                ? { paddingInline: 0 }
                                                                : undefined
                                                        }
                                                    >
                                                        {gLang('feedback.clearSelection')}
                                                    </Button>
                                                </Flex>
                                            )}
                                        </Flex>
                                    </>
                                )}
                            </Flex>
                        </Card>
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 12,
                                ...animationStyle(cardIndex++),
                            }}
                        >
                            {ticketList.map(ticket => (
                                <div key={ticket.tid}>
                                    <FeedbackListItem
                                        ticket={ticket}
                                        to={`/feedback/${ticket.tid}`}
                                        selectable={manageMode}
                                        selected={selectedTids.has(ticket.tid)}
                                        onSelectChange={checked =>
                                            toggleSelectTid(ticket.tid, checked)
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <div>
                        <Card
                            style={{
                                borderRadius: 12,
                                textAlign: 'center',
                                padding: '80px 20px',
                                background: getThemeColor({
                                    light: '#fafafa',
                                    dark: '#1a1a1a',
                                }),
                                border: `1px dashed ${getThemeColor({
                                    light: '#d9d9d9',
                                    dark: '#434343',
                                })}`,
                            }}
                        >
                            <div style={{ fontSize: 64, marginBottom: 24, opacity: 0.5 }}>
                                <BellOutlined />
                            </div>
                            <Text
                                style={{
                                    fontSize: 'var(--ec-font-md)',
                                    color: getThemeColor({
                                        light: '#8c8c8c',
                                        dark: '#8c8c8c',
                                    }),
                                }}
                            >
                                {hasActiveFilters
                                    ? gLang('feedback.noFeedback')
                                    : gLang('feedback.noSubscriptions')}
                            </Text>
                            {!hasActiveFilters && (
                                <div style={{ marginTop: 16 }}>
                                    <Text
                                        type="secondary"
                                        style={{ fontSize: 'var(--ec-font-sm)' }}
                                    >
                                        {gLang('feedback.noSubscriptionsHint')}
                                    </Text>
                                </div>
                            )}
                        </Card>
                    </div>
                )}
            </Space>

            <FeedbackSettingsModal
                open={settingsModalOpen}
                onClose={() => setSettingsModalOpen(false)}
            />
        </PageShell>
    );
};

export default FeedbackSubscriptions;
