import {
    Button,
    Card,
    DatePicker,
    Empty,
    Grid,
    List,
    Rate,
    Space,
    Spin,
    Statistic,
    Table,
    Typography,
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchData } from '@common/axiosConfig';
import { AdminPage } from '@common/components/PageLayout';
import { gLang } from '@common/language';
import TicketDetailModal from './ticket-operate/components/openid-panel/TicketDetailModal';
import type { Ticket } from '@ecuc/shared/types/ticket.types';
import type {
    TicketRatingDto,
    TicketRatingSummaryDto,
} from '@ecuc/shared/types/ticket-service.types';
import './TicketRatingSummary.css';

type DateRange = [Dayjs, Dayjs];

const DEFAULT_RANGE: DateRange = [dayjs().subtract(29, 'day'), dayjs()];

const RatingRecordList: React.FC<{
    ratings: TicketRatingDto[];
    onPreviewTicket: (tid: number) => void;
}> = ({ ratings, onPreviewTicket }) => (
    <List
        className="ticket-rating-summary__records"
        dataSource={ratings}
        locale={{
            emptyText: (
                <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={gLang('ticketRating.recordsEmpty')}
                />
            ),
        }}
        renderItem={rating => (
            <List.Item key={rating.id}>
                <div className="ticket-rating-summary__record">
                    <div className="ticket-rating-summary__record-heading">
                        <Rate disabled value={rating.score} />
                        <Button type="link" onClick={() => onPreviewTicket(rating.tid)}>
                            {gLang('ticketRating.ticketNumber', { tid: rating.tid })}
                        </Button>
                        <Typography.Text type="secondary">
                            {dayjs(rating.ratedAt).format('YYYY-MM-DD HH:mm')}
                        </Typography.Text>
                    </div>
                    <Typography.Text type="secondary">
                        {gLang('ticketRating.ratingReason')}
                    </Typography.Text>
                    <Typography.Paragraph className="ticket-rating-summary__comment">
                        {rating.comment || gLang('ticketRating.noReason')}
                    </Typography.Paragraph>
                </div>
            </List.Item>
        )}
    />
);

