import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    App,
    Alert,
    Button,
    Card,
    Empty,
    Flex,
    Input,
    Pagination,
    Popconfirm,
    Progress,
    Segmented,
    Space,
    Spin,
    Statistic,
    Tag,
    Tooltip,
    Typography,
} from 'antd';
import {
    BarChartOutlined,
    EditOutlined,
    EyeOutlined,
    PlusOutlined,
    StopOutlined,
    TeamOutlined,
    ThunderboltOutlined,
} from '@ant-design/icons';
import { Line } from '@ant-design/plots';
import { useNavigate } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import { useTheme } from '@common/contexts/ThemeContext';
import { gLang } from '@common/language';
import { AdminPage } from '@common/components/PageLayout';
import {
    PollAdminAnalytics,
    PollAdminDetail,
    PollStatus,
    PollSummary,
} from '@ecuc/shared/types/poll.types';
import PollConfigurationModal from './PollConfigurationModal';
import './PollManage.css';

type StatusFilter = 'ALL' | PollStatus;

const dateFormatter = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' });

const PollManage: React.FC = () => {
    const navigate = useNavigate();
    const { isDark } = useTheme();
    const [list, setList] = useState<PollSummary[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [keyword, setKeyword] = useState('');
    const [searchKeyword, setSearchKeyword] = useState('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
    const [loading, setLoading] = useState(false);
    const [editingTid, setEditingTid] = useState<number | null>(null);
    const [selectedTid, setSelectedTid] = useState<number | null>(null);
    const [selectedDetail, setSelectedDetail] = useState<PollAdminDetail | null>(null);
    const [analytics, setAnalytics] = useState<PollAdminAnalytics | null>(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(false);
    const { message: messageApi } = App.useApp();
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const analyticsRequestRef = useRef(0);
    const pageSize = 20;

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const result = await fetchData<{ list: PollSummary[]; total: number }>({
                url: '/feedback/poll/admin',
                method: 'GET',
                data: {
                    page,
                    pageSize,
                    keyword: searchKeyword.trim() || undefined,
                    status: statusFilter === 'ALL' ? undefined : statusFilter,
                },
            });
            const nextList = result.list ?? [];
            setList(nextList);
            setTotal(result.total ?? 0);
            setSelectedTid(current =>
                current != null && nextList.some(poll => poll.feedbackTid === current)
                    ? current
                    : (nextList[0]?.feedbackTid ?? null)
            );
        } finally {
            setLoading(false);
        }
    }, [page, searchKeyword, statusFilter]);

    const loadAnalytics = useCallback(
        async (tid: number) => {
            const requestId = analyticsRequestRef.current + 1;
            analyticsRequestRef.current = requestId;
            setAnalyticsLoading(true);
            try {
                const [detail, nextAnalytics] = await Promise.all([
                    fetchData<PollAdminDetail>({
                        url: `/feedback/poll/${tid}/admin`,
                        method: 'GET',
                    }),
                    fetchData<PollAdminAnalytics>({
                        url: `/feedback/poll/${tid}/admin/analytics`,
                        method: 'GET',
                    }),
                ]);
                if (analyticsRequestRef.current === requestId) {
                    setSelectedDetail(detail);
                    setAnalytics(nextAnalytics);
                }
            } catch {
                if (analyticsRequestRef.current === requestId) {
                    setSelectedDetail(null);
                    setAnalytics(null);
                    messageApi.error(gLang('poll.admin.analyticsLoadFailed'));
                }
            } finally {
                if (analyticsRequestRef.current === requestId) setAnalyticsLoading(false);
            }
        },
        [messageApi]
    );

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (selectedTid == null) {
            setSelectedDetail(null);
            setAnalytics(null);
            return;
        }
        void loadAnalytics(selectedTid);
    }, [loadAnalytics, selectedTid]);

    useEffect(() => {
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = setTimeout(() => {
            searchDebounceRef.current = null;
            setPage(1);
            setSearchKeyword(keyword);
        }, 300);
        return () => {
            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        };
    }, [keyword]);

    const endPoll = async (tid: number) => {
        await fetchData({ url: `/feedback/poll/${tid}/end`, method: 'POST' });
        messageApi.success(gLang('poll.admin.actionDone'));
        await Promise.all([load(), loadAnalytics(tid)]);
    };

    const openFeedback = (tid: number) => navigate(`/ticket/operate/backToMy/${tid}`);
    const selectedPoll = list.find(poll => poll.feedbackTid === selectedTid) ?? null;
    const trendData = (analytics?.timeline ?? []).map(point => ({
        date: dateFormatter.format(new Date(`${point.date}T00:00:00`)),
        participants: point.participantCount,
    }));

    const renderPoll = (poll: PollSummary) => {
        const isVoting = poll.status === 'VOTING';
        const selected = poll.feedbackTid === selectedTid;
        return (
            <div
                key={poll.feedbackTid}
                className={`poll-manage-list-card${selected ? ' is-selected' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                onClick={() => setSelectedTid(poll.feedbackTid)}
                onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedTid(poll.feedbackTid);
                    }
                }}
            >
                <Flex vertical gap={10}>
                    <Flex gap={8} wrap="wrap" align="center">
                        <Tag color={isVoting ? 'processing' : 'default'} style={{ margin: 0 }}>
                            {gLang(`poll.status.${poll.status}`)}
                        </Tag>
                        <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                            TID #{poll.feedbackTid}
                        </Typography.Text>
                    </Flex>
                    <Typography.Text
                        strong
                        ellipsis={{ tooltip: poll.title || gLang('poll.admin.untitled') }}
                    >
                        {poll.title || gLang('poll.admin.untitled')}
                    </Typography.Text>
                    <Flex gap={8} wrap="wrap" align="center" justify="space-between">
                        <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-sm)' }}>
                            {gLang('poll.participants', { count: poll.participantCount })}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-sm)' }}>
                            {poll.endsAt
                                ? gLang('poll.endsAt', {
                                      time: new Date(poll.endsAt).toLocaleString(),
                                  })
                                : gLang('poll.admin.noDeadline')}
                        </Typography.Text>
                    </Flex>
                </Flex>
            </div>
        );
    };

    const renderAnalytics = () => {
        if (!selectedPoll) {
            return <Empty description={gLang('poll.admin.analyticsEmpty')} />;
        }
        const isVoting = selectedPoll.status === 'VOTING';
        const selectionCount = analytics?.selectionCount ?? 0;
        return (
            <Spin spinning={analyticsLoading}>
                <Flex vertical gap={16}>
                    <Flex
                        className="poll-manage-analytics-head"
                        gap={12}
                        wrap="wrap"
                        justify="space-between"
                    >
                        <div className="poll-manage-title-wrap">
                            <Flex gap={8} wrap="wrap" align="center">
                                <Typography.Title level={4} style={{ margin: 0 }}>
                                    {selectedPoll.title || gLang('poll.admin.untitled')}
                                </Typography.Title>
                                <Tag color={isVoting ? 'processing' : 'default'}>
                                    {gLang(`poll.status.${selectedPoll.status}`)}
                                </Tag>
                            </Flex>
                            <Typography.Text type="secondary">
                                TID #{selectedPoll.feedbackTid}
                                {selectedPoll.endsAt
                                    ? ` · ${gLang('poll.endsAt', {
                                          time: new Date(selectedPoll.endsAt).toLocaleString(),
                                      })}`
                                    : ` · ${gLang('poll.admin.noDeadline')}`}
                            </Typography.Text>
                        </div>
                        <Space wrap>
                            <Button
                                icon={<EyeOutlined />}
                                onClick={() => openFeedback(selectedPoll.feedbackTid)}
                            >
                                {gLang('poll.admin.openFeedback')}
                            </Button>
                            <Button
                                icon={<EditOutlined />}
                                onClick={() => setEditingTid(selectedPoll.feedbackTid)}
                            >
                                {gLang('poll.admin.configurationTitle')}
                            </Button>
                            {isVoting && (
                                <Popconfirm
                                    title={gLang('poll.admin.endConfirm')}
                                    description={gLang('poll.admin.endConfirmHint')}
                                    onConfirm={() => void endPoll(selectedPoll.feedbackTid)}
                                    okButtonProps={{ danger: true }}
                                >
                                    <Button danger icon={<StopOutlined />}>
                                        {gLang('poll.admin.end')}
                                    </Button>
                                </Popconfirm>
                            )}
                        </Space>
                    </Flex>

                    <div className="poll-manage-stat-grid">
                        <Card size="small">
                            <Statistic
                                title={gLang('poll.admin.participants')}
                                value={analytics?.participantCount ?? selectedPoll.participantCount}
                                prefix={<TeamOutlined />}
                            />
                        </Card>
                        <Card size="small">
                            <Statistic
                                title={gLang('poll.admin.selections')}
                                value={analytics?.selectionCount ?? 0}
                                prefix={<BarChartOutlined />}
                            />
                        </Card>
                        <Card size="small">
                            <Statistic
                                title={gLang('poll.admin.weightedVotes')}
                                value={analytics?.weightedVoteCount ?? 0}
                                precision={2}
                                prefix={<ThunderboltOutlined />}
                            />
                        </Card>
                    </div>

                    <div className="poll-manage-chart-grid">
                        <Card
                            size="small"
                            title={gLang('poll.admin.voteTrend')}
                            extra={
                                <Tooltip title={gLang('poll.admin.voteTrendHint')}>
                                    <Typography.Text type="secondary">
                                        {gLang('poll.admin.daily')}
                                    </Typography.Text>
                                </Tooltip>
                            }
                        >
                            {trendData.length ? (
                                <Line
                                    height={248}
                                    data={trendData}
                                    xField="date"
                                    yField="participants"
                                    theme={isDark ? 'classicDark' : 'classic'}
                                    color="#1677ff"
                                    point={{ size: 4, shape: 'circle' }}
                                    tooltip={{ title: 'date' }}
                                    axis={{ y: { title: gLang('poll.admin.participants') } }}
                                    animation={false}
                                />
                            ) : (
                                <Empty
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                    description={gLang('poll.admin.noVoteData')}
                                />
                            )}
                        </Card>
                        <Card size="small" title={gLang('poll.admin.voteDistribution')}>
                            {selectedDetail?.options?.length ? (
                                <Flex vertical gap={16}>
                                    {selectedDetail.options.map(option => {
                                        const rawCount = option.rawVoteCount ?? 0;
                                        const percent = selectionCount
                                            ? Math.round((rawCount / selectionCount) * 10000) / 100
                                            : 0;
                                        return (
                                            <div key={option.id}>
                                                <Flex justify="space-between" gap={12}>
                                                    <Typography.Text
                                                        ellipsis={{ tooltip: option.title }}
                                                    >
                                                        {option.title}
                                                    </Typography.Text>
                                                    <Typography.Text type="secondary">
                                                        {gLang('poll.admin.voteCount', {
                                                            count: rawCount,
                                                        })}{' '}
                                                        · {percent}%
                                                    </Typography.Text>
                                                </Flex>
                                                <Progress
                                                    percent={percent}
                                                    showInfo={false}
                                                    size="small"
                                                />
                                            </div>
                                        );
                                    })}
                                </Flex>
                            ) : (
                                <Empty
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                    description={gLang('poll.admin.noVoteData')}
                                />
                            )}
                        </Card>
                    </div>
                </Flex>
            </Spin>
        );
    };

    return (
        <AdminPage
            variant="wide"
            title={gLang('poll.admin.title')}
            description={gLang('poll.admin.pageHint')}
            actions={
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => navigate('/feedback')}
                >
                    {gLang('poll.admin.goStartPoll')}
                </Button>
            }
        >
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Alert
                    type="info"
                    showIcon
                    message={gLang('poll.admin.workflowTitle')}
                    description={gLang('poll.admin.workflowDesc')}
                />

                <Flex gap={8} wrap="wrap" align="center" justify="space-between">
                    <Segmented
                        value={statusFilter}
                        onChange={value => {
                            setPage(1);
                            setStatusFilter(value as StatusFilter);
                        }}
                        options={[
                            { value: 'ALL', label: gLang('poll.admin.filterAll') },
                            { value: 'VOTING', label: gLang('poll.admin.votingSection') },
                            { value: 'ENDED', label: gLang('poll.admin.endedSection') },
                        ]}
                    />
                    <Input.Search
                        allowClear
                        value={keyword}
                        placeholder={gLang('poll.admin.searchPlaceholder')}
                        onChange={event => setKeyword(event.target.value)}
                        onSearch={value => {
                            setPage(1);
                            setSearchKeyword(value);
                        }}
                        style={{ width: '100%', maxWidth: 280 }}
                    />
                </Flex>

                <Spin spinning={loading}>
                    {list.length === 0 ? (
                        <Empty
                            description={
                                searchKeyword.trim() || statusFilter !== 'ALL'
                                    ? gLang('poll.admin.emptyFilter')
                                    : gLang('poll.admin.emptyAttached')
                            }
                        >
                            {statusFilter === 'ALL' && !searchKeyword.trim() && (
                                <Button type="primary" onClick={() => navigate('/feedback')}>
                                    {gLang('poll.admin.goToFeedback')}
                                </Button>
                            )}
                        </Empty>
                    ) : (
                        <div className="poll-manage-workspace">
                            <div className="poll-manage-list-panel">{list.map(renderPoll)}</div>
                            <div className="poll-manage-analytics-panel">{renderAnalytics()}</div>
                        </div>
                    )}
                </Spin>

                {total > pageSize && (
                    <Pagination
                        current={page}
                        pageSize={pageSize}
                        total={total}
                        showSizeChanger={false}
                        onChange={setPage}
                    />
                )}
                {editingTid != null && (
                    <PollConfigurationModal
                        open
                        tid={editingTid}
                        existing
                        onClose={() => setEditingTid(null)}
                        onSaved={() => {
                            void load();
                            void loadAnalytics(editingTid);
                        }}
                    />
                )}
            </Space>
        </AdminPage>
    );
};

export default PollManage;
