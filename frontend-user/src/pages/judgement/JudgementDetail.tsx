import React, { useEffect, useMemo, useState } from 'react';
import {
    App,
    Alert,
    Button,
    Card,
    Checkbox,
    Descriptions,
    Form,
    Input,
    Progress,
    Radio,
    Result,
    Skeleton,
    Space,
    Switch,
    Tag,
    Typography,
    Upload,
} from 'antd';
import {
    BellFilled,
    BellOutlined,
    FileTextOutlined,
    TeamOutlined,
    UploadOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import usePageTitle from '@common/hooks/usePageTitle';
import { useUploadProps } from '@common/utils/uploadUtils';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import { PageBackLink, PageShell } from '@common/components/PageLayout';
import JudgementDiscussion from '@common/components/Judgement/JudgementDiscussion';
import {
    buildWitnessAliasMap,
    formatJudgementWitnessSideLabel,
    getJudgementActorTagColor,
    getJudgementRoleTagClassName,
    resolveWitnessAlias,
} from '@common/components/Judgement/judgementRoleUi';
import { JUDGEMENT_STATUS_TAG_COLOR } from '@common/components/Judgement/judgementStatusColor';
import { useAuth } from '@common/contexts/AuthContext';
import { gLang } from '@common/language';
import FeedbackSettingsModal from '../feedback/components/FeedbackSettingsModal';
import PublicMaterialSubmissionNoticeModal from './components/PublicMaterialSubmissionNoticeModal';
import {
    ConfirmJudgementAdmissionRequest,
    JudgementActorRole,
    JudgementCaseDetailDto,
    JudgementCaseStatus,
    JudgementRebindDefaultAction,
    JudgementRebindRequirementDto,
    JudgementRebindRequirementStatus,
    JudgementWitnessSlotDto,
    JudgementWitnessStatus,
    JudgementVoteVerdict,
} from '@ecuc/shared/types/judgement.types';
import './Judgement.css';

const { Paragraph, Text, Title } = Typography;
const jLang = (path: string) => gLang(`judgement.consent.${path}`);
const judgementLang = (path: string, params?: Record<string, string | number>) =>
    gLang(`judgement.${path}`, params);
const JUDGEMENT_PRODUCT_NAME = '公开裁议厅';
const FEEDBACK_SETTINGS_NOTICE_PATTERN = /反馈设置|绑定 ECID|服内账号|发言资格/;
const JURY_POSITIVE_NOTICE_PATTERN = /^满足陪审资格/;

type DetailResponse = JudgementCaseDetailDto & { EPF_code: number };
type AdmissionDetail = NonNullable<JudgementCaseDetailDto['admission']> & {
    declinedAt?: string | null;
    declineReason?: string | null;
};

const STATUS_TEXT: Record<JudgementCaseStatus, string> = {
    [JudgementCaseStatus.Evidence]: '冷静举证期',
    [JudgementCaseStatus.Debate]: '自由辩论期',
    [JudgementCaseStatus.PendingJudgement]: '等待终判',
    [JudgementCaseStatus.Published]: '已公示',
    [JudgementCaseStatus.ForceClosed]: '已关闭',
};

const VOTE_TEXT: Record<JudgementVoteVerdict, string> = {
    [JudgementVoteVerdict.Violation]: '认为违规',
    [JudgementVoteVerdict.NotViolation]: '认为不违规',
    [JudgementVoteVerdict.InsufficientEvidence]: '证据不足',
};

const VIEWER_ROLE_TEXT: Record<JudgementActorRole, string> = {
    [JudgementActorRole.Plaintiff]: '举报方',
    [JudgementActorRole.Defendant]: '被举报方',
    [JudgementActorRole.Witness]: '协同见证',
    [JudgementActorRole.Jury]: '陪审员',
    [JudgementActorRole.Public]: '旁听玩家',
    [JudgementActorRole.Admin]: '管理员',
};

const REBIND_ROLE_TEXT: Record<
    JudgementActorRole.Plaintiff | JudgementActorRole.Defendant,
    string
> = {
    [JudgementActorRole.Plaintiff]: '举报方',
    [JudgementActorRole.Defendant]: '被举报方',
};

const REBIND_STATUS_TEXT: Record<JudgementRebindRequirementStatus, string> = {
    [JudgementRebindRequirementStatus.Pending]: '等待补绑',
    [JudgementRebindRequirementStatus.Claimed]: '已按超时处理',
    [JudgementRebindRequirementStatus.Resolved]: '已补绑',
    [JudgementRebindRequirementStatus.Cancelled]: '已取消',
};

const CLAIM_ACTION_TEXT: Record<JudgementRebindDefaultAction, string> = {
    DEFENDANT_CONFESSION: '执行自动认罪处理',
    PLAINTIFF_WITHDRAWAL: '执行自动撤诉处理',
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

const getRebindClaimActionText = (requirement: JudgementRebindRequirementDto) => {
    if (requirement.claimDefaultAction && CLAIM_ACTION_TEXT[requirement.claimDefaultAction]) {
        return CLAIM_ACTION_TEXT[requirement.claimDefaultAction];
    }
    return requirement.role === JudgementActorRole.Defendant
        ? CLAIM_ACTION_TEXT.DEFENDANT_CONFESSION
        : CLAIM_ACTION_TEXT.PLAINTIFF_WITHDRAWAL;
};

const votePercent = (detail: JudgementCaseDetailDto) => {
    const total = detail.case.voteSummary.total || 0;
    if (!total) return 0;
    return Math.round((detail.case.voteSummary.violation / total) * 100);
};

const consentStatusText = (consented: boolean, decidedAt?: string | null) => {
    if (consented) return '已同意';
    if (decidedAt) return '已拒绝';
    return '未确认';
};

const PartyPill: React.FC<{
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    children: React.ReactNode;
}> = ({ role, children }) => (
    <span
        className={`ec-judgement-party-pill ${
            role === JudgementActorRole.Plaintiff ? 'is-plaintiff' : 'is-defendant'
        }`}
    >
        {children}
    </span>
);

const renderPartyConsent = (
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant,
    consented: boolean,
    decidedAt?: string | null
) => (
    <Space size={6} wrap>
        <PartyPill role={role}>
            {role === JudgementActorRole.Plaintiff ? '举报方' : '被举报方'}
        </PartyPill>
        <Text>{consentStatusText(consented, decidedAt)}</Text>
    </Space>
);

const viewerRoleText = (detail: JudgementCaseDetailDto) =>
    detail.viewer.role === JudgementActorRole.Witness
        ? formatJudgementWitnessSideLabel(detail.viewer.witnessForRole)
        : VIEWER_ROLE_TEXT[detail.viewer.role];

const isAudienceRole = (role: JudgementActorRole) =>
    role === JudgementActorRole.Public || role === JudgementActorRole.Jury;

const getReplyUnavailableText = (detail: JudgementCaseDetailDto) => {
    const notice = detail.viewer.notice || '';
    if (FEEDBACK_SETTINGS_NOTICE_PATTERN.test(notice)) return notice;
    if (detail.case.currentStage === JudgementCaseStatus.ForceClosed) {
        return '案件已关闭，不能继续发言。';
    }
    if (
        detail.case.currentStage === JudgementCaseStatus.Evidence &&
        isAudienceRole(detail.viewer.role)
    ) {
        return '当前处于冷静举证期，仅案件双方和协同见证可提交证据；进入自由辩论期后，陪审员/旁听玩家可在这里评论。';
    }
    if (JURY_POSITIVE_NOTICE_PATTERN.test(notice)) {
        return '当前阶段暂不可评论；投票入口在右侧「陪审投票」卡片。';
    }
    return notice || '当前阶段暂不可发言';
};

const getVoteUnavailableText = (detail: JudgementCaseDetailDto) => {
    if (detail.case.currentStage === JudgementCaseStatus.Evidence) {
        return '投票入口将在自由辩论期开放；当前只展示票数统计。';
    }
    if (
        detail.case.currentStage === JudgementCaseStatus.Published ||
        detail.case.currentStage === JudgementCaseStatus.ForceClosed
    ) {
        return '案件已结束，投票已关闭。';
    }
    if (
        detail.viewer.role === JudgementActorRole.Plaintiff ||
        detail.viewer.role === JudgementActorRole.Defendant
    ) {
        return '案件当事人不能参与陪审投票。';
    }
    if (detail.viewer.role === JudgementActorRole.Witness) {
        return '协同见证不能参与本案陪审投票。';
    }
    if (!detail.viewer.juryEligible) {
        return detail.viewer.notice || '当前账号不具备陪审投票资格。';
    }
    return '当前阶段暂不可投票。';
};

const getParticipantEvidenceGuide = (
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant
) =>
    role === JudgementActorRole.Plaintiff
        ? {
              title: '请在这里上传你要举报的内容',
              message: '把举报理由、附件、回放号和关键时间点补充到本案公开记录中。',
              description:
                  '建议一次说清：被举报行为是什么、发生在哪一局/哪个时间点、为什么你认为它违反玩家守则。截图、视频、回放号、聊天记录等都可以作为附件或说明提交。',
              checklist: [
                  '举报理由：按事实描述，不公开对方隐私信息。',
                  '证据材料：上传截图/视频/PDF/ZIP，并写清对应的回放号、时间戳或片段位置。',
                  '多人共同举报：可以把你的协同见证邀请码发给其他举报者，让他们在裁决大厅填写邀请码加入本案一起裁议。',
              ],
              cta: '去上传举报证据',
          }
        : {
              title: '请在这里回应举报内容',
              message: '把你的抗辩理由、反证附件、回放号和关键时间点补充到本案公开记录中。',
              description:
                  '建议逐条回应争议点：说明当时发生了什么、举报材料哪里不完整或理解有误，并提交能够支持你说法的截图、视频、回放号、聊天记录等材料。',
              checklist: [
                  '抗辩理由：围绕举报内容逐条回应，不公开自己或他人的 ECID、OpenID、昵称等身份信息。',
                  '反证材料：上传截图/视频/PDF/ZIP，并写清对应的回放号、时间戳或片段位置。',
                  '多人协助说明：可以把你的协同见证邀请码发给了解情况的人，让他们在裁决大厅填写邀请码加入本案一起裁议。',
              ],
              cta: '去上传抗辩材料',
          };

const witnessSlotStatus = (slot: JudgementWitnessSlotDto) => {
    if (slot.activeWitness?.status === JudgementWitnessStatus.Active) return '已加入';
    if (slot.cooldownUntil && new Date(slot.cooldownUntil).getTime() > Date.now()) {
        return `冷却至 ${formatTime(slot.cooldownUntil)}`;
    }
    return '可邀请';
};

/** 与详情页布局一致的加载骨架，避免结构跳变 */
const OVERVIEW_DESC_SKELETON_VALUES = [72, 88, 64, 52, 96, 80, 76, 68, 84];

const JudgementDetailSkeletonTimelineItem: React.FC = () => (
    <article className="ec-judgement-timeline-item type-replay">
        <div className="ec-judgement-timeline-axis">
            <span className="ec-judgement-timeline-dot" aria-hidden />
        </div>
        <div className="ec-judgement-timeline-card">
            <div className="ec-judgement-timeline-meta">
                <div className="ec-judgement-timeline-meta-main">
                    <Space wrap size={[8, 6]}>
                        <Skeleton.Button active size="small" style={{ width: 40, minWidth: 40 }} />
                        <Skeleton.Button active size="small" style={{ width: 56, minWidth: 56 }} />
                        <Skeleton.Button active size="small" style={{ width: 56, minWidth: 56 }} />
                    </Space>
                    <Skeleton.Input active size="small" style={{ width: 72 }} />
                </div>
            </div>
            <div className="ec-judgement-timeline-content ec-judgement-timeline-replay-content">
                <div className="ec-judgement-timeline-replay-row">
                    <Skeleton.Input active size="small" style={{ width: 132 }} />
                    <Skeleton.Button active size="small" style={{ width: 56, minWidth: 56 }} />
                </div>
                <Skeleton.Input active size="small" style={{ width: 'min(100%, 320px)' }} />
                <Skeleton
                    active
                    title={false}
                    paragraph={{ rows: 2, width: ['100%', '88%'] }}
                    className="ec-judgement-detail-skeleton-timeline-content"
                />
            </div>
        </div>
    </article>
);

const JudgementDetailSkeleton: React.FC = () => (
    <PageShell
        variant="standard"
        className="ec-judgement-page ec-judgement-detail-page ec-judgement-detail-loading"
    >
        <div className="ec-judgement-detail-layout">
            <div className="ec-judgement-detail-hero-bar">
                <Skeleton.Button active size="small" style={{ width: 132 }} />
                <Skeleton.Button active size="small" style={{ width: 44 }} />
            </div>
            <Skeleton
                active
                title={{ width: '78%' }}
                paragraph={false}
                className="ec-judgement-detail-skeleton-hero-title"
            />
            <Skeleton
                active
                title={false}
                paragraph={{ rows: 2, width: ['100%', '76%'] }}
                className="ec-judgement-detail-skeleton-hero-reason"
            />
            <Card className="ec-judgement-detail-hero-card">
                <div className="ec-judgement-detail-hero-overview">
                    <Skeleton.Input active size="small" style={{ width: 72 }} />
                    <div className="ec-judgement-detail-skeleton-descriptions">
                        {OVERVIEW_DESC_SKELETON_VALUES.map((valueWidth, index) => (
                            <div key={index} className="ec-judgement-detail-skeleton-desc-item">
                                <Skeleton.Input active size="small" style={{ width: 56 }} />
                                <Skeleton.Button
                                    active
                                    size="small"
                                    style={{ width: valueWidth, minWidth: valueWidth }}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </Card>
            <div className="ec-judgement-grid is-full-width">
                <Space
                    direction="vertical"
                    size={12}
                    className="ec-judgement-detail-main"
                    style={{ width: '100%' }}
                >
                    <div className="ec-judgement-detail-discussion-wrap">
                        <Card
                            className={[
                                'ec-judgement-theme-scope',
                                'ec-judgement-discussion-card',
                                'ec-judgement-discussion-unified',
                                'ec-judgement-discussion-no-title',
                            ].join(' ')}
                        >
                            <div className="ec-judgement-discussion-tabs">
                                <div className="ec-judgement-detail-skeleton-tab-row">
                                    <span className="ec-judgement-detail-skeleton-tab is-active">
                                        <Skeleton.Input
                                            active
                                            size="small"
                                            style={{ width: 112 }}
                                        />
                                    </span>
                                    <Skeleton.Input active size="small" style={{ width: 80 }} />
                                    <Skeleton.Input active size="small" style={{ width: 80 }} />
                                </div>
                            </div>
                            <div className="ec-judgement-discussion-panel is-records">
                                <div className="ec-judgement-timeline">
                                    <section className="ec-judgement-timeline-group">
                                        <div className="ec-judgement-timeline-date">
                                            <Skeleton.Input
                                                active
                                                size="small"
                                                style={{ width: 32 }}
                                            />
                                        </div>
                                        <div className="ec-judgement-timeline-track">
                                            <JudgementDetailSkeletonTimelineItem />
                                        </div>
                                    </section>
                                </div>
                            </div>
                            <div className="ec-judgement-discussion-composer-wrap">
                                <div className="ec-judgement-discussion-guard-box ec-judgement-detail-skeleton-guard-box">
                                    <Skeleton
                                        active
                                        title={false}
                                        paragraph={{ rows: 2, width: ['68%', '52%'] }}
                                    />
                                </div>
                            </div>
                        </Card>
                    </div>
                </Space>
            </div>
        </div>
    </PageShell>
);

const JudgementDetail: React.FC = () => {
    const { caseId } = useParams<{ caseId: string }>();
    const navigate = useNavigate();
    usePageTitle(`${JUDGEMENT_PRODUCT_NAME}案件`);
    const [voteForm] = Form.useForm<{ verdict: JudgementVoteVerdict; reason?: string }>();
    const [admissionForm] = Form.useForm<
        ConfirmJudgementAdmissionRequest & { pledgeAccepted?: boolean }
    >();
    const { message: messageApi } = App.useApp();
    const { modal } = App.useApp();
    const { user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [settingsModalOpen, setSettingsModalOpen] = useState(false);
    const [publicMaterialNoticeOpen, setPublicMaterialNoticeOpen] = useState(false);
    const [isUpdatingSubscription, setIsUpdatingSubscription] = useState(false);
    const [isUrgingConsent, setIsUrgingConsent] = useState(false);
    const [admissionFiles, setAdmissionFiles] = useState<string[]>([]);
    const [isAdmissionUploading, setIsAdmissionUploading] = useState(false);
    const [detail, setDetail] = useState<JudgementCaseDetailDto | null>(null);
    const [claimingRebindId, setClaimingRebindId] = useState<number | null>(null);
    const [endingWitnessId, setEndingWitnessId] = useState<number | null>(null);
    const { uploadProps: admissionUploadProps } = useUploadProps(
        3,
        admissionFiles,
        setAdmissionFiles,
        setIsAdmissionUploading
    );

    const loadDetail = async () => {
        if (!caseId) return;
        setLoading(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}`,
                method: 'GET',
            });
            if (response.EPF_code === 200) {
                setDetail(response);
            }
        } catch {
            messageApi.error('案件加载失败');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDetail();
    }, [caseId]);

    const witnessAliasMap = useMemo(
        () =>
            detail?.witnesses
                ? buildWitnessAliasMap(detail.witnesses.slots, detail.messages || [])
                : new Map(),
        [detail?.messages, detail?.witnesses]
    );

    const handleSubscriptionChange = async (openid: string, checked: boolean) => {
        if (!caseId || !openid) return;
        setIsUpdatingSubscription(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/subscription`,
                method: 'POST',
                data: { openid, subscribe: checked },
            });
            if (response.EPF_code === 200) {
                setDetail(prev =>
                    prev
                        ? {
                              ...prev,
                              subscribed: {
                                  ...(prev.subscribed || {}),
                                  ...(response.subscribed || {}),
                              },
                          }
                        : prev
                );
                messageApi.success(checked ? '已订阅本案通知' : '已取消本案通知');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '订阅设置更新失败');
        } finally {
            setIsUpdatingSubscription(false);
        }
    };

    const submitConsent = async (agreed: boolean) => {
        if (!caseId) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/consent`,
                method: 'POST',
                data: { agreed },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success(agreed ? '已同意进入公开裁议' : '已记录拒绝应诉');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '操作失败');
        } finally {
            setSubmitting(false);
        }
    };

    const urgeConsent = async () => {
        if (!caseId) return;
        setIsUrgingConsent(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/consent-urge`,
                method: 'POST',
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('已加急对方应诉，并写入公开记录');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '加急失败');
        } finally {
            setIsUrgingConsent(false);
        }
    };

    const claimRebindDefault = async (requirement: JudgementRebindRequirementDto) => {
        if (!caseId) return;
        setClaimingRebindId(requirement.id);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/rebind-timeout/claim-default`,
                method: 'POST',
                data: { ecid: requirement.ecid },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('已执行补绑逾期处理');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '处理补绑超时失败');
        } finally {
            setClaimingRebindId(null);
        }
    };

    const confirmRebindDefault = (requirement: JudgementRebindRequirementDto) => {
        modal.confirm({
            title: getRebindClaimActionText(requirement),
            content: '确认后会将该当事人的补绑逾期记录写入裁决流程，案件将按自动认罪/撤诉处理。',
            okText: '确认处理',
            okButtonProps: { danger: true },
            cancelText: '取消',
            onOk: () => claimRebindDefault(requirement),
        });
    };

    const confirmRejectConsent = () => {
        const restrictsReportChannel =
            detail?.reporterRefusalRestrictsReportChannel === true &&
            detail.viewer.role === JudgementActorRole.Plaintiff;
        modal.confirm({
            title: '确认拒绝应诉？',
            content: restrictsReportChannel
                ? `拒绝后将失去本案申辩机会，并限制你的游戏违规举报（RP）工单发起权限 ${detail?.reporterRefusalRestrictionDays || 7} 天；到期后自动恢复，管理员仍会依据现有材料继续处理。`
                : '拒绝后将失去本案申辩机会，管理员可能依据现有材料直接处理，并可能扣除信誉分或降低后续举报/申诉优先级。',
            okText: '确认拒绝',
            okButtonProps: { danger: true },
            cancelText: '再想想',
            onOk: () => submitConsent(false),
        });
    };

    const submitVote = async (values: { verdict: JudgementVoteVerdict; reason?: string }) => {
        if (!caseId) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/vote`,
                method: 'POST',
                data: values,
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('陪审投票已记录');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '投票失败');
        } finally {
            setSubmitting(false);
        }
    };

    const submitAdmission = async (
        values: ConfirmJudgementAdmissionRequest & { pledgeAccepted?: boolean }
    ) => {
        if (!caseId) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/admission-confirm`,
                method: 'POST',
                data: {
                    statement: values.statement,
                    attachments: admissionFiles,
                    pledgeAccepted: Boolean(values.pledgeAccepted),
                },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                admissionForm.resetFields();
                setAdmissionFiles([]);
                messageApi.success('认错确认已提交');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '认错确认提交失败');
        } finally {
            setSubmitting(false);
        }
    };

    const declineAdmission = async (reason?: string) => {
        if (!caseId) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/admission-decline`,
                method: 'POST',
                data: { reason: reason?.trim() || undefined },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('已放弃本次认错确认机会');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '放弃认错确认失败');
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDeclineAdmission = () => {
        let reason = '';
        modal.confirm({
            title: '放弃本次认错确认机会？',
            content: (
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    <Text>
                        放弃后会作为公开裁议记录的一部分，管理员会继续依据现有材料与辩论内容终判。
                    </Text>
                    <Input.TextArea
                        rows={3}
                        placeholder="可选：说明你不提交认错确认的原因"
                        onChange={event => {
                            reason = event.target.value;
                        }}
                    />
                </Space>
            ),
            okText: '确认放弃',
            okButtonProps: { danger: true },
            cancelText: '返回填写',
            onOk: () => declineAdmission(reason),
        });
    };

    const endWitness = async (witnessId: number) => {
        if (!caseId) return;
        setEndingWitnessId(witnessId);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/cases/${caseId}/witnesses/${witnessId}/end`,
                method: 'POST',
                data: {},
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('协同见证身份已结束');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '结束协同见证失败');
        } finally {
            setEndingWitnessId(null);
        }
    };

    const confirmEndWitness = (slot: JudgementWitnessSlotDto) => {
        const witness = slot.activeWitness;
        if (!witness) return;
        const witnessId = witness.id;
        const isSelf = detail?.viewer.witnessId === witnessId;
        modal.confirm({
            title: isSelf ? '退出协同见证？' : '结束协同见证邀请？',
            content: '确认后该协同见证将无法继续参与，本席位会进入 24 小时冷却。',
            okText: isSelf ? '确认退出' : '确认结束',
            okButtonProps: { danger: true },
            cancelText: '取消',
            onOk: () => endWitness(witnessId),
        });
    };

    if (!detail && loading) {
        return <JudgementDetailSkeleton />;
    }

    if (!detail) {
        // 整页错误态：案件不存在或暂不可查看，提供返回公开裁议厅的入口
        return (
            <PageShell variant="standard" className="ec-judgement-page">
                <Result
                    status="404"
                    title="404"
                    subTitle={gLang('judgement.detail.notFound')}
                    extra={
                        <Button type="primary" onClick={() => navigate('/judgement')}>
                            {gLang('judgement.detail.backToHall')}
                        </Button>
                    }
                />
            </PageShell>
        );
    }

    const isParticipant =
        detail.viewer.role === JudgementActorRole.Plaintiff ||
        detail.viewer.role === JudgementActorRole.Defendant;
    const participantConsentDecidedAt =
        detail.viewer.role === JudgementActorRole.Plaintiff
            ? detail.case.plaintiffConsentDecidedAt
            : detail.viewer.role === JudgementActorRole.Defendant
              ? detail.case.defendantConsentDecidedAt
              : null;
    const needsConsent =
        isParticipant &&
        !participantConsentDecidedAt &&
        ((detail.viewer.role === JudgementActorRole.Plaintiff && !detail.case.plaintiffConsented) ||
            (detail.viewer.role === JudgementActorRole.Defendant &&
                !detail.case.defendantConsented));
    const hasRefusedConsent =
        isParticipant &&
        Boolean(participantConsentDecidedAt) &&
        ((detail.viewer.role === JudgementActorRole.Plaintiff && !detail.case.plaintiffConsented) ||
            (detail.viewer.role === JudgementActorRole.Defendant &&
                !detail.case.defendantConsented));
    const refusalRestrictsReportChannel =
        detail.reporterRefusalRestrictsReportChannel === true &&
        detail.viewer.role === JudgementActorRole.Plaintiff;
    const admission = detail.admission as AdmissionDetail | null | undefined;
    const admissionPending =
        detail.viewer.role === JudgementActorRole.Defendant &&
        Boolean(admission?.requested) &&
        !admission?.confirmedAt &&
        !admission?.declinedAt;

    // 判断是否需要显示侧边栏
    const hasAdmissionCard = admission?.confirmedAt || admission?.declinedAt || admissionPending;
    const hasVoteCard = detail.case.currentStage !== JudgementCaseStatus.Evidence;
    const showSideCard = hasAdmissionCard || hasVoteCard;

    const pendingRebindRequirements = (detail.rebindRequirements || []).filter(
        requirement => requirement.status === JudgementRebindRequirementStatus.Pending
    );
    const shouldShowWitnessPanel = Boolean(
        detail.witnesses && (detail.witnesses.canManage || detail.witnesses.myWitness)
    );
    const visibleWitnessSlots =
        detail.witnesses?.slots.filter(slot =>
            detail.witnesses?.canManage
                ? true
                : slot.activeWitness?.id === detail.witnesses?.myWitness?.id || Boolean(slot.canEnd)
        ) || [];
    const replyUnavailableText = getReplyUnavailableText(detail);
    const primaryOpenid = user?.openid;
    const subscribedMap = detail.subscribed || {};
    const canTogglePrimarySubscription = primaryOpenid
        ? subscribedMap[primaryOpenid] !== undefined
        : false;
    const isPrimarySubscribed = primaryOpenid ? subscribedMap[primaryOpenid] === true : false;
    const shouldShowSettingsAction = FEEDBACK_SETTINGS_NOTICE_PATTERN.test(replyUnavailableText);
    const voteUnavailableText = getVoteUnavailableText(detail);
    const participantEvidenceGuide =
        detail.viewer.role === JudgementActorRole.Plaintiff ||
        detail.viewer.role === JudgementActorRole.Defendant
            ? getParticipantEvidenceGuide(detail.viewer.role)
            : null;
    const participantWitnessInviteSlots =
        participantEvidenceGuide && detail.witnesses?.canManage
            ? detail.witnesses.slots.filter(
                  slot => slot.ownerRole === detail.viewer.role && Boolean(slot.inviteCode)
              )
            : [];
    const showParticipantEvidenceGuide =
        Boolean(participantEvidenceGuide) &&
        !needsConsent &&
        !hasRefusedConsent &&
        detail.viewer.canReply;
    const consentUrgency = detail.consentUrgency;
    const consentUrgencyTargetText =
        consentUrgency?.targetRole === JudgementActorRole.Defendant ? '被举报方' : '举报方';
    const consentUrgencyDescription = consentUrgency
        ? consentUrgency.blackholed
            ? `${consentUrgencyTargetText}已因多次未应诉受到临时限制，应诉后系统会自动解除。`
            : consentUrgency.canUrge
              ? `系统会给${consentUrgencyTargetText}发送服内邮件，并在公开证据与发言中记录本次加急。`
              : consentUrgency.nextAvailableAt
                ? `${consentUrgency.notice} 当前累计加急 ${consentUrgency.urgeCount} 次。`
                : consentUrgency.notice
        : '';
    const scrollToDiscussion = () => {
        document
            .querySelector('.ec-judgement-detail-discussion-wrap')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <PageShell
            variant="standard"
            className="ec-judgement-page ec-judgement-detail-page ec-judgement-theme-scope"
        >
            <React.Fragment key="judgement-message-holder"></React.Fragment>
            <React.Fragment key="judgement-modal-holder"></React.Fragment>
            <React.Fragment key="judgement-upload-message-holder"></React.Fragment>
            <FeedbackSettingsModal
                open={settingsModalOpen}
                onClose={() => setSettingsModalOpen(false)}
            />
            <PublicMaterialSubmissionNoticeModal
                open={publicMaterialNoticeOpen}
                onClose={() => setPublicMaterialNoticeOpen(false)}
            />
            <div className="ec-judgement-detail-layout">
                <div className="ec-judgement-detail-hero-bar">
                    <PageBackLink
                        className="ec-judgement-detail-back-link"
                        to="/judgement"
                        label={JUDGEMENT_PRODUCT_NAME}
                    />
                    {canTogglePrimarySubscription && primaryOpenid && (
                        <Switch
                            checked={isPrimarySubscribed}
                            loading={isUpdatingSubscription}
                            checkedChildren={<BellFilled />}
                            unCheckedChildren={<BellOutlined />}
                            title={isPrimarySubscribed ? '取消订阅本案' : '订阅本案'}
                            onChange={() =>
                                handleSubscriptionChange(primaryOpenid, !isPrimarySubscribed)
                            }
                        />
                    )}
                </div>
                <Title level={1} className="ec-judgement-detail-hero-title">
                    {detail.case.publicTitle}
                </Title>
                <Paragraph type="secondary" className="ec-judgement-detail-hero-reason">
                    {detail.case.reason}
                </Paragraph>
                <Card className="ec-judgement-detail-hero-card">
                    <div className="ec-judgement-detail-hero-overview">
                        <Text strong className="ec-judgement-detail-hero-overview-label">
                            案件概览
                        </Text>
                        <Descriptions
                            column={{ xs: 1, sm: 2, lg: 3 }}
                            size="small"
                            className="ec-judgement-detail-descriptions ec-judgement-detail-hero-descriptions"
                        >
                            <Descriptions.Item label="阶段">
                                <Tag color={JUDGEMENT_STATUS_TAG_COLOR[detail.case.currentStage]}>
                                    {STATUS_TEXT[detail.case.currentStage]}
                                </Tag>
                            </Descriptions.Item>
                            <Descriptions.Item label="案件编号">
                                #{detail.case.id}
                            </Descriptions.Item>
                            <Descriptions.Item label="当前身份">
                                <Tag
                                    color={getJudgementActorTagColor(
                                        detail.viewer.role,
                                        detail.viewer.witnessForRole
                                    )}
                                    className={getJudgementRoleTagClassName(
                                        detail.viewer.role,
                                        detail.viewer.witnessForRole
                                    )}
                                >
                                    {viewerRoleText(detail)}
                                </Tag>
                            </Descriptions.Item>
                            <Descriptions.Item label="裁议工单">
                                #{detail.case.tid}
                            </Descriptions.Item>
                            <Descriptions.Item label="举证截止">
                                {formatTime(detail.case.evidenceDeadline)}
                            </Descriptions.Item>
                            <Descriptions.Item label="辩论截止">
                                {formatTime(detail.case.debateDeadline)}
                            </Descriptions.Item>
                            <Descriptions.Item label="公示到期">
                                {formatTime(detail.case.publishUntil)}
                            </Descriptions.Item>
                            <Descriptions.Item label="举报方确认">
                                {renderPartyConsent(
                                    JudgementActorRole.Plaintiff,
                                    detail.case.plaintiffConsented,
                                    detail.case.plaintiffConsentDecidedAt
                                )}
                            </Descriptions.Item>
                            <Descriptions.Item label="被举报方确认">
                                {renderPartyConsent(
                                    JudgementActorRole.Defendant,
                                    detail.case.defendantConsented,
                                    detail.case.defendantConsentDecidedAt
                                )}
                            </Descriptions.Item>
                            {detail.case.mutualConsentAcceleratedAt && (
                                <Descriptions.Item
                                    label={judgementLang('schedule.mutualConsentAccelerated')}
                                >
                                    <Space size={6} wrap>
                                        <Tag color="processing">
                                            {judgementLang('schedule.mutualConsentAccelerated')}
                                        </Tag>
                                        <Text type="secondary">
                                            {judgementLang('schedule.mutualConsentAcceleratedAt', {
                                                time: formatTime(
                                                    detail.case.mutualConsentAcceleratedAt
                                                ),
                                            })}
                                        </Text>
                                    </Space>
                                </Descriptions.Item>
                            )}
                        </Descriptions>
                    </div>
                </Card>

                <div className={`ec-judgement-grid${showSideCard ? '' : ' is-full-width'}`}>
                    <Space
                        direction="vertical"
                        size={12}
                        className="ec-judgement-detail-main"
                        style={{ width: '100%' }}
                    >
                        {detail.case.mutualConsentAcceleratedAt && (
                            <Alert
                                type="info"
                                showIcon
                                message={judgementLang('schedule.mutualConsentAccelerated')}
                                description={judgementLang(
                                    'schedule.mutualConsentAcceleratedDescription'
                                )}
                            />
                        )}
                        {detail.case.finalVerdict && (
                            <Alert
                                type="success"
                                showIcon
                                message={`终判：${detail.case.resultStatus || '已裁决'}`}
                                description={detail.case.finalVerdict}
                            />
                        )}
                        {detail.case.closeReason && (
                            <Alert
                                type="warning"
                                showIcon
                                message="案件已关闭"
                                description={detail.case.closeReason}
                            />
                        )}

                        {pendingRebindRequirements.length > 0 && (
                            <Card className="ec-judgement-panel-card" title="补绑要求">
                                <Alert
                                    type="warning"
                                    showIcon
                                    message="强制解绑后 7 天内需要补绑"
                                    description="当事人通过找回账号触发强制解绑后，应在 7 天内补绑工单并回到裁决事件处理；逾期后案件将按自动认罪/撤诉处理。"
                                    style={{ marginBottom: 16 }}
                                />
                                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                                    {pendingRebindRequirements.map(requirement => (
                                        <Card size="small" key={requirement.id}>
                                            <Space
                                                wrap
                                                align="start"
                                                style={{
                                                    justifyContent: 'space-between',
                                                    width: '100%',
                                                }}
                                            >
                                                <Space direction="vertical" size={4}>
                                                    <Space wrap>
                                                        <Tag
                                                            color={getJudgementActorTagColor(
                                                                requirement.role
                                                            )}
                                                            className={getJudgementRoleTagClassName(
                                                                requirement.role
                                                            )}
                                                        >
                                                            {REBIND_ROLE_TEXT[requirement.role]}
                                                        </Tag>
                                                        <Tag color="warning">
                                                            {REBIND_STATUS_TEXT[requirement.status]}
                                                        </Tag>
                                                    </Space>
                                                    <Text type="secondary">
                                                        补绑截止：
                                                        {formatTime(requirement.deadlineAt)}
                                                    </Text>
                                                    {requirement.reason && (
                                                        <Text type="secondary">
                                                            原因：{requirement.reason}
                                                        </Text>
                                                    )}
                                                </Space>
                                                {requirement.canClaimDefault ? (
                                                    <Button
                                                        danger
                                                        loading={
                                                            claimingRebindId === requirement.id
                                                        }
                                                        onClick={() =>
                                                            confirmRebindDefault(requirement)
                                                        }
                                                    >
                                                        {getRebindClaimActionText(requirement)}
                                                    </Button>
                                                ) : (
                                                    <Tag>未到超时处理时间</Tag>
                                                )}
                                            </Space>
                                        </Card>
                                    ))}
                                </Space>
                            </Card>
                        )}

                        {consentUrgency && (
                            <Alert
                                type={consentUrgency.canUrge ? 'warning' : 'info'}
                                showIcon
                                message={`${consentUrgencyTargetText}尚未应诉`}
                                description={consentUrgencyDescription}
                                action={
                                    <Button
                                        type="primary"
                                        size="small"
                                        loading={isUrgingConsent}
                                        disabled={!consentUrgency.canUrge}
                                        onClick={urgeConsent}
                                    >
                                        加急应诉
                                    </Button>
                                }
                                className="ec-judgement-panel-card"
                            />
                        )}

                        {shouldShowWitnessPanel && detail.witnesses && (
                            <Card className="ec-judgement-panel-card" title="协同见证">
                                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                                    {detail.witnesses.canManage && (
                                        <Alert
                                            type="info"
                                            showIcon
                                            message="每方可邀请协同见证参与举证和辩论"
                                            description={`当前上限：举报方 ${detail.witnesses.plaintiffLimit} 人，被举报方 ${detail.witnesses.defendantLimit} 人。`}
                                        />
                                    )}
                                    {detail.witnesses.myWitness && (
                                        <Alert
                                            type="success"
                                            showIcon
                                            message={`你正在作为${formatJudgementWitnessSideLabel(detail.witnesses.myWitness.ownerRole)}参与本案`}
                                            description="你可以按对应一方身份提交证据和抗辩，但不能管理其他协同见证。"
                                            action={
                                                <Button
                                                    danger
                                                    loading={
                                                        endingWitnessId ===
                                                        detail.witnesses.myWitness.id
                                                    }
                                                    onClick={() => {
                                                        const slot = detail.witnesses?.slots.find(
                                                            item =>
                                                                item.activeWitness?.id ===
                                                                detail.witnesses?.myWitness?.id
                                                        );
                                                        if (slot) confirmEndWitness(slot);
                                                    }}
                                                >
                                                    退出
                                                </Button>
                                            }
                                        />
                                    )}
                                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                                        {visibleWitnessSlots.map(slot => (
                                            <Card size="small" key={slot.id}>
                                                <Space
                                                    wrap
                                                    align="start"
                                                    style={{
                                                        justifyContent: 'space-between',
                                                        width: '100%',
                                                    }}
                                                >
                                                    <Space direction="vertical" size={4}>
                                                        <Space wrap>
                                                            <Tag
                                                                color={getJudgementActorTagColor(
                                                                    JudgementActorRole.Witness,
                                                                    slot.ownerRole
                                                                )}
                                                                className={getJudgementRoleTagClassName(
                                                                    JudgementActorRole.Witness,
                                                                    slot.ownerRole
                                                                )}
                                                            >
                                                                {formatJudgementWitnessSideLabel(
                                                                    slot.ownerRole
                                                                )}
                                                            </Tag>
                                                            <Tag>席位 #{slot.slotIndex}</Tag>
                                                            <Tag>{witnessSlotStatus(slot)}</Tag>
                                                        </Space>
                                                        {slot.inviteCode && (
                                                            <Text>
                                                                邀请码：
                                                                <Text code>{slot.inviteCode}</Text>
                                                            </Text>
                                                        )}
                                                        {slot.activeWitness && (
                                                            <Text type="secondary">
                                                                {resolveWitnessAlias(
                                                                    witnessAliasMap,
                                                                    slot.activeWitness
                                                                ) ||
                                                                    gLang('judgement.role.witness')}
                                                                {' · '}
                                                                已于{' '}
                                                                {formatTime(
                                                                    slot.activeWitness.joinedAt
                                                                )}{' '}
                                                                加入
                                                            </Text>
                                                        )}
                                                    </Space>
                                                    {slot.canEnd &&
                                                        slot.activeWitness &&
                                                        detail.viewer.witnessId !==
                                                            slot.activeWitness.id && (
                                                            <Button
                                                                danger
                                                                loading={
                                                                    endingWitnessId ===
                                                                    slot.activeWitness.id
                                                                }
                                                                onClick={() =>
                                                                    confirmEndWitness(slot)
                                                                }
                                                            >
                                                                结束邀请
                                                            </Button>
                                                        )}
                                                </Space>
                                            </Card>
                                        ))}
                                    </Space>
                                </Space>
                            </Card>
                        )}

                        {needsConsent && (
                            <Alert
                                type="warning"
                                showIcon
                                message="进入公开裁议前需要确认规则"
                                description={
                                    <>
                                        <div>
                                            {refusalRestrictsReportChannel
                                                ? `确认后即同意本案公开展示脱敏后的案情、证据与辩论记录，并接受管理员基于最终处理结论执行处罚或信誉分变动。作为举报方拒绝应诉会失去本案申辩机会，并限制游戏违规举报（RP）工单发起权限 ${detail.reporterRefusalRestrictionDays || 7} 天。`
                                                : '确认后即同意本案公开展示脱敏后的案情、证据与辩论记录，并接受管理员基于最终处理结论执行处罚或信誉分变动。拒绝应诉会失去本案申辩机会，并可能扣除信誉分。'}
                                        </div>
                                        <Button
                                            type="link"
                                            style={{ padding: 0, height: 'auto', marginTop: 4 }}
                                            onClick={() => setPublicMaterialNoticeOpen(true)}
                                        >
                                            {jLang('publicMaterialNoticeLink')}
                                        </Button>
                                    </>
                                }
                                action={
                                    <Space wrap>
                                        <Button
                                            type="primary"
                                            loading={submitting}
                                            onClick={() => submitConsent(true)}
                                        >
                                            同意并应诉
                                        </Button>
                                        <Button
                                            danger
                                            loading={submitting}
                                            onClick={confirmRejectConsent}
                                        >
                                            拒绝应诉
                                        </Button>
                                    </Space>
                                }
                            />
                        )}

                        {hasRefusedConsent && (
                            <Alert
                                type="warning"
                                showIcon
                                message="你已拒绝本案公开应诉"
                                description={
                                    refusalRestrictsReportChannel
                                        ? `本案不再开放你的抗辩入口。系统已限制你的游戏违规举报（RP）工单发起权限 ${detail.reporterRefusalRestrictionDays || 7} 天，到期后自动恢复；管理员会依据现有公开材料、原工单记录与规则继续处理。`
                                        : '本案不再开放你的抗辩入口。管理员会依据现有公开材料、原工单记录与规则继续处理，拒绝记录可能影响信誉分或后续举报/申诉优先级。'
                                }
                            />
                        )}

                        {showParticipantEvidenceGuide && participantEvidenceGuide && (
                            <Card
                                className="ec-judgement-panel-card ec-judgement-participant-guide-card"
                                title={
                                    <Space size={8}>
                                        <UploadOutlined />
                                        {participantEvidenceGuide.title}
                                    </Space>
                                }
                            >
                                <Space direction="vertical" size={14} style={{ width: '100%' }}>
                                    <Alert
                                        type="info"
                                        showIcon
                                        message={participantEvidenceGuide.message}
                                        description={participantEvidenceGuide.description}
                                    />
                                    <div className="ec-judgement-participant-guide-list">
                                        {participantEvidenceGuide.checklist.map(item => (
                                            <div
                                                className="ec-judgement-participant-guide-item"
                                                key={item}
                                            >
                                                <FileTextOutlined />
                                                <Text>{item}</Text>
                                            </div>
                                        ))}
                                    </div>
                                    {participantWitnessInviteSlots.length > 0 && (
                                        <div className="ec-judgement-participant-invite-box">
                                            <Space direction="vertical" size={8}>
                                                <Text strong>
                                                    <TeamOutlined /> 协同见证邀请码
                                                </Text>
                                                <Text type="secondary">
                                                    发给一起参与举报/说明的人，对方可在裁决大厅填写邀请码加入本案。
                                                </Text>
                                                <Space wrap>
                                                    {participantWitnessInviteSlots.map(slot => (
                                                        <Tag
                                                            color="cyan"
                                                            key={slot.id}
                                                            className="ec-judgement-participant-invite-tag"
                                                        >
                                                            席位 #{slot.slotIndex}:{' '}
                                                            <Text code>{slot.inviteCode}</Text>
                                                        </Tag>
                                                    ))}
                                                </Space>
                                            </Space>
                                        </div>
                                    )}
                                    <Space wrap>
                                        <Button
                                            type="primary"
                                            icon={<UploadOutlined />}
                                            onClick={scrollToDiscussion}
                                        >
                                            {participantEvidenceGuide.cta}
                                        </Button>
                                        <Button onClick={() => setPublicMaterialNoticeOpen(true)}>
                                            查看公开材料注意事项
                                        </Button>
                                    </Space>
                                </Space>
                            </Card>
                        )}
                    </Space>

                    <div className="ec-judgement-detail-discussion-wrap">
                        <JudgementDiscussion
                            caseId={Number(caseId)}
                            detail={detail}
                            title=""
                            onDetailChange={setDetail}
                            unavailableText={replyUnavailableText}
                            showSettingsAction={shouldShowSettingsAction}
                            onOpenSettings={() => setSettingsModalOpen(true)}
                        />
                    </div>

                    {showSideCard && (
                        <Space direction="vertical" size={12} className="ec-judgement-side-card">
                            {admission?.confirmedAt && (
                                <Card
                                    className="ec-judgement-detail-admission-card is-confirmed"
                                    title="认错确认"
                                    extra={
                                        <Tag color="success">
                                            {gLang('judgement.admissionStatus.submitted')}
                                        </Tag>
                                    }
                                >
                                    <Text
                                        type="secondary"
                                        className="ec-judgement-detail-admission-meta"
                                    >
                                        提交于 {formatTime(admission.confirmedAt)}
                                    </Text>
                                    {admission.statement && (
                                        <div className="ec-judgement-detail-admission-body">
                                            <Paragraph
                                                style={{ whiteSpace: 'pre-wrap', margin: 0 }}
                                            >
                                                {admission.statement}
                                            </Paragraph>
                                        </div>
                                    )}
                                    {!!admission.attachments?.length && (
                                        <AttachmentPreview attachments={admission.attachments} />
                                    )}
                                </Card>
                            )}

                            {admission?.declinedAt && (
                                <Card
                                    className="ec-judgement-detail-admission-card is-declined"
                                    title="认错确认"
                                    extra={
                                        <Tag color="default">
                                            {gLang('judgement.admissionStatus.waived')}
                                        </Tag>
                                    }
                                >
                                    <Text
                                        type="secondary"
                                        className="ec-judgement-detail-admission-meta"
                                    >
                                        处理于 {formatTime(admission.declinedAt)}
                                    </Text>
                                    {admission.declineReason && (
                                        <div className="ec-judgement-detail-admission-body">
                                            <Text
                                                type="secondary"
                                                className="ec-judgement-detail-admission-label"
                                            >
                                                放弃说明
                                            </Text>
                                            <Paragraph
                                                style={{ whiteSpace: 'pre-wrap', margin: 0 }}
                                            >
                                                {admission.declineReason}
                                            </Paragraph>
                                        </div>
                                    )}
                                </Card>
                            )}

                            {admissionPending && (
                                <Card
                                    className="ec-judgement-detail-admission-card is-pending"
                                    title="认错确认"
                                    extra={
                                        <Tag color="warning">
                                            {gLang('judgement.admissionStatus.pending')}
                                        </Tag>
                                    }
                                >
                                    <Paragraph
                                        type="secondary"
                                        className="ec-judgement-detail-admission-intro"
                                    >
                                        管理员给你保留了一次主动认错与说明的机会。提交后会作为公开裁议记录的一部分，管理员会在终判时一并参考。
                                    </Paragraph>
                                    {admission?.prompt && (
                                        <div className="ec-judgement-detail-admission-body is-prompt">
                                            <Text
                                                type="secondary"
                                                className="ec-judgement-detail-admission-label"
                                            >
                                                管理员说明
                                            </Text>
                                            <Paragraph
                                                style={{ whiteSpace: 'pre-wrap', margin: 0 }}
                                            >
                                                {admission.prompt}
                                            </Paragraph>
                                        </div>
                                    )}
                                    <Form
                                        form={admissionForm}
                                        layout="vertical"
                                        onFinish={submitAdmission}
                                        className="ec-judgement-detail-admission-form"
                                    >
                                        <Form.Item
                                            name="statement"
                                            label="认错确认内容"
                                            rules={[
                                                { required: true, message: '请填写认错确认内容' },
                                            ]}
                                        >
                                            <Input.TextArea
                                                rows={4}
                                                placeholder="示例：我已理解本案争议点，承认相关行为/表达存在问题，后续不会断章取义、隐瞒上下文或重复提交误导性材料。"
                                            />
                                        </Form.Item>
                                        <Form.Item
                                            label={
                                                admission?.requireReflectionImage
                                                    ? '检讨/手写材料图片（必传）'
                                                    : '检讨/手写材料图片（可选）'
                                            }
                                            required={admission?.requireReflectionImage}
                                        >
                                            <Upload {...admissionUploadProps}>
                                                <Button
                                                    icon={<UploadOutlined />}
                                                    loading={isAdmissionUploading}
                                                    disabled={isAdmissionUploading}
                                                    size="small"
                                                >
                                                    上传材料
                                                </Button>
                                            </Upload>
                                        </Form.Item>
                                        <Form.Item
                                            name="pledgeAccepted"
                                            valuePropName="checked"
                                            rules={[
                                                {
                                                    validator: (_, value) =>
                                                        value
                                                            ? Promise.resolve()
                                                            : Promise.reject(
                                                                  new Error('请先确认认错承诺')
                                                              ),
                                                },
                                            ]}
                                        >
                                            <Checkbox className="ec-judgement-detail-admission-pledge">
                                                我确认以上内容由本人真实作出；我承认本案中被指出的问题，后续不会断章取义、隐瞒关键上下文、伪造材料或以重复举报/申诉扰乱处理流程。
                                            </Checkbox>
                                        </Form.Item>
                                        <Space wrap size={8}>
                                            <Button
                                                type="primary"
                                                htmlType="submit"
                                                loading={submitting}
                                                disabled={isAdmissionUploading}
                                                size="small"
                                            >
                                                提交认错确认
                                            </Button>
                                            <Button
                                                danger
                                                htmlType="button"
                                                loading={submitting}
                                                onClick={confirmDeclineAdmission}
                                                size="small"
                                            >
                                                拒绝/放弃
                                            </Button>
                                        </Space>
                                    </Form>
                                </Card>
                            )}

                            {detail.case.currentStage !== JudgementCaseStatus.Evidence && (
                                <Card className="ec-judgement-detail-vote-card" title="陪审投票">
                                    <div className="ec-judgement-detail-vote-block">
                                        <div className="ec-judgement-detail-vote-head">
                                            <Text strong>{detail.case.voteSummary.total} 票</Text>
                                            <Text type="secondary">
                                                违规倾向 {votePercent(detail)}%
                                            </Text>
                                        </div>
                                        <Progress
                                            percent={votePercent(detail)}
                                            size="small"
                                            showInfo={false}
                                            className="ec-judgement-detail-vote-progress"
                                        />
                                        <div className="ec-judgement-detail-vote-stats">
                                            <Text type="secondary">
                                                违规 {detail.case.voteSummary.violation}
                                            </Text>
                                            <Text type="secondary">
                                                不违规 {detail.case.voteSummary.notViolation}
                                            </Text>
                                            <Text type="secondary">
                                                证据不足{' '}
                                                {detail.case.voteSummary.insufficientEvidence}
                                            </Text>
                                        </div>
                                        {!detail.viewer.canVote && !detail.myVote && (
                                            <Alert
                                                type="info"
                                                showIcon
                                                message="当前不能投票"
                                                description={voteUnavailableText}
                                                className="ec-judgement-detail-vote-alert"
                                            />
                                        )}
                                        {detail.viewer.canVote && !detail.myVote && (
                                            <Alert
                                                type="info"
                                                showIcon
                                                message="投票入口"
                                                description="请选择倾向并提交陪审投票。"
                                                className="ec-judgement-detail-vote-alert"
                                            />
                                        )}
                                        {detail.myVote && (
                                            <Alert
                                                type="success"
                                                message={`你已投票：${VOTE_TEXT[detail.myVote.verdict]}`}
                                                className="ec-judgement-detail-vote-alert"
                                            />
                                        )}
                                        {detail.viewer.canVote && !detail.myVote && (
                                            <Form
                                                form={voteForm}
                                                layout="vertical"
                                                onFinish={submitVote}
                                            >
                                                <Form.Item
                                                    name="verdict"
                                                    rules={[
                                                        {
                                                            required: true,
                                                            message: '请选择投票倾向',
                                                        },
                                                    ]}
                                                    style={{ marginBottom: 8 }}
                                                >
                                                    <Radio.Group
                                                        optionType="button"
                                                        buttonStyle="solid"
                                                        size="small"
                                                    >
                                                        {Object.values(JudgementVoteVerdict).map(
                                                            verdict => (
                                                                <Radio.Button
                                                                    value={verdict}
                                                                    key={verdict}
                                                                >
                                                                    {VOTE_TEXT[verdict]}
                                                                </Radio.Button>
                                                            )
                                                        )}
                                                    </Radio.Group>
                                                </Form.Item>
                                                <Form.Item
                                                    name="reason"
                                                    label="理由（可选）"
                                                    style={{ marginBottom: 8 }}
                                                >
                                                    <Input.TextArea rows={2} />
                                                </Form.Item>
                                                <Button
                                                    htmlType="submit"
                                                    loading={submitting}
                                                    size="small"
                                                >
                                                    提交投票
                                                </Button>
                                            </Form>
                                        )}
                                    </div>
                                </Card>
                            )}
                        </Space>
                    )}
                </div>
            </div>
        </PageShell>
    );
};

export default JudgementDetail;
