import { App, Button, Card, Input, Rate, Space, Spin, Typography, theme } from 'antd';
import React, { useCallback, useEffect, useState } from 'react';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { TicketRatingDto } from '@ecuc/shared/types/ticket-service.types';

type RatingResponse = { rating: TicketRatingDto | null; canRate?: boolean };

const formatRatedAt = (ratedAt: string): string => {
    const date = new Date(ratedAt);
    return Number.isNaN(date.getTime())
        ? gLang('ticketRating.timeUnavailable')
        : date.toLocaleString();
};

const TicketRatingCard: React.FC<{ tid: number }> = ({ tid }) => {
    const { token } = theme.useToken();
    const { message: messageApi } = App.useApp();
    const [rating, setRating] = useState<TicketRatingDto | null>(null);
    const [canRate, setCanRate] = useState(false);
    const [score, setScore] = useState(0);
    const [comment, setComment] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const loadRating = useCallback(async () => {
        setLoading(true);
        const response = await fetchData<RatingResponse>({
            url: `/ticket-rating/tickets/${tid}`,
            method: 'GET',
        });
        setRating(response.rating);
        setCanRate(response.canRate ?? Boolean(response.rating));
        setLoading(false);
    }, [tid]);

    useEffect(() => {
        loadRating().catch(() => setLoading(false));
    }, [loadRating]);

    const submit = async () => {
        if (score < 1) return;
        setSubmitting(true);
        try {
            const response = await fetchData<RatingResponse>({
                url: `/ticket-rating/tickets/${tid}`,
                method: 'POST',
                data: { score, comment },
            });
            setRating(response.rating);
            messageApi.success(gLang('ticketRating.submitSuccess'));
        } finally {
            setSubmitting(false);
        }
    };

    if (!loading && !rating && !canRate) return null;

    return (
        <Card
            title={gLang('ticketRating.title')}
            style={{ width: '100%', borderColor: token.colorPrimaryBorder }}
        >
            {loading ? (
                <div style={{ padding: 20, textAlign: 'center' }}>
                    <Spin />
                </div>
            ) : rating ? (
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    <Typography.Text strong>{gLang('ticketRating.thankYou')}</Typography.Text>
                    <Rate disabled value={rating.score} />
                    {rating.comment && (
                        <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                            {rating.comment}
                        </Typography.Paragraph>
                    )}
                    <Typography.Text type="secondary">
                        {gLang('ticketRating.submittedAt', {
                            time: formatRatedAt(rating.ratedAt),
                        })}
                    </Typography.Text>
                </Space>
            ) : canRate ? (
                <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <Typography.Text type="secondary">
                        {gLang('ticketRating.description')}
                    </Typography.Text>
                    <Rate value={score} onChange={setScore} style={{ fontSize: 32 }} />
                    <Input.TextArea
                        value={comment}
                        onChange={event => setComment(event.target.value)}
                        placeholder={gLang('ticketRating.commentPlaceholder')}
                        autoSize={{ minRows: 2, maxRows: 5 }}
                        maxLength={500}
                        showCount
                    />
                    <Button
                        type="primary"
                        onClick={submit}
                        loading={submitting}
                        disabled={score < 1}
                    >
                        {gLang('ticketRating.submit')}
                    </Button>
                </Space>
            ) : null}
        </Card>
    );
};

export default TicketRatingCard;
