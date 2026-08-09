import { Alert, Button, Card, Progress, Skeleton, Space, Tag, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    RECRUITMENT_INTERVIEW_STATUS_META,
    shouldShowRecruitmentInterviewToApplicant,
} from '@common/utils/recruitmentInterview';
import type { RecruitmentInterviewPublicView } from '@ecuc/shared/types/recruitment-interview.types';
import { useCallback, useEffect, useState } from 'react';

type RecruitmentInterviewStatusCardProps = {
    tid: number;
    refreshKey?: number;
};
export const RecruitmentInterviewStatusCard = ({
    tid,
    refreshKey,
}: RecruitmentInterviewStatusCardProps) => {
    const [view, setView] = useState<RecruitmentInterviewPublicView>();
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);

    const load = useCallback(async () => {
        try {
            const next = await fetchData<RecruitmentInterviewPublicView>({
                url: `/ticket/recruitment-interview/${tid}`,
                method: 'GET',
                silentError: true,
            });
            setView(next);
            setLoadFailed(false);
        } catch {
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }, [tid]);

    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    useEffect(() => {
        if (view?.status !== 'generating') return;
        const timer = window.setInterval(() => void load(), 4000);
        return () => window.clearInterval(timer);
    }, [load, view?.status]);

    if (loading && !view) {
        return (
            <Card size="small" title={gLang('recruitmentInterview.applicantTitle')}>
                <Skeleton active paragraph={{ rows: 2 }} />
            </Card>
        );
    }

    if (loadFailed) {
        return (
            <Card size="small" title={gLang('recruitmentInterview.applicantTitle')}>
                <Alert
                    type="error"
                    showIcon
                    message={gLang('recruitmentInterview.loadFailed')}
                    action={
                        <Button size="small" onClick={() => void load()}>
                            {gLang('retry')}
                        </Button>
                    }
                />
            </Card>
        );
    }

    if (
        !view ||
        !shouldShowRecruitmentInterviewToApplicant(view.enabled, view.status)
    ) {
        return null;
    }

    const statusMeta = RECRUITMENT_INTERVIEW_STATUS_META[view.status];
    return (
        <Card
            size="small"
            title={
                <Space size="small">
                    <RobotOutlined />
                    <span>{gLang('recruitmentInterview.applicantTitle')}</span>
                </Space>
            }
            extra={<Tag color={statusMeta.color}>{gLang(statusMeta.languageKey)}</Tag>}
        >
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Typography.Paragraph type="secondary">
                    {gLang(`recruitmentInterview.applicantStatus.${view.status}`)}
                </Typography.Paragraph>
                <Progress
                    percent={(view.questionCount / view.maxQuestions) * 100}
                    format={() =>
                        gLang('recruitmentInterview.questionCount', {
                            current: view.questionCount,
                            max: view.maxQuestions,
                        })
                    }
                />
                {view.completionMessage && (
                    <Typography.Paragraph>{view.completionMessage}</Typography.Paragraph>
                )}
            </Space>
        </Card>
    );
};
