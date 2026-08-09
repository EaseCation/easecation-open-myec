import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Card, Empty, Progress, Segmented, Skeleton, Tag, Typography } from 'antd';
import { Link, useNavigate } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import usePageTitle from '@common/hooks/usePageTitle';
import { gLang } from '@common/language';
import JudgementConsentBadge from '@common/components/Judgement/JudgementConsentBadge';
import { JUDGEMENT_STATUS_TAG_COLOR } from '@common/components/Judgement/judgementStatusColor';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import { JudgementCasePublicDto, JudgementCaseStatus } from '@ecuc/shared/types/judgement.types';
import './Judgement.css';

const { Paragraph, Text } = Typography;
const jLang = (path: string, params?: { [key: string]: string | number }) =>
    gLang(`judgement.${path}`, params);

type CaseListResponse = {
    EPF_code: number;
    list: JudgementCasePublicDto[];
    total: number;
};

const STATUS_TEXT: Record<JudgementCaseStatus, string> = {
    [JudgementCaseStatus.Evidence]: jLang('stage.evidence'),
    [JudgementCaseStatus.Debate]: jLang('stage.debate'),
    [JudgementCaseStatus.PendingJudgement]: jLang('stage.pendingJudgement'),
    [JudgementCaseStatus.Published]: jLang('stage.published'),
    [JudgementCaseStatus.ForceClosed]: jLang('stage.forceClosed'),
};

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

const formatTime = (value: string) => dateFormatter.format(new Date(value));

const votePercent = (item: JudgementCasePublicDto) => {
    const total = item.voteSummary.total || 0;
    if (!total) return 0;
    return Math.round((item.voteSummary.violation / total) * 100);
};

const nextDeadlineText = (item: JudgementCasePublicDto) => {
    if (item.currentStage === JudgementCaseStatus.Evidence) {
        return jLang('subscriptions.evidenceDeadline', { time: formatTime(item.evidenceDeadline) });
    }
    if (item.currentStage === JudgementCaseStatus.Debate) {
        return jLang('subscriptions.debateDeadline', { time: formatTime(item.debateDeadline) });
    }
    if (item.currentStage === JudgementCaseStatus.Published) {
        return jLang('subscriptions.publishUntil', { time: formatTime(item.publishUntil) });
    }
    return jLang('subscriptions.pendingFinal');
};

