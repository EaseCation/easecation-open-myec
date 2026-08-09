import { Alert, App, Button, Descriptions, Progress, Space, Tag, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { ResponsiveDrawer } from '@common/components/Overlay';
import { gLang } from '@common/language';
import {
    getRecruitmentInterviewAdminActions,
    RECRUITMENT_INTERVIEW_POSITION_KEYS,
    RECRUITMENT_INTERVIEW_STATUS_META,
    shouldStartRecruitmentInterviewFromEntry,
    type RecruitmentInterviewAdminAction,
} from '@common/utils/recruitmentInterview';
import type { RecruitmentInterviewAdminView } from '@ecuc/shared/types/recruitment-interview.types';
import { RECRUITMENT_INTERVIEW_BREAKDOWN_ITEMS } from '@ecuc/shared/types/recruitment-interview.types';
import { useCallback, useEffect, useRef, useState } from 'react';

type RecruitmentInterviewControlProps = {
    tid: number;
    onTicketRefresh?: () => Promise<void>;
};

const ACTION_LANGUAGE_KEYS: Record<RecruitmentInterviewAdminAction, string> = {
    start: 'recruitmentInterview.actions.start',
    pause: 'recruitmentInterview.actions.pause',
    resume: 'recruitmentInterview.actions.resume',
    retry: 'recruitmentInterview.actions.retry',
    cancel: 'recruitmentInterview.actions.cancel',
};

export const RecruitmentInterviewControl = ({
    tid,
    onTicketRefresh,
}: RecruitmentInterviewControlProps) => {
    const { message: messageApi, modal } = App.useApp();
    const [view, setView] = useState<RecruitmentInterviewAdminView>();
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [activeAction, setActiveAction] = useState<RecruitmentInterviewAdminAction>();
    const mountedRef = useRef(true);

    const load = useCallback(async () => {
        try {
            const next = await fetchData<RecruitmentInterviewAdminView>({
                url: `/ticket/recruitment-interview/${tid}`,
                method: 'GET',
                silentError: true,
            });
            if (!mountedRef.current) return;
            setLoadFailed(false);
            setView(previous => {
                if (previous?.status === 'generating' && next.status !== 'generating') {
                    void onTicketRefresh?.();
                }
                return next;
            });
        } catch {
            if (mountedRef.current) setLoadFailed(true);
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, [onTicketRefresh, tid]);

    useEffect(() => {
        mountedRef.current = true;
        void load();
        return () => {
            mountedRef.current = false;
        };
    }, [load]);

    useEffect(() => {
        if (view?.status !== 'generating') return;
        const timer = window.setInterval(() => void load(), 4000);
        return () => window.clearInterval(timer);
    }, [load, view?.status]);

    const runAction = async (
        action: RecruitmentInterviewAdminAction,
        confirmInsufficientMaterials = false
    ) => {
        if (!view) return;
        setActiveAction(action);
        try {
            await fetchData({
                url: `/ticket/recruitment-interview/${tid}/${action}`,
                method: 'POST',
                data:
                    action === 'start'
                        ? {
                              confirmInsufficientMaterials,
                          }
                        : {},
            });
            messageApi.success(gLang(`recruitmentInterview.actionSuccess.${action}`));
            await load();
        } finally {
            if (mountedRef.current) setActiveAction(undefined);
        }
    };

    const handleAction = (action: RecruitmentInterviewAdminAction) => {
        if (action !== 'start' || view?.material.textSufficient) {
            void runAction(action);
            return;
        }
        setDrawerOpen(false);
        modal.confirm({
            title: gLang('recruitmentInterview.material.insufficientConfirmTitle'),
            content: gLang('recruitmentInterview.material.insufficientConfirmDescription'),
            okText: gLang('recruitmentInterview.material.continueStart'),
            cancelText: gLang('cancel'),
            onOk: () => runAction('start', true),
        });
    };

    const startsFromEntry =
        view !== undefined && shouldStartRecruitmentInterviewFromEntry(view.status);
    const statusMeta = view ? RECRUITMENT_INTERVIEW_STATUS_META[view.status] : undefined;
    const actions = view ? getRecruitmentInterviewAdminActions(view.status) : [];
    const entryLabel = loadFailed
        ? gLang('recruitmentInterview.entry.retry')
        : startsFromEntry
          ? gLang('recruitmentInterview.actions.start')
          : gLang('recruitmentInterview.entry.view');

    const handleEntryClick = () => {
        if (loadFailed || !view) {
            void load();
            return;
        }
        if (startsFromEntry) {
            handleAction('start');
            return;
        }
        setDrawerOpen(true);
    };

    const drawerFooter =
        view && actions.length > 0 ? (
            <Space wrap>
                {actions.map(action => (
                    <Button
                        key={action}
                        type={action === 'start' || action === 'resume' ? 'primary' : 'default'}
                        danger={action === 'cancel'}
                        disabled={!view.enabled && action !== 'cancel'}
                        loading={activeAction === action}
                        onClick={() => handleAction(action)}
                    >
                        {gLang(ACTION_LANGUAGE_KEYS[action])}
                    </Button>
                ))}
            </Space>
        ) : null;

    return (
        <>
            <Button
                type={startsFromEntry ? 'primary' : 'default'}
                icon={<RobotOutlined />}
                loading={(loading && !view) || activeAction === 'start'}
                disabled={Boolean(
                    view && startsFromEntry && (!view.enabled || activeAction !== undefined)
                )}
                onClick={handleEntryClick}
            >
                {entryLabel}
            </Button>

            <ResponsiveDrawer
                size="standard"
                title={gLang('recruitmentInterview.adminTitle')}
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                footer={drawerFooter}
                maskClosable={!activeAction}
                closable={!activeAction}
            >
                {!view || !statusMeta ? null : (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                        <Space size="small" wrap>
                            <Tag color={view.enabled ? 'success' : 'default'}>
                                {gLang(
                                    view.enabled
                                        ? 'recruitmentInterview.featureEnabled'
                                        : 'recruitmentInterview.featureDisabled'
                                )}
                            </Tag>
                            <Tag color={statusMeta.color}>{gLang(statusMeta.languageKey)}</Tag>
                        </Space>

                        <Typography.Paragraph type="secondary">
                            {gLang('recruitmentInterview.adminDescription')}
                        </Typography.Paragraph>

                        <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
                            <Descriptions.Item label={gLang('recruitmentInterview.model')}>
                                {view.modelLabel}
                            </Descriptions.Item>
                            <Descriptions.Item
                                label={gLang('recruitmentInterview.questionProgress')}
                            >
                                {gLang('recruitmentInterview.questionCount', {
                                    current: view.questionCount,
                                    max: view.maxQuestions,
                                })}
                            </Descriptions.Item>
                            <Descriptions.Item label={gLang('recruitmentInterview.position.label')}>
                                {view.position
                                    ? gLang(RECRUITMENT_INTERVIEW_POSITION_KEYS[view.position])
                                    : view.material.detectedPosition
                                      ? gLang(
                                            RECRUITMENT_INTERVIEW_POSITION_KEYS[
                                                view.material.detectedPosition
                                            ]
                                        )
                                      : gLang('recruitmentInterview.position.unknown')}
                            </Descriptions.Item>
                            <Descriptions.Item label={gLang('recruitmentInterview.material.label')}>
                                {gLang(
                                    view.material.textSufficient
                                        ? 'recruitmentInterview.material.sufficient'
                                        : 'recruitmentInterview.material.insufficient'
                                )}
                            </Descriptions.Item>
                            {view.rulesVersion && view.rulesRevisionId && (
                                <Descriptions.Item
                                    label={gLang('recruitmentInterview.rulesVersion')}
                                    span={2}
                                >
                                    {view.rulesVersion} /{' '}
                                    {gLang('recruitmentInterview.revisionLabel', {
                                        revision: view.rulesRevisionId,
                                    })}
                                </Descriptions.Item>
                            )}
                        </Descriptions>

                        {!view.material.textSufficient && (
                            <Alert
                                type="warning"
                                showIcon
                                message={gLang('recruitmentInterview.material.insufficient')}
                                description={gLang(
                                    'recruitmentInterview.material.insufficientDescription',
                                    {
                                        count: view.material.usableCharacterCount,
                                    }
                                )}
                            />
                        )}

                        {view.status === 'failed' && (
                            <Alert
                                type="error"
                                showIcon
                                message={gLang('recruitmentInterview.failedTitle')}
                                description={
                                    view.errorMessage ||
                                    gLang('recruitmentInterview.failedDescription')
                                }
                            />
                        )}

                        {view.status === 'concluded' && view.breakdown && (
                            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                                <Space size="middle" wrap>
                                    <Tag color={view.pass ? 'success' : 'warning'}>
                                        {gLang(
                                            view.pass
                                                ? 'recruitmentInterview.result.recommendPass'
                                                : 'recruitmentInterview.result.recommendReview'
                                        )}
                                    </Tag>
                                    <Typography.Text strong>
                                        {gLang('recruitmentInterview.result.totalScore', {
                                            score: view.score ?? 0,
                                        })}
                                    </Typography.Text>
                                </Space>
                                {view.breakdown.map(item => {
                                    const maximum =
                                        item.item === RECRUITMENT_INTERVIEW_BREAKDOWN_ITEMS[2]
                                            ? 10
                                            : 100;
                                    return (
                                        <div key={item.item}>
                                            <Typography.Text strong>{item.item}</Typography.Text>
                                            <Progress
                                                percent={(item.score / maximum) * 100}
                                                format={() => `${item.score}/${maximum}`}
                                            />
                                            {item.conclusion && (
                                                <Typography.Paragraph type="secondary">
                                                    {item.conclusion}
                                                </Typography.Paragraph>
                                            )}
                                        </div>
                                    );
                                })}
                                <Typography.Paragraph>
                                    <Typography.Text strong>
                                        {gLang('recruitmentInterview.result.internalConclusion')}
                                    </Typography.Text>
                                    <br />
                                    {view.conclusion}
                                </Typography.Paragraph>
                            </Space>
                        )}

                        {view.wikiSources && view.wikiSources.length > 0 && (
                            <div>
                                <Typography.Text strong>
                                    {gLang('recruitmentInterview.wikiSources')}
                                </Typography.Text>
                                <ul>
                                    {view.wikiSources.map(source => (
                                        <li key={`${source.url}:${source.revisionId}`}>
                                            <Typography.Link
                                                href={source.url}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                {source.title}
                                            </Typography.Link>{' '}
                                            <Typography.Text type="secondary">
                                                {gLang('recruitmentInterview.revisionLabel', {
                                                    revision: source.revisionId,
                                                })}
                                            </Typography.Text>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {!view.enabled && (
                            <Typography.Text type="secondary">
                                {gLang('recruitmentInterview.featureDisabledDescription')}
                            </Typography.Text>
                        )}
                    </Space>
                )}
            </ResponsiveDrawer>
        </>
    );
};
