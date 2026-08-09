import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    App,
    Alert,
    Button,
    Card,
    Checkbox,
    Col,
    Descriptions,
    Form,
    Input,
    Row,
    Segmented,
    Space,
    Spin,
    Statistic,
    Tabs,
    Tag,
    Typography,
} from 'antd';
import { ApartmentOutlined, ReloadOutlined } from '@ant-design/icons';
import { fetchData, submitData } from '@common/axiosConfig';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import AdminTicketTidLink from '../../../../../components/AdminTicketTidLink';
import JudgementDiscussion from '@common/components/Judgement/JudgementDiscussion';
import { JUDGEMENT_STATUS_TAG_COLOR } from '@common/components/Judgement/judgementStatusColor';
import JudgementFinalizationForm from '@common/components/Judgement/JudgementFinalizationForm';
import { gLang } from '@common/language';
import {
    FinalizeJudgementRequest,
    JudgementCaseAdminDto,
    JudgementCaseDetailDto,
    JudgementCaseStatus,
    JudgementMessageDto,
    RequestJudgementAdmissionRequest,
} from '@ecuc/shared/types/judgement.types';
import { Ticket, TicketStatus, TicketType } from '@ecuc/shared/types/ticket.types';
import {
    notifyTicketCountUpdate,
    notifyTicketStatusUpdate,
} from '@common/hooks/useTicketStatusUpdate';

const { Paragraph, Text } = Typography;
const jLang = (path: string, params?: { [key: string]: string | number }) =>
    gLang(`judgement.${path}`, params);

type DetailResponse = JudgementCaseDetailDto & { EPF_code: number };

