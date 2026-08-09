import React, { useEffect, useMemo, useState } from 'react';
import { App, Alert, Button, Card, Empty, Form, Input, Space, Tag, Typography } from 'antd';
import { ThunderboltOutlined, RobotOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    CreateJudgementCaseRequest,
    JudgementCaseDetailDto,
    JudgementQuickCreateContextDto,
    JudgementQuickCreateDraftDto,
} from '@ecuc/shared/types/judgement.types';
import { Ticket, TicketType } from '@ecuc/shared/types/ticket.types';

const { Text } = Typography;

type EphemeralResponse<T> = T & { EPF_code: number; EPF_description?: string };
type ReplayCheckResult = {
    replayId: string;
    valid: boolean;
    message: string;
};
type ReplayCheckResponse = EphemeralResponse<{ results: ReplayCheckResult[] }>;

interface JudgementQuickCreateCardProps {
    ticket?: Ticket;
    onRefresh?: () => void;
    /** 卡片导航主动打开时，即使当前工单不满足条件也展示原因。 */
    showWhenUnavailable?: boolean;
}

const REASON_TEXT: Record<string, string> = {
    UPGRADE_QUEUE: gLang('ticketOperate.judgementQuickCreate.reason.upgradeQueue'),
    REPEATED_REPORT_AFTER_APPEAL: gLang(
        'ticketOperate.judgementQuickCreate.reason.repeatedReportAfterAppeal'
    ),
    REPEATED_APPEAL_AFTER_REPORT: gLang(
        'ticketOperate.judgementQuickCreate.reason.repeatedAppealAfterReport'
    ),
};

const typeText = (type?: string) => {
    if (type === TicketType.Argument) {
        return gLang('ticketOperate.judgementQuickCreate.ticketType.argument');
    }
    if (type === TicketType.ReportPlayer) {
        return gLang('ticketOperate.judgementQuickCreate.ticketType.reportPlayer');
    }
    return type || '-';
};

type QuickCreateFormValues = Omit<CreateJudgementCaseRequest, 'replayIds'> & {
    replayIds?: string[];
    replayIdsText?: string;
};

const parseReplayIds = (value: unknown): string[] => {
    const rawReplayIds = Array.isArray(value) ? value : String(value || '').split(/[,\n\r\uFF0C]+/);

    return Array.from(
        new Set(rawReplayIds.map(replayId => String(replayId || '').trim()).filter(Boolean))
    );
};

const formatReplayIdsText = (replayIds: unknown): string => parseReplayIds(replayIds).join('\n');

