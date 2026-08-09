// 玩家侧工单详情页面

import {
    Alert,
    App,
    Button,
    Card,
    Checkbox,
    Form,
    Popconfirm,
    Space,
    Spin,
    Typography,
    Upload,
    theme,
} from 'antd';
import { fetchData, submitData } from '@common/axiosConfig';
import React, { useEffect, useRef, useState } from 'react';
import { gLang } from '@common/language';
import TicketDetailComponent from '../../components/TicketDetailComponent';
import { Link, useParams } from 'react-router';
import { useUploadProps } from '@common/utils/uploadUtils';
import AttachmentUploadStatus from '@common/components/Feedback/AttachmentUploadStatus';
import { AuditOutlined, ClockCircleOutlined, UploadOutlined } from '@ant-design/icons';
import TextArea from 'antd/es/input/TextArea';
import { Ticket, TicketStatus, TicketType } from '@ecuc/shared/types/ticket.types';
import PageMeta from '../../components/PageMeta/PageMeta';
import { generateUserTicketMeta } from '@common/utils/ticketMeta.utils';
import FeedbackRecommendationCard from './components/FeedbackRecommendationCard';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import TicketRatingCard from './components/TicketRatingCard';
import { isSpecialTicketChannel } from '@ecuc/shared/constants/special-ticket-channel.constants';
import { PageShell } from '@common/components/PageLayout';
import { RecruitmentInterviewStatusCard } from './components/RecruitmentInterviewStatusCard';
import { useTicketLiveUpdates } from '@common/hooks/useTicketLiveUpdates';