const TicketRatingSummary: React.FC = () => {
    const screens = Grid.useBreakpoint();
    const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);
    const [summary, setSummary] = useState<TicketRatingSummaryDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [expandedAdvisorKeys, setExpandedAdvisorKeys] = useState<React.Key[]>([]);
    const [previewTid, setPreviewTid] = useState<number | null>(null);
    const [previewTicket, setPreviewTicket] = useState<Ticket | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    const loadSummary = useCallback(async (nextRange: DateRange) => {
        setLoading(true);
        try {
            const response = await fetchData<TicketRatingSummaryDto>({
                url: '/ticket-rating/admin/summary',
                method: 'GET',
                data: {
                    startDate: nextRange[0].format('YYYY-MM-DD'),
                    endDate: nextRange[1].format('YYYY-MM-DD'),
                },
            });
            setSummary(response);
            setExpandedAdvisorKeys([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadSummary(range);
    }, [loadSummary, range]);

    const ratingsByAdvisor = useMemo(() => {
        const grouped = new Map<string, TicketRatingDto[]>();
        (summary?.ratings || []).forEach(rating => {
            const ratings = grouped.get(rating.advisorUid) || [];
            ratings.push(rating);
            grouped.set(rating.advisorUid, ratings);
        });
        return grouped;
    }, [summary?.ratings]);

    const getScoreCount = (score: number) =>
        summary?.scoreDistribution.find(item => item.score === score)?.count || 0;

    const toggleAdvisorRatings = (advisorUid: string) => {
        setExpandedAdvisorKeys(keys => (keys.includes(advisorUid) ? [] : [advisorUid]));
    };

    const openTicketPreview = async (tid: number) => {
        setPreviewTid(tid);
        setPreviewTicket(null);
        setPreviewLoading(true);
        try {
            await fetchData<Ticket>({
                url: '/ticket/detail',
                method: 'GET',
                data: { tid },
                setData: setPreviewTicket,
            });
        } finally {
            setPreviewLoading(false);
        }
    };

    const renderRatingSources = (advisorUid: string) => (
        <RatingRecordList
            ratings={ratingsByAdvisor.get(advisorUid) || []}
            onPreviewTicket={openTicketPreview}
        />
    );

    return (
        <AdminPage
            variant="wide"
            title={gLang('ticketRating.title')}
            description={gLang('ticketRating.intro')}
            actions={
                <div className="ticket-rating-summary__filter">
                    <Typography.Text strong>{gLang('ticketRating.range')}</Typography.Text>
                    <DatePicker.RangePicker
                        allowClear={false}
                        value={range}
                        onChange={value => {
                            if (value?.[0] && value[1]) setRange([value[0], value[1]]);
                        }}
                    />
                </div>
            }
        >
            {loading ? (
                <div className="ticket-rating-summary__loading">
                    <Spin />
                </div>
            ) : summary ? (
                <>
                    <div className="ticket-rating-summary__metrics">
                        <Card size="small">
                            <Statistic
                                title={gLang('ticketRating.total')}
                                value={summary.totalRatings}
                                suffix={gLang('ticketRating.countUnit')}
                            />
                        </Card>
                        <Card size="small">
                            <Statistic
                                title={gLang('ticketRating.average')}
                                value={summary.averageScore ?? '-'}
                                precision={summary.averageScore == null ? undefined : 2}
                                suffix={summary.averageScore == null ? undefined : '/ 5'}
                            />
                        </Card>
                    </div>

                    <Card className="ticket-rating-summary__distribution" size="small">
                        <Typography.Text strong>
                            {gLang('ticketRating.distribution')}
                        </Typography.Text>
                        <div className="ticket-rating-summary__distribution-list">
                            {[5, 4, 3, 2, 1].map(score => {
                                const count = getScoreCount(score);
                                const percent = summary.totalRatings
                                    ? Math.round((count / summary.totalRatings) * 100)
                                    : 0;
                                return (
                                    <div
                                        key={score}
                                        className="ticket-rating-summary__distribution-row"
                                    >
                                        <span>{score} ★</span>
                                        <div className="ticket-rating-summary__distribution-bar">
                                            <span style={{ width: `${percent}%` }} />
                                        </div>
                                        <strong>{count}</strong>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>

                    <Card
                        className="ticket-rating-summary__advisor-list"
                        title={gLang('ticketRating.details')}
                    >
                        {summary.advisors.length === 0 ? (
                            <Empty description={gLang('ticketRating.empty')} />
                        ) : screens.md ? (
                            <Table
                                rowKey="advisorUid"
                                pagination={{ pageSize: 20, showSizeChanger: false }}
                                dataSource={summary.advisors}
                                expandable={{
                                    showExpandColumn: false,
                                    expandedRowKeys: expandedAdvisorKeys,
                                    onExpandedRowsChange: keys => setExpandedAdvisorKeys([...keys]),
                                    expandedRowRender: advisor =>
                                        renderRatingSources(advisor.advisorUid),
                                }}
                                columns={[
                                    {
                                        title: gLang('ticketRating.advisorId'),
                                        dataIndex: 'advisorUid',
                                    },
                                    {
                                        title: gLang('ticketRating.ratingCount'),
                                        dataIndex: 'ratingCount',
                                        sorter: (a, b) => a.ratingCount - b.ratingCount,
                                    },
                                    {
                                        title: gLang('ticketRating.average'),
                                        dataIndex: 'averageScore',
                                        defaultSortOrder: 'descend',
                                        sorter: (a, b) => a.averageScore - b.averageScore,
                                        render: (value: number) => (
                                            <Space>
                                                <Rate disabled value={value} allowHalf />
                                                <span>{value.toFixed(2)}</span>
                                            </Space>
                                        ),
                                    },
                                    {
                                        title: gLang('ticketRating.ratingSources'),
                                        key: 'sources',
                                        render: (_value, advisor) => (
                                            <Button
                                                type="link"
                                                onClick={() =>
                                                    toggleAdvisorRatings(advisor.advisorUid)
                                                }
                                            >
                                                {expandedAdvisorKeys.includes(advisor.advisorUid)
                                                    ? gLang('ticketRating.hideRatings')
                                                    : gLang('ticketRating.viewRatings', {
                                                          count: advisor.ratingCount,
                                                      })}
                                            </Button>
                                        ),
                                    },
                                ]}
                            />
                        ) : (
                            <List
                                className="ticket-rating-summary__advisor-cards"
                                dataSource={summary.advisors}
                                renderItem={advisor => {
                                    const isExpanded = expandedAdvisorKeys.includes(
                                        advisor.advisorUid
                                    );
                                    return (
                                        <List.Item key={advisor.advisorUid}>
                                            <div className="ticket-rating-summary__advisor-card">
                                                <div>
                                                    <Typography.Text type="secondary">
                                                        {gLang('ticketRating.advisorId')}
                                                    </Typography.Text>
                                                    <Typography.Title level={5}>
                                                        {advisor.advisorUid}
                                                    </Typography.Title>
                                                </div>
                                                <div className="ticket-rating-summary__advisor-score">
                                                    <Rate
                                                        disabled
                                                        value={advisor.averageScore}
                                                        allowHalf
                                                    />
                                                    <strong>
                                                        {advisor.averageScore.toFixed(2)}
                                                    </strong>
                                                    <Typography.Text type="secondary">
                                                        {gLang('ticketRating.ratingCount')}{' '}
                                                        {advisor.ratingCount}
                                                    </Typography.Text>
                                                </div>
                                                <Button
                                                    block
                                                    onClick={() =>
                                                        toggleAdvisorRatings(advisor.advisorUid)
                                                    }
                                                >
                                                    {isExpanded
                                                        ? gLang('ticketRating.hideRatings')
                                                        : gLang('ticketRating.viewRatings', {
                                                              count: advisor.ratingCount,
                                                          })}
                                                </Button>
                                                {isExpanded &&
                                                    renderRatingSources(advisor.advisorUid)}
                                            </div>
                                        </List.Item>
                                    );
                                }}
                            />
                        )}
                    </Card>
                </>
            ) : null}

            <TicketDetailModal
                tid={previewTid}
                visible={previewTid != null}
                onClose={() => setPreviewTid(null)}
                ticket={previewTicket}
                loading={previewLoading}
            />
        </AdminPage>
    );
};

export default TicketRatingSummary;
