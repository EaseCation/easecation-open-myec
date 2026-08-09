import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    App,
    Alert,
    Button,
    Divider,
    Empty,
    Flex,
    Progress,
    Space,
    Spin,
    Tag,
    Typography,
} from 'antd';
import { BarChartOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { PollDetail, PollOption } from '@ecuc/shared/types/poll.types';
import { useAuth } from '@common/contexts/AuthContext';
import { useFeedbackEligibility } from '../../contexts/FeedbackEligibilityContext';
import { ResponsiveModal } from '@common/components/Overlay';

interface PollWidgetProps {
    feedbackTid: number;
    onOpenFeedbackSettings: () => void;
}

const optionCardBaseStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    borderRadius: 10,
    border: '1px solid var(--ant-color-border-secondary)',
    background: 'var(--ant-color-bg-container)',
    boxSizing: 'border-box',
    cursor: 'pointer',
    textAlign: 'left',
    transition:
        'border-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard)',
};

const PollOptionCard: React.FC<{
    option: PollOption;
    selected: boolean;
    multiple: boolean;
    disabled?: boolean;
    onToggle: () => void;
}> = ({ option, selected, multiple, disabled, onToggle }) => (
    <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        style={{
            ...optionCardBaseStyle,
            borderColor: selected
                ? 'var(--ant-color-primary)'
                : 'var(--ant-color-border-secondary)',
            boxShadow: selected ? '0 0 0 1px var(--ant-color-primary)' : 'none',
            background: selected
                ? 'var(--ant-color-primary-bg, rgba(22, 119, 255, 0.06))'
                : 'var(--ant-color-bg-container)',
            cursor: disabled ? 'default' : 'pointer',
            opacity: disabled ? 0.85 : 1,
        }}
        aria-pressed={selected}
    >
        <Flex gap={12} align="flex-start">
            <span
                aria-hidden
                style={{
                    width: 18,
                    height: 18,
                    marginTop: 2,
                    flexShrink: 0,
                    borderRadius: multiple ? 4 : '50%',
                    border: selected
                        ? '5px solid var(--ant-color-primary)'
                        : '2px solid var(--ant-color-border)',
                    boxSizing: 'border-box',
                    background: multiple && selected ? 'var(--ant-color-primary)' : 'transparent',
                }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
                <Typography.Text
                    strong
                    style={{ fontSize: 'var(--ec-font-md)', wordBreak: 'break-word' }}
                >
                    {option.title}
                </Typography.Text>
                {option.description ? (
                    <Typography.Paragraph
                        type="secondary"
                        style={{
                            margin: '6px 0 0',
                            fontSize: 'var(--ec-font-sm)',
                            lineHeight: 1.5,
                            wordBreak: 'break-word',
                        }}
                    >
                        {option.description}
                    </Typography.Paragraph>
                ) : null}
            </div>
        </Flex>
    </button>
);

const PollResultRow: React.FC<{ option: PollOption; highlight?: boolean }> = ({
    option,
    highlight,
}) => {
    const percent = option.participantPercentage ?? 0;
    return (
        <div style={{ width: '100%' }}>
            <Flex justify="space-between" align="flex-start" gap={12} style={{ marginBottom: 6 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <Typography.Text strong={highlight} style={{ wordBreak: 'break-word' }}>
                        {option.title}
                    </Typography.Text>
                    {option.description ? (
                        <Typography.Paragraph
                            type="secondary"
                            ellipsis={{ rows: 2 }}
                            style={{ margin: '2px 0 0', fontSize: 'var(--ec-font-xs)' }}
                        >
                            {option.description}
                        </Typography.Paragraph>
                    ) : null}
                </div>
                <Typography.Text
                    strong
                    style={{
                        flexShrink: 0,
                        color: highlight ? 'var(--ant-color-primary)' : undefined,
                    }}
                >
                    {percent}%
                    {option.voteCount != null
                        ? ` · ${gLang('poll.voteCount', { count: option.voteCount })}`
                        : ''}
                </Typography.Text>
            </Flex>
            <Progress
                percent={percent}
                showInfo={false}
                size={['100%', 10]}
                status={highlight ? 'active' : 'normal'}
            />
        </div>
    );
};

const PollWidget: React.FC<PollWidgetProps> = ({ feedbackTid, onOpenFeedbackSettings }) => {
    const { user } = useAuth();
    const { eligibility, loading: eligibilityLoading } = useFeedbackEligibility();
    const [poll, setPoll] = useState<PollDetail | null>(null);
    const [selected, setSelected] = useState<number[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const { message: messageApi } = App.useApp();

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const result = await fetchData<PollDetail>({
                url: `/feedback/poll/${feedbackTid}`,
                method: 'GET',
            });
            if ((result as any).EPF_code === 200) {
                setPoll(result);
                setSelected(result.myOptionIds ?? []);
            }
        } catch {
            setPoll(null);
        } finally {
            setLoading(false);
        }
    }, [feedbackTid]);

    useEffect(() => {
        void load();
    }, [load]);

    const hasSelectedEcid = useMemo(() => {
        if (!eligibility) return false;
        return eligibility.canSpeak || eligibility.reason === 'PUNISHED';
    }, [eligibility]);

    const canVote =
        poll?.status === 'VOTING' && !poll.hasVoted && Boolean(user?.openid) && hasSelectedEcid;
    const isMultiple = poll?.voteMode === 'MULTIPLE';

    const toggleOption = (optionId: number) => {
        if (!poll || !canVote) return;
        if (!isMultiple) {
            setSelected([optionId]);
            return;
        }
        setSelected(current => {
            if (current.includes(optionId)) return current.filter(id => id !== optionId);
            const maximum = poll.maxSelections ?? poll.options.length;
            return current.length >= maximum ? current : [...current, optionId];
        });
    };

    const confirmVote = async () => {
        if (!poll || selected.length === 0) return;
        setSubmitting(true);
        try {
            await fetchData({
                url: `/feedback/poll/${feedbackTid}/vote`,
                method: 'POST',
                data: { optionIds: selected },
            });
            setConfirmOpen(false);
            messageApi.success(gLang('poll.voteSaved'));
            await load();
        } catch (error: any) {
            // 未选择投票 ECID 等资格问题：引导去反馈设置
            if (error?.response?.data?.EPF_code === 2026) {
                setConfirmOpen(false);
                onOpenFeedbackSettings();
            }
        } finally {
            setSubmitting(false);
        }
    };

    const loginToCurrentPage = () => {
        window.location.href = `/login?return_to=${encodeURIComponent(window.location.href)}`;
    };

    if (loading) {
        return (
            <div style={{ padding: '20px 0', textAlign: 'center', width: '100%' }}>
                <Spin size="small" />
            </div>
        );
    }
    if (!poll) return null;

    const unavailableText = (() => {
        if (poll.status !== 'VOTING') return gLang('poll.voteEnded');
        if (poll.hasVoted) return gLang('poll.loginOrVoted');
        if (!user?.openid) return gLang('poll.loginToVote');
        if (eligibilityLoading) return gLang('poll.eligibilityChecking');
        if (!eligibility) return gLang('poll.voteEligibilityRequired');
        if (
            !eligibility.canSpeak &&
            (eligibility.reason === 'NOT_SET' || eligibility.reason === 'UNBOUND')
        ) {
            return eligibility.message;
        }
        return gLang('poll.voteUnavailable');
    })();

    const selectedTitles = poll.options
        .filter(option => selected.includes(option.id))
        .map(option => option.title);

    return (
        <div
            style={{
                marginTop: 8,
                marginBottom: 0,
                padding: '14px 16px 10px',
                borderRadius: 10,
                border: '1px solid var(--ant-color-border-secondary)',
                background: 'var(--ant-color-fill-quaternary)',
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
                overflow: 'hidden',
            }}
        >
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <Flex
                    gap={8}
                    wrap="wrap"
                    align="center"
                    justify="space-between"
                    style={{ width: '100%' }}
                >
                    <Flex gap={8} align="center" wrap="wrap">
                        <BarChartOutlined />
                        <Typography.Text strong>{gLang('poll.voteTitle')}</Typography.Text>
                        <Tag color={poll.status === 'VOTING' ? 'processing' : 'default'}>
                            {gLang(`poll.status.${poll.status}`)}
                        </Tag>
                    </Flex>
                    <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-sm)' }}>
                        {gLang('poll.participants', { count: poll.participantCount })}
                        {poll.endsAt
                            ? ` · ${gLang('poll.endsAt', {
                                  time: new Date(poll.endsAt).toLocaleString(),
                              })}`
                            : ''}
                    </Typography.Text>
                </Flex>

                {poll.hasVoted && <Alert type="success" showIcon message={gLang('poll.voted')} />}

                {canVote ? (
                    <Space direction="vertical" size={12} style={{ width: '100%' }}>
                        {poll.myWeightMultiplier != null && (
                            <Alert
                                type="info"
                                showIcon
                                message={gLang('poll.myWeight', {
                                    weight: poll.myWeightMultiplier,
                                })}
                                description={gLang('poll.myWeightHint')}
                            />
                        )}
                        {isMultiple && (
                            <Typography.Text
                                type="secondary"
                                style={{ fontSize: 'var(--ec-font-sm)' }}
                            >
                                {gLang('poll.multipleLimit', {
                                    count: poll.maxSelections ?? poll.options.length,
                                })}
                            </Typography.Text>
                        )}
                        <Space direction="vertical" size={10} style={{ width: '100%' }}>
                            {poll.options.map(option => (
                                <PollOptionCard
                                    key={option.id}
                                    option={option}
                                    selected={selected.includes(option.id)}
                                    multiple={Boolean(isMultiple)}
                                    onToggle={() => toggleOption(option.id)}
                                />
                            ))}
                        </Space>
                        <Button
                            type="primary"
                            icon={<CheckCircleOutlined />}
                            disabled={selected.length === 0}
                            loading={submitting}
                            onClick={() => setConfirmOpen(true)}
                            block
                            size="large"
                        >
                            {gLang('poll.submitVote')}
                        </Button>
                    </Space>
                ) : (
                    <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        {!poll.hasVoted && (
                            <Typography.Text type="secondary">{unavailableText}</Typography.Text>
                        )}
                        {!user?.openid && (
                            <Button type="primary" onClick={loginToCurrentPage}>
                                {gLang('feedback.loginNow')}
                            </Button>
                        )}
                        {user?.openid &&
                            eligibility &&
                            !eligibility.canSpeak &&
                            eligibility.reason !== 'PUNISHED' && (
                                <Button onClick={onOpenFeedbackSettings}>
                                    {gLang('poll.goToFeedbackSettings')}
                                </Button>
                            )}
                        {/* 已投票时仍展示选项（只读），方便回顾自己的选择 */}
                        {(poll.hasVoted || poll.status !== 'VOTING') && (
                            <Space direction="vertical" size={10} style={{ width: '100%' }}>
                                {poll.options.map(option => (
                                    <PollOptionCard
                                        key={option.id}
                                        option={option}
                                        selected={selected.includes(option.id)}
                                        multiple={Boolean(isMultiple)}
                                        disabled
                                        onToggle={() => undefined}
                                    />
                                ))}
                            </Space>
                        )}
                    </Space>
                )}

                <Divider style={{ margin: 0 }} />
                {poll.canViewResults ? (
                    <Space direction="vertical" size={14} style={{ width: '100%' }}>
                        <Typography.Text strong>{gLang('poll.resultTitle')}</Typography.Text>
                        {poll.options.map(option => (
                            <PollResultRow
                                key={option.id}
                                option={option}
                                highlight={poll.myOptionIds?.includes(option.id)}
                            />
                        ))}
                    </Space>
                ) : (
                    <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={gLang('poll.resultsHidden')}
                    />
                )}
            </Space>
            <ResponsiveModal
                size="compact"
                open={confirmOpen}
                title={gLang('poll.confirmVote')}
                onCancel={() => setConfirmOpen(false)}
                onOk={() => void confirmVote()}
                okText={gLang('poll.submitVote')}
                confirmLoading={submitting}
            >
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                    <Typography.Text>{gLang('poll.confirmVoteDescription')}</Typography.Text>
                    {selectedTitles.length > 0 && (
                        <Typography.Text type="secondary">
                            {gLang('poll.confirmSelected', {
                                options: selectedTitles.join('、'),
                            })}
                        </Typography.Text>
                    )}
                </Space>
            </ResponsiveModal>
        </div>
    );
};

export default PollWidget;
