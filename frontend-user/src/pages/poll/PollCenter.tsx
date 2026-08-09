import React, { useCallback, useEffect, useState } from 'react';
import { Empty, Flex, Pagination, Segmented, Skeleton, Space, Tag, Typography } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, RightOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    PageGuideCard,
    PageGuideSteps,
    PageHeader,
    PageShell,
} from '@common/components/PageLayout';
import { PollStatus, PollSummary } from '@ecuc/shared/types/poll.types';
import usePageTitle from '@common/hooks/usePageTitle';
import useIsPC from '@common/hooks/useIsPC';

type StatusFilter = 'ALL' | PollStatus;

const PAGE_SIZE = 20;

const PollCenter: React.FC = () => {
    usePageTitle();
    const navigate = useNavigate();
    const isPC = useIsPC();
    const [list, setList] = useState<PollSummary[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
    const [loading, setLoading] = useState(true);

    const guideSteps = [
        {
            title: gLang('poll.centerGuideUnderstandTitle'),
            description: gLang('poll.centerGuideUnderstandDesc'),
        },
        {
            title: gLang('poll.centerGuideVoteTitle'),
            description: gLang('poll.centerGuideVoteDesc'),
        },
        {
            title: gLang('poll.centerGuideTrackTitle'),
            description: gLang('poll.centerGuideTrackDesc'),
        },
    ];

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const result = await fetchData<{ list: PollSummary[]; total: number }>({
                url: '/feedback/poll',
                method: 'GET',
                data: {
                    page,
                    pageSize: PAGE_SIZE,
                    status: statusFilter === 'ALL' ? undefined : statusFilter,
                },
            });
            setList(result.list ?? []);
            setTotal(result.total ?? 0);
        } finally {
            setLoading(false);
        }
    }, [page, statusFilter]);

    useEffect(() => {
        void load();
    }, [load]);

    const renderPoll = (poll: PollSummary) => {
        const isVoting = poll.status === 'VOTING';
        return (
            <Link
                key={poll.feedbackTid}
                to={`/feedback/${poll.feedbackTid}`}
                style={{
                    width: '100%',
                    display: 'block',
                    textAlign: 'left',
                    padding: isPC ? '14px 16px' : '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--ant-color-border-secondary)',
                    background: 'var(--ant-color-bg-container)',
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                    color: 'inherit',
                    textDecoration: 'none',
                }}
            >
                <Flex gap={isPC ? 12 : 8} align="flex-start">
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <Flex gap={6} wrap="wrap" align="center" style={{ marginBottom: 4 }}>
                            <Tag color={isVoting ? 'processing' : 'default'} style={{ margin: 0 }}>
                                {gLang(`poll.status.${poll.status}`)}
                            </Tag>
                            <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                                #{poll.feedbackTid}
                            </Typography.Text>
                        </Flex>

                        <Typography.Text
                            strong
                            style={{
                                fontSize: isPC ? 16 : 15,
                                lineHeight: 1.4,
                                wordBreak: 'break-word',
                                display: 'block',
                            }}
                        >
                            {poll.title}
                        </Typography.Text>

                        {poll.content ? (
                            <Typography.Paragraph
                                type="secondary"
                                ellipsis={{ rows: isPC ? 2 : 1 }}
                                style={{
                                    margin: '4px 0 0',
                                    fontSize: 'var(--ec-font-sm)',
                                    lineHeight: 1.45,
                                }}
                            >
                                {poll.content}
                            </Typography.Paragraph>
                        ) : null}

                        <Flex
                            gap={isPC ? 12 : 8}
                            wrap="wrap"
                            align="center"
                            style={{ marginTop: isPC ? 8 : 6 }}
                        >
                            <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                                <CheckCircleOutlined style={{ marginRight: 4 }} />
                                {gLang('poll.participantsShort', {
                                    count: poll.participantCount,
                                })}
                            </Typography.Text>
                            {poll.endsAt ? (
                                <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                                    <ClockCircleOutlined style={{ marginRight: 4 }} />
                                    {new Date(poll.endsAt).toLocaleString()}
                                </Typography.Text>
                            ) : null}
                        </Flex>
                    </div>
                    <RightOutlined
                        style={{
                            color: 'var(--ant-color-text-quaternary)',
                            fontSize: 'var(--ec-font-xs)',
                            marginTop: 4,
                            flexShrink: 0,
                        }}
                    />
                </Flex>
            </Link>
        );
    };

    return (
        <PageShell variant="standard">
            <PageHeader variant="center" title={gLang('poll.title')} />
            <Space direction="vertical" size={isPC ? 16 : 12} style={{ width: '100%' }}>
                <PageGuideCard>
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                        <Typography.Text
                            type="secondary"
                            style={{ display: 'block', lineHeight: 1.7 }}
                        >
                            {gLang('poll.centerGuideDesc')}
                        </Typography.Text>

                        <PageGuideSteps items={guideSteps} />

                        <Typography.Text type="secondary" style={{ lineHeight: 1.7 }}>
                            <Typography.Text strong>
                                {gLang('poll.centerGuideDecisionTitle')}
                            </Typography.Text>{' '}
                            {gLang('poll.centerGuideDecisionDesc')}
                        </Typography.Text>
                    </Space>
                </PageGuideCard>

                <Segmented
                    block
                    size={isPC ? 'large' : 'middle'}
                    value="poll"
                    options={[
                        {
                            label: `✅ ${gLang('feedback.tabRecentlySolved')}`,
                            value: 'recentlySolved',
                        },
                        { label: `🔥 ${gLang('feedback.tabHotChat')}`, value: 'hotChat' },
                        { label: `📊 ${gLang('poll.tab')}`, value: 'poll' },
                    ]}
                    onChange={value => {
                        if (value !== 'poll') navigate('/feedback');
                    }}
                />

                <Segmented
                    block={!isPC}
                    value={statusFilter}
                    onChange={value => {
                        setPage(1);
                        setStatusFilter(value as StatusFilter);
                    }}
                    options={[
                        { value: 'ALL', label: gLang('poll.filterAll') },
                        { value: 'VOTING', label: gLang('poll.votingSection') },
                        { value: 'ENDED', label: gLang('poll.endedSection') },
                    ]}
                />

                {loading ? (
                    // 加载态：渲染贴近投票卡片结构的骨架屏
                    <Space direction="vertical" size={isPC ? 10 : 8} style={{ width: '100%' }}>
                        {[0, 1, 2].map(index => (
                            <Skeleton
                                key={index}
                                active
                                title={{ width: '40%' }}
                                paragraph={{ rows: 2 }}
                            />
                        ))}
                    </Space>
                ) : list.length === 0 ? (
                    <Empty
                        description={
                            statusFilter === 'ALL' ? gLang('poll.empty') : gLang('poll.emptyFilter')
                        }
                    />
                ) : (
                    <Space direction="vertical" size={isPC ? 10 : 8} style={{ width: '100%' }}>
                        {list.map(renderPoll)}
                    </Space>
                )}

                {total > PAGE_SIZE && (
                    <Flex justify="center">
                        <Pagination
                            current={page}
                            pageSize={PAGE_SIZE}
                            total={total}
                            showSizeChanger={false}
                            simple={!isPC}
                            onChange={setPage}
                        />
                    </Flex>
                )}
            </Space>
        </PageShell>
    );
};

export default PollCenter;