const TicketDetail = () => {
    const { tid } = useParams();
    const { token } = theme.useToken();
    const { message: messageApi, modal } = App.useApp();
    const [isSpinning, setIsSpinning] = useState(false);
    const [form] = Form.useForm();
    const [ticket, setTicket] = useState<Ticket | undefined>();
    const [isFormDisabled, setIsFormDisabled] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [admissionFiles, setAdmissionFiles] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [isAdmissionUploading, setIsAdmissionUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<{
        fileName: string;
        percent: number;
    } | null>(null);
    const [admissionUploadProgress, setAdmissionUploadProgress] = useState<{
        fileName: string;
        percent: number;
    } | null>(null);
    const [isAdmissionFormDisabled, setIsAdmissionFormDisabled] = useState(false);
    const [doRefresh, setDoRefresh] = useState<boolean>(false);
    const [isJudgementConsentSubmitting, setIsJudgementConsentSubmitting] = useState(false);
    const { freshDetailIds } = useTicketLiveUpdates(tid, ticket, setTicket);
    const lastReportedReadDetailId = useRef(0);

    const { uploadProps } = useUploadProps(
        10,
        uploadedFiles,
        setUploadedFiles,
        setIsUploading,
        setUploadProgress
    );
    const { uploadProps: admissionUploadProps } = useUploadProps(
        10,
        admissionFiles,
        setAdmissionFiles,
        setIsAdmissionUploading,
        setAdmissionUploadProgress
    );

    useEffect(() => {
        lastReportedReadDetailId.current = 0;
        setTicket(undefined);
        setIsSpinning(true);
        fetchData({
            url: '/ticket/detail',
            method: 'GET',
            data: { tid: tid },
            setData: setTicket,
            setSpin: setIsSpinning,
        }).then(() => setDoRefresh(false));
    }, [doRefresh, tid]);

    useEffect(() => {
        if (
            !tid ||
            !ticket ||
            ticket.creator_openid.startsWith('EC-') ||
            [TicketType.Feedback, TicketType.Judgement, TicketType.ManualReview].includes(ticket.type)
        ) {
            return;
        }

        const lastVisibleStaffReplyId = Math.max(
            0,
            ...(ticket.details ?? [])
                .filter(detail => detail.isOfficial)
                .map(detail => Number(detail.id) || 0)
        );
        if (lastVisibleStaffReplyId <= lastReportedReadDetailId.current) return;

        let cancelled = false;
        const reportRead = async () => {
            if (document.visibilityState === 'hidden') return;
            try {
                await fetchData({
                    url: '/ticket/detail/read',
                    method: 'POST',
                    data: { tid, lastReadDetailId: lastVisibleStaffReplyId },
                    silentError: true,
                });
                if (!cancelled) lastReportedReadDetailId.current = lastVisibleStaffReplyId;
            } catch {
                // 已读上报失败不影响查看工单；下次刷新或新消息到达时会重试。
            }
        };

        void reportRead();
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') void reportRead();
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [tid, ticket]);

    // 更新工单详情
    const updateTicketDetail = async () => {
        await fetchData({
            url: '/ticket/detail',
            method: 'GET',
            data: { tid: tid },
            setData: updatedTicket => {
                setTicket(updatedTicket);
            },
        });
    };

    const showRpRejectGuide =
        ticket?.type === TicketType.ReportPlayer &&
        [TicketStatus.Reject, TicketStatus.AutoReject].includes(ticket.status);
    const admissionClosed =
        ticket &&
        [
            TicketStatus.AutoAccept,
            TicketStatus.AutoReject,
            TicketStatus.Reject,
            TicketStatus.Accept,
            TicketStatus.UserCancel,
        ].includes(ticket.status);
    const showJudgementGuide =
        ticket && ticket.type !== TicketType.Judgement && Number(ticket.judgementCaseId || 0) > 0;
    const judgementAttendance = ticket?.judgementAttendance;

    const submitJudgementAttendance = async (agreed: boolean) => {
        if (!judgementAttendance?.caseId) return;
        setIsJudgementConsentSubmitting(true);
        try {
            await fetchData({
                url: `/judgement/cases/${judgementAttendance.caseId}/consent`,
                method: 'POST',
                data: { agreed },
            });
            messageApi.success(agreed ? '已同意出席公开裁议' : '已记录拒绝出席');
            await updateTicketDetail();
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '出席状态更新失败');
        } finally {
            setIsJudgementConsentSubmitting(false);
        }
    };

    const confirmRejectJudgementAttendance = () => {
        modal.confirm({
            title: gLang('ticketDetail.judgementGuide.declineConfirmTitle'),
            content: gLang('ticketDetail.judgementGuide.declineConfirmContent'),
            okText: gLang('ticketDetail.judgementGuide.declineConfirmOk'),
            okButtonProps: { danger: true },
            cancelText: '再想想',
            onOk: () => submitJudgementAttendance(false),
        });
    };

    return (
        <PageShell variant="standard">
            {/* 动态页面 Meta 信息 */}
            {ticket && <PageMeta {...generateUserTicketMeta(ticket)} url={window.location.href} />}

            <Spin spinning={isSpinning} fullscreen />
            <Space direction="vertical" style={{ width: '100%' }}>
                <TicketDetailComponent
                    ticket={ticket}
                    isAdmin={false}
                    freshDetailIds={freshDetailIds}
                />
                {ticket?.type === TicketType.Application && (
                    <RecruitmentInterviewStatusCard
                        tid={ticket.tid}
                        refreshKey={ticket.details?.length}
                    />
                )}
                {showJudgementGuide && (
                    <Card
                        style={{
                            width: '100%',
                            border: `1px solid ${token.colorWarningBorder}`,
                            borderRadius: 8,
                            background: token.colorWarningBg,
                            boxShadow: token.boxShadowTertiary,
                        }}
                        styles={{ body: { padding: 20 } }}
                    >
                        <Space direction="vertical" size={14} style={{ width: '100%' }}>
                            <Space size={10} align="center">
                                <AuditOutlined
                                    style={{
                                        fontSize: 'var(--ec-font-lg)',
                                        color: token.colorWarningText,
                                    }}
                                />
                                <Typography.Title
                                    level={4}
                                    style={{ margin: 0, color: token.colorText }}
                                >
                                    {gLang('ticketDetail.judgementGuide.title')}
                                </Typography.Title>
                            </Space>
                            <Alert
                                type={
                                    judgementAttendance?.status === 'CONSENTED'
                                        ? 'success'
                                        : judgementAttendance?.status === 'DECLINED'
                                          ? 'error'
                                          : 'warning'
                                }
                                showIcon
                                message={
                                    judgementAttendance?.status === 'CONSENTED'
                                        ? gLang('ticketDetail.judgementGuide.acceptedMessage')
                                        : judgementAttendance?.status === 'DECLINED'
                                          ? gLang('ticketDetail.judgementGuide.declinedMessage')
                                          : gLang('ticketDetail.judgementGuide.message')
                                }
                                description={
                                    judgementAttendance?.status === 'DECLINED'
                                        ? gLang('ticketDetail.judgementGuide.declinedDescription')
                                        : gLang('ticketDetail.judgementGuide.description')
                                }
                            />
                            <Space direction="vertical" size={8} style={{ width: '100%' }}>
                                <Typography.Text style={{ color: token.colorText }}>
                                    <ClockCircleOutlined style={{ marginRight: 8 }} />
                                    {gLang('ticketDetail.judgementGuide.deadline')}
                                </Typography.Text>
                                <Typography.Text type="secondary">
                                    {gLang('ticketDetail.judgementGuide.originalTicketDone')}
                                </Typography.Text>
                            </Space>
                            <Space wrap>
                                {judgementAttendance?.status === 'PENDING' && (
                                    <>
                                        <Button
                                            type="primary"
                                            loading={isJudgementConsentSubmitting}
                                            onClick={() => submitJudgementAttendance(true)}
                                        >
                                            {gLang('ticketDetail.judgementGuide.acceptAttendance')}
                                        </Button>
                                        <Button
                                            danger
                                            loading={isJudgementConsentSubmitting}
                                            onClick={confirmRejectJudgementAttendance}
                                        >
                                            {gLang('ticketDetail.judgementGuide.declineAttendance')}
                                        </Button>
                                    </>
                                )}
                                <Link to={`/judgement/${ticket.judgementCaseId}`}>
                                    <Button
                                        type={
                                            judgementAttendance?.status === 'PENDING'
                                                ? 'default'
                                                : 'primary'
                                        }
                                        icon={<AuditOutlined />}
                                    >
                                        {gLang('ticketDetail.judgementGuide.goToCase')}
                                    </Button>
                                </Link>
                                <Link to="/judgement">
                                    <Button>{gLang('ticketDetail.judgementGuide.goToHall')}</Button>
                                </Link>
                            </Space>
                        </Space>
                    </Card>
                )}
                {ticket?.type === TicketType.Argument && ticket.admission?.requested && (
                    <Card title="认错确认" style={{ width: '100%' }}>
                        {ticket.admission.confirmedAt ? (
                            <Space direction="vertical" size={12} style={{ width: '100%' }}>
                                <Alert
                                    type="success"
                                    showIcon
                                    message="你已提交认错确认"
                                    description={`提交时间：${ticket.admission.confirmedAt}`}
                                />
                                {ticket.admission.statement && (
                                    <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                                        {ticket.admission.statement}
                                    </Typography.Paragraph>
                                )}
                                <AttachmentPreview attachments={ticket.admission.attachments} />
                            </Space>
                        ) : (
                            <Space direction="vertical" size={16} style={{ width: '100%' }}>
                                <Alert
                                    type="info"
                                    showIcon
                                    message="客服给你保留了一次主动认错与补充说明的机会"
                                    description={
                                        ticket.admission.prompt ||
                                        '请确认本次申诉中是否存在表达不完整、断章取义、遗漏关键事实或证据理解偏差，并写明你之后会如何避免。提交后会作为本工单处理依据。'
                                    }
                                />
                                {admissionClosed ? (
                                    <Alert
                                        type="warning"
                                        showIcon
                                        message="工单已结束，不能再提交认错确认"
                                    />
                                ) : (
                                    <Form
                                        layout="vertical"
                                        disabled={isAdmissionFormDisabled}
                                        onFinish={async values => {
                                            await submitData({
                                                data: {
                                                    tid,
                                                    statement: values.statement,
                                                    attachments: admissionFiles,
                                                    pledgeAccepted: Boolean(values.pledgeAccepted),
                                                },
                                                url: '/ticket/admission-confirm',
                                                successMessage: 'ticketDetail.success',
                                                method: 'POST',
                                                setIsFormDisabled: setIsAdmissionFormDisabled,
                                                setIsModalOpen: () => {},
                                            });
                                            setAdmissionFiles([]);
                                            await updateTicketDetail();
                                        }}
                                    >
                                        <Form.Item
                                            name="statement"
                                            label="认错确认内容"
                                            extra="建议说明：你承认的问题、之前材料哪里不完整或容易误导、后续承诺，以及希望客服如何继续处理。"
                                            rules={[
                                                { required: true, message: '请填写认错确认内容' },
                                            ]}
                                        >
                                            <TextArea autoSize={{ minRows: 4, maxRows: 8 }} />
                                        </Form.Item>
                                        <Form.Item
                                            label={
                                                ticket.admission.requireReflectionImage
                                                    ? '检讨/说明材料（必传）'
                                                    : '附件'
                                            }
                                            extra="最多十个 100MB 以下的图片、视频、PDF 或 ZIP，上传完成后再提交。"
                                            name="admissionFiles"
                                            valuePropName="fileList"
                                            getValueFromEvent={e =>
                                                Array.isArray(e) ? e : e?.fileList || []
                                            }
                                            rules={
                                                ticket.admission.requireReflectionImage
                                                    ? [
                                                          {
                                                              validator: () =>
                                                                  admissionFiles.length > 0
                                                                      ? Promise.resolve()
                                                                      : Promise.reject(
                                                                            new Error(
                                                                                '请上传检讨/说明材料'
                                                                            )
                                                                        ),
                                                          },
                                                      ]
                                                    : undefined
                                            }
                                        >
                                            <Upload
                                                {...admissionUploadProps}
                                                showUploadList={false}
                                            >
                                                <Button
                                                    icon={<UploadOutlined />}
                                                    loading={isAdmissionUploading}
                                                    disabled={isAdmissionUploading}
                                                >
                                                    {isAdmissionUploading
                                                        ? gLang('files.uploadingText')
                                                        : gLang('files.btn')}
                                                </Button>
                                            </Upload>
                                        </Form.Item>
                                        <AttachmentUploadStatus
                                            uploadedFiles={admissionFiles}
                                            uploadProgress={admissionUploadProgress}
                                            onRemove={file =>
                                                setAdmissionFiles(currentFiles =>
                                                    currentFiles.filter(
                                                        currentFile => currentFile !== file
                                                    )
                                                )
                                            }
                                        />
                                        <Form.Item
                                            name="pledgeAccepted"
                                            valuePropName="checked"
                                            rules={[
                                                {
                                                    validator: (_, checked) =>
                                                        checked
                                                            ? Promise.resolve()
                                                            : Promise.reject(
                                                                  new Error('请先确认认错承诺')
                                                              ),
                                                },
                                            ]}
                                        >
                                            <Checkbox>
                                                我确认以上内容真实、完整；我理解断章取义、伪造材料或再次误导处理将影响本工单结果，必要时可能进入公开裁议材料。
                                            </Checkbox>
                                        </Form.Item>
                                        <Form.Item>
                                            <Button
                                                type="primary"
                                                htmlType="submit"
                                                loading={isAdmissionFormDisabled}
                                                disabled={isAdmissionUploading}
                                            >
                                                提交认错确认
                                            </Button>
                                        </Form.Item>
                                    </Form>
                                )}
                            </Space>
                        )}
                    </Card>
                )}
                {showRpRejectGuide && (
                    <Card
                        style={{
                            width: '100%',
                            border: `1px solid ${token.colorBorderSecondary}`,
                            borderRadius: 'var(--ec-radius-lg)',
                            overflow: 'hidden',
                            background: `linear-gradient(135deg, ${token.colorBgContainer} 0%, ${token.colorFillQuaternary} 100%)`,
                            boxShadow: token.boxShadowTertiary,
                            backdropFilter: 'blur(12px)',
                        }}
                        styles={{ body: { padding: 24 } }}
                    >
                        <Space direction="vertical" size={16} style={{ width: '100%' }}>
                            <div
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    borderRadius: 999,
                                    padding: '6px 12px',
                                    background: token.colorErrorBg,
                                    border: `1px solid ${token.colorErrorBorder}`,
                                    color: token.colorErrorText,
                                    fontWeight: 600,
                                    width: 'fit-content',
                                }}
                            >
                                {gLang('ticketDetail.rpRejectGuide.badge')}
                            </div>

                            <Typography.Title
                                level={3}
                                style={{
                                    margin: 0,
                                    letterSpacing: 0,
                                    color: token.colorText,
                                }}
                            >
                                {gLang('ticketDetail.rpRejectGuide.title')}
                            </Typography.Title>

                            <Typography.Paragraph
                                style={{
                                    marginBottom: 0,
                                    color: token.colorTextSecondary,
                                    fontSize: 'var(--ec-font-md)',
                                }}
                            >
                                {gLang('ticketDetail.rpRejectGuide.desc')}
                            </Typography.Paragraph>

                            <Space direction="vertical" size={10} style={{ width: '100%' }}>
                                {[1, 2, 3, 4].map(index => (
                                    <div
                                        key={index}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 12,
                                            borderRadius: 'var(--ec-radius-md)',
                                            padding: '12px 14px',
                                            background: token.colorBgContainer,
                                            border: `1px solid ${token.colorBorderSecondary}`,
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: 24,
                                                height: 24,
                                                borderRadius: 999,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontWeight: 600,
                                                fontSize: 'var(--ec-font-xs)',
                                                color: token.colorTextLightSolid,
                                                background: `linear-gradient(135deg, ${token.colorPrimary} 0%, ${token.colorInfo} 100%)`,
                                                flexShrink: 0,
                                                boxShadow: token.boxShadowTertiary,
                                            }}
                                        >
                                            {index}
                                        </div>
                                        <Typography.Text
                                            style={{
                                                color: token.colorText,
                                                fontSize: 'var(--ec-font-sm)',
                                            }}
                                        >
                                            {gLang(`ticketDetail.rpRejectGuide.reason${index}`)}
                                        </Typography.Text>
                                    </div>
                                ))}
                            </Space>
                        </Space>
                    </Card>
                )}
                {ticket && (
                    <FeedbackRecommendationCard
                        sourceTid={Number(tid)}
                        onDismiss={() => setDoRefresh(true)}
                    />
                )}
                {ticket && [TicketStatus.Accept, TicketStatus.Reject].includes(ticket.status) && (
                    <TicketRatingCard tid={ticket.tid} />
                )}
                {ticket &&
                    [
                        TicketStatus.WaitingAssign,
                        TicketStatus.WaitingReply,
                        TicketStatus.WaitingStaffReply,
                        TicketStatus.Entrust,
                    ].includes(ticket.status) && (
                        <>
                            <Card
                                style={{ width: '100%' }}
                                title={gLang('ticketOperate.addition')}
                                styles={{ body: { paddingBottom: 8 } }}
                            >
                                <Form
                                    form={form}
                                    layout="vertical"
                                    onFinish={async values => {
                                        await submitData({
                                            data: {
                                                tid: tid,
                                                details: values.details,
                                                files: uploadedFiles,
                                            },
                                            url: '/ticket/action',
                                            successMessage: 'ticketDetail.success',
                                            method: 'POST',
                                            setIsFormDisabled: setIsFormDisabled,
                                            setIsModalOpen: () => {},
                                        });
                                        // 清空上传文件列表
                                        setUploadedFiles([]);
                                        form.resetFields();
                                        form.setFieldsValue({ details: '' });
                                        // 只更新工单详情，不刷新整个页面
                                        await updateTicketDetail();
                                    }}
                                    autoComplete="off"
                                    disabled={isFormDisabled}
                                >
                                    <Form.Item
                                        name="details"
                                        label={gLang('ticketDetail.addition')}
                                        rules={[
                                            {
                                                required: true,
                                                message: gLang('required'),
                                            },
                                        ]}
                                    >
                                        <TextArea
                                            autoSize={{ minRows: 2, maxRows: 4 }}
                                            placeholder={gLang(`ticketDetail.additionIntro`)}
                                        />
                                    </Form.Item>
                                    <Form.Item
                                        label={gLang('ticketDetail.attachment')}
                                        extra={gLang('ticketDetail.attachmentIntro')}
                                        name="files"
                                        valuePropName="fileList"
                                        getValueFromEvent={e =>
                                            Array.isArray(e) ? e : e?.fileList || []
                                        }
                                    >
                                        <Upload {...uploadProps} showUploadList={false}>
                                            <Button
                                                icon={<UploadOutlined />}
                                                loading={isUploading}
                                                disabled={isUploading}
                                            >
                                                {isUploading
                                                    ? gLang('files.uploadingText')
                                                    : gLang('files.btn')}
                                            </Button>
                                        </Upload>
                                    </Form.Item>
                                    <AttachmentUploadStatus
                                        uploadedFiles={uploadedFiles}
                                        uploadProgress={uploadProgress}
                                        onRemove={file =>
                                            setUploadedFiles(currentFiles =>
                                                currentFiles.filter(
                                                    currentFile => currentFile !== file
                                                )
                                            )
                                        }
                                    />
                                    <Form.Item>
                                        <Button
                                            type="primary"
                                            htmlType="submit"
                                            disabled={isUploading || isFormDisabled}
                                        >
                                            {gLang('ticketDetail.submit')}
                                        </Button>
                                    </Form.Item>
                                </Form>
                            </Card>
                            {!isSpecialTicketChannel(ticket.type) && (
                                <Popconfirm
                                    title={gLang('ticketDetail.dropConfirm')}
                                    description={gLang('ticketDetail.dropInto')}
                                    onConfirm={() =>
                                        submitData({
                                            data: { tid: tid },
                                            url: '/ticket/drop',
                                            successMessage: 'ticketDetail.dropSuccess',
                                            method: 'GET',
                                            redirectTo: '/ticket',
                                            setIsFormDisabled: () => {},
                                            setIsModalOpen: () => {},
                                        })
                                    }
                                    okText={gLang('ticketDetail.dropConfirmY')}
                                    cancelText={gLang('ticketDetail.dropConfirmN')}
                                >
                                    <Button
                                        type="primary"
                                        size="large"
                                        danger
                                        block
                                        style={{ marginTop: '10px' }}
                                    >
                                        {gLang('ticketDetail.drop')}
                                    </Button>
                                </Popconfirm>
                            )}
                        </>
                    )}
            </Space>
        </PageShell>
    );
};

export default TicketDetail;