export const JudgementQuickCreateCard: React.FC<JudgementQuickCreateCardProps> = ({
    ticket,
    onRefresh,
    showWhenUnavailable = false,
}) => {
    const [form] = Form.useForm<QuickCreateFormValues>();
    const { message: messageApi } = App.useApp();
    const [loading, setLoading] = useState(false);
    const [drafting, setDrafting] = useState(false);
    const [creating, setCreating] = useState(false);
    const [checkingReplays, setCheckingReplays] = useState(false);
    const [replayCheckResults, setReplayCheckResults] = useState<ReplayCheckResult[] | null>(null);
    const [context, setContext] = useState<JudgementQuickCreateContextDto | null>(null);

    const isSupportedTicket = useMemo(
        () => ticket?.type === TicketType.Argument || ticket?.type === TicketType.ReportPlayer,
        [ticket?.type]
    );

    useEffect(() => {
        let cancelled = false;
        setContext(null);
        form.resetFields();
        if (!ticket?.tid || !isSupportedTicket) return;

        setLoading(true);
        fetchData<EphemeralResponse<JudgementQuickCreateContextDto>>({
            url: `/judgement/admin/quick-create/${ticket.tid}`,
            method: 'GET',
        })
            .then(response => {
                if (cancelled) return;
                if (response.EPF_code === 200) {
                    setContext(response);
                    if (response.available) {
                        form.setFieldsValue({
                            sourceTid: response.sourceTid,
                            plaintiffEcid: response.plaintiffEcid,
                            defendantEcid: response.defendantEcid,
                        });
                    }
                }
            })
            .catch(() => {
                if (!cancelled) setContext(null);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [ticket?.tid, isSupportedTicket, form]);

    const generateDraft = async () => {
        if (!ticket?.tid) return;
        setDrafting(true);
        try {
            const response = await fetchData<EphemeralResponse<JudgementQuickCreateDraftDto>>({
                url: `/judgement/admin/quick-create/${ticket.tid}/ai-draft`,
                method: 'GET',
            });
            if (response.EPF_code === 200) {
                setContext(response);
                const replayIds = parseReplayIds([
                    ...parseReplayIds(form.getFieldValue('replayIdsText')),
                    ...(response.replayIds || []),
                ]);
                form.setFieldsValue({
                    sourceTid: response.sourceTid,
                    plaintiffEcid: response.plaintiffEcid,
                    defendantEcid: response.defendantEcid,
                    publicTitle: response.publicTitle,
                    reason: response.reason,
                    adminSummary: response.adminSummary,
                    replayIdsText: formatReplayIdsText(replayIds),
                });
                messageApi.success(gLang('ticketOperate.judgementQuickCreate.draftGenerated'));
            }
        } catch (error: any) {
            messageApi.error(
                error.response?.data?.EPF_description ||
                    gLang('ticketOperate.judgementQuickCreate.draftFailed')
            );
        } finally {
            setDrafting(false);
        }
    };

    const createCase = async () => {
        const values = await form.validateFields();
        const replayIds = parseReplayIds(values.replayIdsText);
        const payload: CreateJudgementCaseRequest = {
            sourceTid: values.sourceTid,
            plaintiffEcid: values.plaintiffEcid,
            defendantEcid: values.defendantEcid,
            publicTitle: values.publicTitle,
            reason: values.reason,
            adminSummary: values.adminSummary,
            replayIds: replayIds.length > 0 ? replayIds : undefined,
        };
        setCreating(true);
        try {
            const response = await fetchData<EphemeralResponse<JudgementCaseDetailDto>>({
                url: '/judgement/admin/cases',
                method: 'POST',
                data: payload,
            });
            if (response.EPF_code === 200) {
                const caseId = response.case?.id;
                messageApi.success(
                    caseId
                        ? gLang('ticketOperate.judgementQuickCreate.caseCreated', { id: caseId })
                        : gLang('ticketOperate.judgementQuickCreate.caseCreatedWithoutId')
                );
                if (onRefresh) await onRefresh();
            }
        } catch (error: any) {
            messageApi.error(
                error.response?.data?.EPF_description ||
                    gLang('ticketOperate.judgementQuickCreate.createFailed')
            );
        } finally {
            setCreating(false);
        }
    };

    const checkReplayIds = async () => {
        const replayIds = parseReplayIds(form.getFieldValue('replayIdsText'));
        if (replayIds.length === 0) {
            messageApi.warning(gLang('ticketOperate.judgementQuickCreate.replayCheckEmpty'));
            setReplayCheckResults(null);
            return;
        }

        setCheckingReplays(true);
        try {
            const response = await fetchData<ReplayCheckResponse>({
                url: '/judgement/admin/replays/check',
                method: 'POST',
                data: { replayIds },
            });
            const results = response.results || [];
            setReplayCheckResults(results);
            const invalidCount = results.filter(item => !item.valid).length;
            if (invalidCount > 0) {
                messageApi.warning(
                    gLang('ticketOperate.judgementQuickCreate.replayCheckFinishedWithInvalid', {
                        count: invalidCount,
                    })
                );
            } else {
                messageApi.success(gLang('ticketOperate.judgementQuickCreate.replayCheckAllValid'));
            }
        } catch (error: any) {
            messageApi.error(
                error.response?.data?.EPF_description ||
                    gLang('ticketOperate.judgementQuickCreate.replayCheckFailed')
            );
        } finally {
            setCheckingReplays(false);
        }
    };

    const replayCheckValidCount = replayCheckResults?.filter(item => item.valid).length ?? 0;
    const replayCheckInvalidCount = replayCheckResults
        ? replayCheckResults.length - replayCheckValidCount
        : 0;

    const unavailableReason =
        context?.matchReason ||
        (isSupportedTicket
            ? gLang('ticketOperate.judgementQuickCreate.unavailable')
            : gLang('ticketOperate.judgementQuickCreate.unsupportedTicket'));

    if (!isSupportedTicket || (!context?.available && !loading)) {
        if (!showWhenUnavailable) return null;
        return (
            <Card
                title={
                    <Space>
                        <ThunderboltOutlined />
                        {gLang('ticketOperate.judgementQuickCreate.title')}
                    </Space>
                }
            >
                <Empty description={unavailableReason} image={Empty.PRESENTED_IMAGE_SIMPLE} />
            </Card>
        );
    }

    return (
        <Card
            title={
                <Space>
                    <ThunderboltOutlined />
                    {gLang('ticketOperate.judgementQuickCreate.title')}
                </Space>
            }
            loading={loading}
        >
            {context?.available && (
                <Space direction="vertical" size={14} style={{ width: '100%' }}>
                    <Space wrap>
                        <Tag color="orange">
                            {REASON_TEXT[context.reasonCode || ''] ||
                                gLang('ticketOperate.judgementQuickCreate.defaultReason')}
                        </Tag>
                        <Tag>
                            {gLang('ticketOperate.judgementQuickCreate.sourceTicket', {
                                tid: context.sourceTid || '',
                            })}
                        </Tag>
                        <Tag>{typeText(context.sourceType)}</Tag>
                    </Space>
                    {context.relatedTickets && context.relatedTickets.length > 0 && (
                        <Space direction="vertical" size={4}>
                            <Text type="secondary">
                                {gLang('ticketOperate.judgementQuickCreate.relatedTimeline')}
                            </Text>
                            <Space wrap>
                                {context.relatedTickets.map(item => (
                                    <Tag key={item.tid}>
                                        #{item.tid} {typeText(item.type)}
                                    </Tag>
                                ))}
                            </Space>
                        </Space>
                    )}
                    <Form form={form} layout="vertical">
                        <Form.Item
                            name="sourceTid"
                            label={gLang('ticketOperate.judgementQuickCreate.sourceTidLabel')}
                            rules={[{ required: true }]}
                        >
                            <Input disabled />
                        </Form.Item>
                        <Space style={{ width: '100%' }} size={12} align="start">
                            <Form.Item
                                name="plaintiffEcid"
                                label={gLang(
                                    'ticketOperate.judgementQuickCreate.plaintiffEcidLabel'
                                )}
                                rules={[{ required: true }]}
                                style={{ flex: 1 }}
                            >
                                <Input />
                            </Form.Item>
                            <Form.Item
                                name="defendantEcid"
                                label={gLang(
                                    'ticketOperate.judgementQuickCreate.defendantEcidLabel'
                                )}
                                rules={[{ required: true }]}
                                style={{ flex: 1 }}
                            >
                                <Input />
                            </Form.Item>
                        </Space>
                        <Form.Item
                            name="publicTitle"
                            label={gLang('ticketOperate.judgementQuickCreate.publicTitleLabel')}
                            rules={[{ required: true }]}
                        >
                            <Input maxLength={160} showCount />
                        </Form.Item>
                        <Form.Item
                            name="reason"
                            label={gLang('ticketOperate.judgementQuickCreate.reasonLabel')}
                            rules={[{ required: true }]}
                        >
                            <Input.TextArea rows={4} />
                        </Form.Item>
                        <Form.Item
                            name="adminSummary"
                            label={gLang('ticketOperate.judgementQuickCreate.adminSummaryLabel')}
                            rules={[{ required: true }]}
                        >
                            <Input.TextArea rows={4} />
                        </Form.Item>
                        <Form.Item
                            label={gLang('ticketOperate.judgementQuickCreate.replayIdsLabel')}
                            extra={gLang('ticketOperate.judgementQuickCreate.replayIdsBatchHint')}
                        >
                            <Space direction="vertical" style={{ width: '100%' }} size={8}>
                                <Form.Item name="replayIdsText" noStyle>
                                    <Input.TextArea
                                        rows={4}
                                        placeholder={gLang(
                                            'ticketOperate.judgementQuickCreate.replayIdsPlaceholder'
                                        )}
                                        allowClear
                                        onChange={() => setReplayCheckResults(null)}
                                    />
                                </Form.Item>
                                <Space wrap>
                                    <Button onClick={checkReplayIds} loading={checkingReplays}>
                                        {gLang('ticketOperate.judgementQuickCreate.replayCheck')}
                                    </Button>
                                    {replayCheckResults && (
                                        <Text type="secondary">
                                            {gLang(
                                                'ticketOperate.judgementQuickCreate.replayCheckSummary',
                                                {
                                                    valid: replayCheckValidCount,
                                                    invalid: replayCheckInvalidCount,
                                                }
                                            )}
                                        </Text>
                                    )}
                                </Space>
                                {replayCheckResults && (
                                    <Alert
                                        type={replayCheckInvalidCount > 0 ? 'warning' : 'success'}
                                        showIcon
                                        message={gLang(
                                            'ticketOperate.judgementQuickCreate.replayCheckResult'
                                        )}
                                        description={
                                            <Space wrap size={[8, 8]}>
                                                {replayCheckResults.map(item => (
                                                    <Tag
                                                        key={item.replayId}
                                                        color={item.valid ? 'green' : 'red'}
                                                    >
                                                        {item.replayId}
                                                        {item.message ? ` ${item.message}` : ''}
                                                    </Tag>
                                                ))}
                                            </Space>
                                        }
                                    />
                                )}
                            </Space>
                        </Form.Item>
                    </Form>
                    <Space wrap>
                        <Button icon={<RobotOutlined />} onClick={generateDraft} loading={drafting}>
                            {gLang('ticketOperate.judgementQuickCreate.generateDraft')}
                        </Button>
                        <Button type="primary" loading={creating} onClick={createCase}>
                            {gLang('ticketOperate.judgementQuickCreate.createCase')}
                        </Button>
                    </Space>
                </Space>
            )}
        </Card>
    );
};