type JudgementPreviewCardProps = {
    ticket?: Ticket;
    previewEnabled: boolean;
    setPreviewEnabled: (enabled: boolean) => void;
    onRefresh?: () => void | Promise<void>;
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

const formatTime = (value?: string | null) => (value ? dateFormatter.format(new Date(value)) : '-');

const isFinished = (status?: JudgementCaseStatus) =>
    status
        ? [JudgementCaseStatus.Published, JudgementCaseStatus.ForceClosed].includes(status)
        : false;

export const JudgementPreviewCard: React.FC<JudgementPreviewCardProps> = ({
    ticket,
    previewEnabled,
    setPreviewEnabled,
    onRefresh,
}) => {
    const { message: messageApi } = App.useApp();
    const [detail, setDetail] = useState<JudgementCaseDetailDto | null>(null);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submittingFlagMessageId, setSubmittingFlagMessageId] = useState<number | null>(null);
    const [admissionForm] = Form.useForm<RequestJudgementAdmissionRequest>();
    const [finalForm] = Form.useForm<FinalizeJudgementRequest>();

    const caseId = Number(ticket?.judgementCaseId || 0);

    const loadDetail = useCallback(async () => {
        if (!caseId) return;
        setLoading(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${caseId}`,
                method: 'GET',
            });
            if (response.EPF_code === 200) {
                setDetail(response);
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || jLang('preview.loadFailed'));
        } finally {
            setLoading(false);
        }
    }, [caseId, messageApi]);

    useEffect(() => {
        setDetail(null);
        finalForm.resetFields();
        admissionForm.resetFields();
        if (ticket?.type === TicketType.Judgement && caseId > 0) {
            void loadDetail();
        }
    }, [admissionForm, caseId, finalForm, loadDetail, ticket?.type]);

    const caseInfo = detail?.case as JudgementCaseAdminDto | undefined;
    const currentStage = caseInfo?.currentStage;
    const finalized = isFinished(currentStage);

    const voteSummary = detail?.case.voteSummary;
    const violationPercent = useMemo(() => {
        const total = voteSummary?.total || 0;
        if (!total) return 0;
        return Math.round(((voteSummary?.violation || 0) / total) * 100);
    }, [voteSummary]);

    const updateMessageFlags = async (
        msg: JudgementMessageDto,
        key: 'isPinned' | 'isKeyEvidence'
    ) => {
        if (!detail) return;
        setSubmittingFlagMessageId(msg.id);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/messages/${msg.id}/flags`,
                method: 'POST',
                data: { [key]: !msg[key] },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
            }
        } catch (error: any) {
            messageApi.error(
                error.response?.data?.EPF_description || jLang('preview.flagUpdateFailed')
            );
        } finally {
            setSubmittingFlagMessageId(null);
        }
    };

    const requestAdmission = async (values: RequestJudgementAdmissionRequest) => {
        if (!detail) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/admission-request`,
                method: 'POST',
                data: values,
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                admissionForm.resetFields();
                messageApi.success(jLang('preview.admissionRequestSuccess'));
            }
        } catch (error: any) {
            messageApi.error(
                error.response?.data?.EPF_description || jLang('preview.admissionRequestFailed')
            );
        } finally {
            setSubmitting(false);
        }
    };

    const finalizeCase = async (values: FinalizeJudgementRequest) => {
        if (!detail || !ticket?.tid) return;
        setSubmitting(true);
        try {
            const response = (await submitData({
                url: `/judgement/admin/cases/${detail.case.id}/finalize`,
                method: 'POST',
                data: values,
                successMessage: 'judgement.preview.finalizeSuccess',
                setIsFormDisabled: setSubmitting,
                setIsModalOpen: () => {},
                messageApi,
            })) as DetailResponse;
            if (response.EPF_code === 200) {
                setDetail(response);
                notifyTicketStatusUpdate(Number(ticket.tid), TicketStatus.Accept);
                notifyTicketCountUpdate();
                await onRefresh?.();
            }
        } catch (error: any) {
            if (!error.response?.data?.EPF_description) {
                messageApi.error(jLang('preview.finalizeFailed'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    if (!ticket || ticket.type !== TicketType.Judgement) return null;

    return (
        <Card
            title={
                <Space>
                    <ApartmentOutlined />
                    {jLang('preview.title')}
                </Space>
            }
            extra={
                <Space wrap>
                    <Segmented
                        size="small"
                        value={previewEnabled ? 'preview' : 'ticket'}
                        options={[
                            { label: jLang('preview.title'), value: 'preview' },
                            { label: jLang('preview.normalTicket'), value: 'ticket' },
                        ]}
                        onChange={value => setPreviewEnabled(value === 'preview')}
                    />
                    <Button
                        size="small"
                        icon={<ReloadOutlined />}
                        loading={loading}
                        onClick={loadDetail}
                    >
                        {jLang('preview.refresh')}
                    </Button>
                </Space>
            }
        >
            {!caseId ? (
                <Alert
                    type="warning"
                    showIcon
                    message={jLang('preview.missingCaseMessage')}
                    description={jLang('preview.missingCaseDescription')}
                />
            ) : !previewEnabled ? (
                <Alert
                    type="info"
                    showIcon
                    message={jLang('preview.disabledMessage')}
                    description={jLang('preview.disabledDescription')}
                />
            ) : (
                <Spin spinning={loading}>
                    {detail && caseInfo ? (
                        <Space direction="vertical" size={16} style={{ width: '100%' }}>
                            <Descriptions size="small" bordered column={{ xs: 1, md: 2 }}>
                                <Descriptions.Item label={jLang('preview.caseLabel')}>
                                    <Space wrap>
                                        <Text strong>#{caseInfo.id}</Text>
                                        <Tag
                                            color={
                                                JUDGEMENT_STATUS_TAG_COLOR[caseInfo.currentStage]
                                            }
                                        >
                                            {STATUS_TEXT[caseInfo.currentStage]}
                                        </Tag>
                                    </Space>
                                </Descriptions.Item>
                                <Descriptions.Item label={jLang('preview.judgementTicketLabel')}>
                                    <AdminTicketTidLink tid={ticket.tid} />
                                </Descriptions.Item>
                                <Descriptions.Item label={jLang('preview.sourceTicketLabel')}>
                                    <AdminTicketTidLink tid={caseInfo.sourceTid} />
                                </Descriptions.Item>
                                <Descriptions.Item label={jLang('preview.partiesLabel')}>
                                    {jLang('preview.partiesValue', {
                                        plaintiff: caseInfo.plaintiffEcid,
                                        defendant: caseInfo.defendantEcid,
                                    })}
                                </Descriptions.Item>
                            </Descriptions>

                            <Row gutter={[12, 12]}>
                                <Col xs={12} md={6}>
                                    <Statistic
                                        title={jLang('preview.juryVotes')}
                                        value={voteSummary?.total || 0}
                                        suffix={jLang('preview.votesSuffix')}
                                    />
                                </Col>
                                <Col xs={12} md={6}>
                                    <Statistic
                                        title={jLang('preview.violationTrend')}
                                        value={violationPercent}
                                        suffix="%"
                                    />
                                </Col>
                                <Col xs={12} md={6}>
                                    <Statistic
                                        title={jLang('preview.violationConfirmed')}
                                        value={voteSummary?.violation || 0}
                                    />
                                </Col>
                                <Col xs={12} md={6}>
                                    <Statistic
                                        title={jLang('preview.insufficientEvidence')}
                                        value={voteSummary?.insufficientEvidence || 0}
                                    />
                                </Col>
                            </Row>

                            <Tabs
                                className="ec-judgement-preview-tabs"
                                items={[
                                    {
                                        key: 'discussion',
                                        label: jLang('preview.records'),
                                        children: (
                                            <JudgementDiscussion
                                                mode="admin"
                                                caseId={detail.case.id}
                                                detail={detail}
                                                nestedInTab
                                                onDetailChange={setDetail}
                                                onToggleMessageFlag={updateMessageFlags}
                                                submittingFlagMessageId={submittingFlagMessageId}
                                            />
                                        ),
                                    },
                                    {
                                        key: 'admission',
                                        label: jLang('preview.admission'),
                                        children: (
                                            <Space
                                                direction="vertical"
                                                size={16}
                                                style={{ width: '100%' }}
                                            >
                                                <Alert
                                                    type="info"
                                                    showIcon
                                                    message={jLang('preview.admissionIntroTitle')}
                                                    description={jLang(
                                                        'preview.admissionIntroDescription'
                                                    )}
                                                />
                                                {detail.admission?.requestedAt && (
                                                    <Alert
                                                        type={
                                                            detail.admission.confirmedAt
                                                                ? 'success'
                                                                : 'warning'
                                                        }
                                                        showIcon
                                                        message={
                                                            detail.admission.confirmedAt
                                                                ? jLang(
                                                                      'preview.admissionConfirmed'
                                                                  )
                                                                : jLang('preview.admissionPending')
                                                        }
                                                        description={
                                                            detail.admission.confirmedAt
                                                                ? jLang('preview.confirmedAt', {
                                                                      time: formatTime(
                                                                          detail.admission
                                                                              .confirmedAt
                                                                      ),
                                                                  })
                                                                : jLang('preview.requestedAt', {
                                                                      time: formatTime(
                                                                          detail.admission
                                                                              .requestedAt
                                                                      ),
                                                                  })
                                                        }
                                                    />
                                                )}
                                                {detail.admission?.statement && (
                                                    <Card
                                                        size="small"
                                                        title={jLang('preview.submittedContent')}
                                                    >
                                                        <Paragraph
                                                            style={{ whiteSpace: 'pre-wrap' }}
                                                        >
                                                            {detail.admission.statement}
                                                        </Paragraph>
                                                        <AttachmentPreview
                                                            attachments={
                                                                detail.admission.attachments
                                                            }
                                                        />
                                                    </Card>
                                                )}
                                                <Form
                                                    form={admissionForm}
                                                    layout="vertical"
                                                    onFinish={requestAdmission}
                                                    initialValues={{
                                                        requireReflectionImage: true,
                                                        prompt: jLang(
                                                            'preview.admissionPromptDefault'
                                                        ),
                                                    }}
                                                >
                                                    <Form.Item
                                                        name="prompt"
                                                        label={jLang(
                                                            'preview.admissionPromptLabel'
                                                        )}
                                                        rules={[
                                                            {
                                                                required: true,
                                                                message: jLang(
                                                                    'preview.admissionPromptRequired'
                                                                ),
                                                            },
                                                        ]}
                                                    >
                                                        <Input.TextArea rows={5} />
                                                    </Form.Item>
                                                    <Form.Item
                                                        name="requireReflectionImage"
                                                        valuePropName="checked"
                                                    >
                                                        <Checkbox>
                                                            {jLang(
                                                                'preview.requireReflectionImage'
                                                            )}
                                                        </Checkbox>
                                                    </Form.Item>
                                                    <Button
                                                        type="primary"
                                                        htmlType="submit"
                                                        loading={submitting}
                                                        disabled={Boolean(
                                                            finalized ||
                                                            detail.admission?.confirmedAt
                                                        )}
                                                    >
                                                        {detail.admission?.confirmedAt
                                                            ? jLang('preview.admissionSubmitted')
                                                            : detail.admission?.requestedAt
                                                              ? jLang(
                                                                    'preview.updateAdmissionRequest'
                                                                )
                                                              : jLang(
                                                                    'preview.startAdmissionRequest'
                                                                )}
                                                    </Button>
                                                </Form>
                                            </Space>
                                        ),
                                    },
                                    {
                                        key: 'finalize',
                                        label: jLang('preview.finalize'),
                                        children: (
                                            <JudgementFinalizationForm
                                                form={finalForm}
                                                caseInfo={caseInfo}
                                                disabled={finalized}
                                                submitting={submitting}
                                                onFinish={finalizeCase}
                                            />
                                        ),
                                    },
                                ]}
                            />
                        </Space>
                    ) : (
                        <Alert type="info" showIcon message={jLang('preview.loadingCase')} />
                    )}
                </Spin>
            )}
        </Card>
    );
};