const JudgementSubscriptions: React.FC = () => {
    usePageTitle(jLang('subscriptions.pageTitle'));
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [cases, setCases] = useState<JudgementCasePublicDto[]>([]);
    const [statusFilter, setStatusFilter] = useState<string>('ALL');

    const loadCases = useCallback(async () => {
        setLoading(true);
        try {
            const response = await fetchData<CaseListResponse>({
                url: '/judgement/subscriptions',
                method: 'GET',
            });
            if (response.EPF_code === 200) {
                setCases(response.list || []);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCases();
    }, [loadCases]);

    const stageCounts = useMemo(() => {
        const counts: Record<JudgementCaseStatus, number> = {
            [JudgementCaseStatus.Evidence]: 0,
            [JudgementCaseStatus.Debate]: 0,
            [JudgementCaseStatus.PendingJudgement]: 0,
            [JudgementCaseStatus.Published]: 0,
            [JudgementCaseStatus.ForceClosed]: 0,
        };
        cases.forEach(item => {
            counts[item.currentStage] += 1;
        });
        return counts;
    }, [cases]);

    const statusFilterOptions = useMemo(
        () => [
            { label: `${jLang('subscriptions.filterAll')} (${cases.length})`, value: 'ALL' },
            {
                label: `${jLang('stage.evidence')} (${stageCounts[JudgementCaseStatus.Evidence]})`,
                value: JudgementCaseStatus.Evidence,
            },
            {
                label: `${jLang('stage.debate')} (${stageCounts[JudgementCaseStatus.Debate]})`,
                value: JudgementCaseStatus.Debate,
            },
            {
                label: `${jLang('stage.pendingJudgement')} (${stageCounts[JudgementCaseStatus.PendingJudgement]})`,
                value: JudgementCaseStatus.PendingJudgement,
            },
            {
                label: `${jLang('stage.published')} (${stageCounts[JudgementCaseStatus.Published]})`,
                value: JudgementCaseStatus.Published,
            },
        ],
        [cases.length, stageCounts]
    );

    const filteredCases = useMemo(() => {
        if (statusFilter === 'ALL') return cases;
        return cases.filter(item => item.currentStage === statusFilter);
    }, [cases, statusFilter]);

    return (
        <PageShell variant="standard" className="ec-judgement-page ec-judgement-subscriptions-page">
            <PageHeader
                variant="section"
                title={jLang('subscriptions.pageTitle')}
                description={jLang('subscriptions.description')}
                back={{ to: '/judgement', label: jLang('subscriptions.backToHall') }}
            />

            <Card className="ec-judgement-list-card">
                <div className="ec-judgement-list-toolbar">
                    <Segmented
                        className="ec-judgement-list-segmented"
                        value={statusFilter}
                        onChange={value => setStatusFilter(String(value))}
                        options={statusFilterOptions}
                    />
                </div>
                {loading ? (
                    <Skeleton active paragraph={{ rows: 4 }} />
                ) : filteredCases.length === 0 ? (
                    <Empty
                        className="ec-judgement-discussion-empty"
                        description={
                            cases.length === 0
                                ? jLang('subscriptions.empty')
                                : jLang('subscriptions.emptyFilter')
                        }
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                    >
                        {cases.length === 0 && (
                            <Button type="primary" onClick={() => navigate('/judgement')}>
                                {jLang('subscriptions.goToHall')}
                            </Button>
                        )}
                    </Empty>
                ) : (
                    <div className="ec-judgement-case-grid">
                        {filteredCases.map(item => (
                            <Card className="ec-judgement-case-card" key={item.id}>
                                <div className="ec-judgement-case-content">
                                    <div className="ec-judgement-case-head">
                                        <Tag
                                            className="ec-judgement-case-stage-tag"
                                            color={JUDGEMENT_STATUS_TAG_COLOR[item.currentStage]}
                                        >
                                            {STATUS_TEXT[item.currentStage]}
                                        </Tag>
                                        {item.mutualConsentAcceleratedAt && (
                                            <Tag color="processing">
                                                {jLang('schedule.mutualConsentAccelerated')}
                                            </Tag>
                                        )}
                                        <Text
                                            type="secondary"
                                            className="ec-judgement-case-deadline"
                                        >
                                            {nextDeadlineText(item)}
                                        </Text>
                                    </div>
                                    <Text strong className="ec-judgement-case-title">
                                        {item.publicTitle}
                                    </Text>
                                    <JudgementConsentBadge
                                        plaintiffConsented={item.plaintiffConsented}
                                        defendantConsented={item.defendantConsented}
                                        plaintiffConsentDecidedAt={item.plaintiffConsentDecidedAt}
                                        defendantConsentDecidedAt={item.defendantConsentDecidedAt}
                                    />
                                    <Paragraph
                                        ellipsis={{ rows: 2 }}
                                        className="ec-judgement-case-summary"
                                    >
                                        {item.adminSummary}
                                    </Paragraph>
                                    <div className="ec-judgement-case-footer">
                                        <div className="ec-judgement-case-vote">
                                            <div className="ec-judgement-case-vote-meta">
                                                <Text type="secondary">
                                                    {jLang('subscriptions.violationTrend', {
                                                        percent: votePercent(item),
                                                    })}
                                                </Text>
                                                <Text type="secondary">
                                                    {jLang('subscriptions.voteTotal', {
                                                        total: item.voteSummary.total,
                                                    })}
                                                </Text>
                                            </div>
                                            <Progress
                                                percent={votePercent(item)}
                                                size="small"
                                                showInfo={false}
                                            />
                                        </div>
                                        <Link
                                            className="ec-judgement-case-link"
                                            to={`/judgement/${item.id}`}
                                        >
                                            {jLang('subscriptions.viewCase')}
                                        </Link>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </Card>
        </PageShell>
    );
};

export default JudgementSubscriptions;
