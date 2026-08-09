import { Button, Card, Rate, Spin, Tag, Typography } from 'antd';
import React, { useCallback, useEffect, useState } from 'react';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { TicketRatingDto } from '@ecuc/shared/types/ticket-service.types';
import './TicketRatingAdminCard.css';

type RatingResponse = { rating: TicketRatingDto | null };

const TicketRatingAdminCard: React.FC<{ tid: number }> = ({ tid }) => {
    const [rating, setRating] = useState<TicketRatingDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);

    const loadRating = useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const response = await fetchData<RatingResponse>({
                url: `/ticket-rating/admin/tickets/${tid}`,
                method: 'GET',
            });
            setRating(response.rating);
        } catch {
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }, [tid]);

    useEffect(() => {
        loadRating().catch(() => undefined);
    }, [loadRating]);

    return (
        <Card size="small" className="ticket-rating-admin-card">
            {loading ? (
                <div className="ticket-rating-admin-loading">
                    <Spin size="small" />
                </div>
            ) : loadFailed ? (
                <div className="ticket-rating-admin-empty">
                    <Typography.Text type="secondary">
                        {gLang('ticketRating.adminLoadFailed')}
                    </Typography.Text>
                    <Button type="link" size="small" onClick={loadRating}>
                        {gLang('retry')}
                    </Button>
                </div>
            ) : (
                <div className="ticket-rating-admin-content">
                    <div className="ticket-rating-admin-heading">
                        <Typography.Text strong>{gLang('ticketRating.adminTitle')}</Typography.Text>
                        <Tag color={rating ? 'gold' : 'default'}>
                            {gLang(
                                rating ? 'ticketRating.adminRated' : 'ticketRating.adminNotRated'
                            )}
                        </Tag>
                    </div>

                    {rating ? (
                        <>
                            <div className="ticket-rating-admin-meta">
                                <Rate disabled value={rating.score} />
                                <Typography.Text strong>
                                    {gLang('ticketRating.adminScore', { score: rating.score })}
                                </Typography.Text>
                                <Typography.Text type="secondary">
                                    {gLang('ticketRating.adminAdvisor', {
                                        advisorUid: rating.advisorUid,
                                    })}
                                </Typography.Text>
                                <Typography.Text type="secondary">
                                    {gLang('ticketRating.submittedAt', {
                                        time: new Date(rating.ratedAt).toLocaleString(),
                                    })}
                                </Typography.Text>
                            </div>
                            {rating.comment && (
                                <Typography.Paragraph
                                    className="ticket-rating-admin-comment"
                                    ellipsis={{ rows: 2, expandable: true }}
                                >
                                    {rating.comment}
                                </Typography.Paragraph>
                            )}
                        </>
                    ) : (
                        <Typography.Text type="secondary">
                            {gLang('ticketRating.adminEmpty')}
                        </Typography.Text>
                    )}
                </div>
            )}
        </Card>
    );
};

export default TicketRatingAdminCard;
