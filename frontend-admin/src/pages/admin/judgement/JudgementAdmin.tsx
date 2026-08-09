import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    App,
    Alert,
    Badge,
    Button,
    Card,
    Checkbox,
    Col,
    DatePicker,
    Descriptions,
    Empty,
    Form,
    Grid,
    Input,
    InputNumber,
    List,
    Popconfirm,
    Row,
    Select,
    Space,
    Table,
    Tabs,
    Tag,
    Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate } from 'react-router';
import { fetchData, submitData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import AdminTicketTidLink from '../../../components/AdminTicketTidLink';
import JudgementDiscussion from '@common/components/Judgement/JudgementDiscussion';
import { JUDGEMENT_STATUS_TAG_COLOR } from '@common/components/Judgement/judgementStatusColor';
import JudgementFinalizationForm, {
    type JudgementPunishmentTemplate,
} from '@common/components/Judgement/JudgementFinalizationForm';
import { AdminPage } from '@common/components/PageLayout';
import {
    AddJudgementWitnessRequest,
    AdminJudgementConsentUrgeResultDto,
    CreateJudgementCaseRequest,
    FinalizeJudgementRequest,
    JudgementActorRole,
    JudgementCaseAdminDto,
    JudgementCaseDetailDto,
    JudgementCaseStatus,
    JudgementConsentStatus,
    JudgementMessageDto,
    JudgementFinalPunishmentType,
    JudgementRebindDefaultAction,
    JudgementRebindRequirementDto,
    JudgementRebindRequirementStatus,
    JudgementWitnessDto,
    JudgementWitnessSlotDto,
    RequestJudgementAdmissionRequest,
    ReputationPenaltyItem,
    UpdateJudgementCaseRequest,
    UpdateJudgementWitnessLimitRequest,
} from '@ecuc/shared/types/judgement.types';
import {
    getPunishmentStandardOptions,
    getPunishmentSuggestionByStandardId,
    type PunishmentFastActionType,
} from '../ticket/ticket-operate/ticket-templates/punishmentStandards';
import './JudgementAdmin.css';
import { ResponsiveModal, ResponsiveDrawer } from '@common/components/Overlay';

const { Paragraph, Text } = Typography;
const JUDGEMENT_PRODUCT_NAME = '公开裁议厅';
const jLang = (path: string, params?: Record<string, string | number>) =>
    gLang(`judgement.${path}`, params);

const getFinalResultStatusText = (status?: string | null) => {
    const statusLabels: Record<string, string> = {
        VIOLATION_CONFIRMED: jLang('preview.resultViolation'),
        NO_VIOLATION: jLang('preview.resultNoViolation'),
        INSUFFICIENT_EVIDENCE: jLang('preview.resultInsufficientEvidence'),
        PARTIALLY_ESTABLISHED: jLang('preview.resultPartial'),
    };
    return statusLabels[status || ''] || jLang('preview.resultStatus');
};

type CaseListResponse = { EPF_code: number; list: JudgementCaseAdminDto[]; total: number };
type DetailResponse = JudgementCaseDetailDto & { EPF_code: number };
type AdminConsentUrgeResponse = AdminJudgementConsentUrgeResultDto & { EPF_code: number };
type StatusFilterKey = 'ALL' | JudgementCaseStatus;
type DashboardStats = Record<StatusFilterKey, number>;
type JudgementSortBy = 'createdAt' | 'updatedAt' | 'votes' | 'replies';
type JudgementSortOrder = 'asc' | 'desc';

const STATUS_FILTER_ITEMS: { key: StatusFilterKey; label: string }[] = [
    { key: 'ALL', label: '全部' },
    { key: JudgementCaseStatus.Evidence, label: '举证' },
    { key: JudgementCaseStatus.Debate, label: '辩论' },
    { key: JudgementCaseStatus.PendingJudgement, label: '待终判' },
    { key: JudgementCaseStatus.Published, label: '已公示' },
    { key: JudgementCaseStatus.ForceClosed, label: '已关闭' },
];

const EMPTY_DASHBOARD_STATS: DashboardStats = {
    ALL: 0,
    [JudgementCaseStatus.Evidence]: 0,
    [JudgementCaseStatus.Debate]: 0,
    [JudgementCaseStatus.PendingJudgement]: 0,
    [JudgementCaseStatus.Published]: 0,
    [JudgementCaseStatus.ForceClosed]: 0,
};

const ADMIN_SORT_OPTIONS: { label: string; value: JudgementSortBy }[] = [
    { label: '创建时间', value: 'createdAt' },
    { label: '更新时间', value: 'updatedAt' },
    { label: '投票数', value: 'votes' },
    { label: '回复数', value: 'replies' },
];

const SORT_ORDER_OPTIONS: { label: string; value: JudgementSortOrder }[] = [
    { label: '从高到低 / 从新到旧', value: 'desc' },
    { label: '从低到高 / 从旧到新', value: 'asc' },
];

const TICKET_TO_JUDGEMENT_PUNISHMENT_TYPE: Record<
    PunishmentFastActionType,
    JudgementFinalPunishmentType
> = {
    warn: JudgementFinalPunishmentType.Warning,
    mute: JudgementFinalPunishmentType.Mute,
    hack: JudgementFinalPunishmentType.Hack,
    ban: JudgementFinalPunishmentType.Ban,
    overwatch: JudgementFinalPunishmentType.Overwatch,
};

type SourcePreview = {
    EPF_code: number;
    tid: number;
    type: string;
    title: string;
    initiator: string;
    target: string;
    existingCaseId?: number | null;
};

type CreateCaseForm = Omit<CreateJudgementCaseRequest, 'evidenceDeadline' | 'debateDeadline'> & {
    evidenceDeadline?: Dayjs;
    debateDeadline?: Dayjs;
};

type CloseForm = { reason: string };
type WitnessLimitForm = {
    plaintiffLimit: number;
    defendantLimit: number;
};
type EditCaseForm = Omit<
    UpdateJudgementCaseRequest,
    'evidenceDeadline' | 'debateDeadline' | 'publishUntil'
> & {
    evidenceDeadline?: Dayjs;
    debateDeadline?: Dayjs;
    publishUntil?: Dayjs;
};

const buildEditCaseFormValues = (currentCase: JudgementCaseAdminDto): EditCaseForm => ({
    sourceTid: currentCase.sourceTid,
    publicTitle: currentCase.publicTitle,
    reason: currentCase.reason,
    adminSummary: currentCase.adminSummary,
    plaintiffEcid: currentCase.plaintiffEcid,
    defendantEcid: currentCase.defendantEcid,
    plaintiffOpenid: currentCase.plaintiffOpenid || '',
    defendantOpenid: currentCase.defendantOpenid || '',
    plaintiffConsentStatus: getConsentStatus(
        currentCase.plaintiffConsented,
        currentCase.plaintiffConsentDecidedAt
    ),
    defendantConsentStatus: getConsentStatus(
        currentCase.defendantConsented,
        currentCase.defendantConsentDecidedAt
    ),
    evidenceDeadline: dayjs(currentCase.evidenceDeadline),
    debateDeadline: dayjs(currentCase.debateDeadline),
    publishUntil: dayjs(currentCase.publishUntil),
    createdBy: currentCase.createdBy,
});

const STATUS_TEXT: Record<JudgementCaseStatus, string> = {
    [JudgementCaseStatus.Evidence]: '冷静举证期',
    [JudgementCaseStatus.Debate]: '自由辩论期',
    [JudgementCaseStatus.PendingJudgement]: '等待终判',
    [JudgementCaseStatus.Published]: '已公示',
    [JudgementCaseStatus.ForceClosed]: '已关闭',
};

const ROLE_TEXT: Record<JudgementActorRole, string> = {
    [JudgementActorRole.Plaintiff]: '举报方',
    [JudgementActorRole.Defendant]: '被举报方',
    [JudgementActorRole.Witness]: '协同见证',
    [JudgementActorRole.Jury]: '陪审员',
    [JudgementActorRole.Public]: '公众',
    [JudgementActorRole.Admin]: '管理员',
};

const ROLE_COLOR: Record<JudgementActorRole, string> = {
    [JudgementActorRole.Plaintiff]: 'orange',
    [JudgementActorRole.Defendant]: 'red',
    [JudgementActorRole.Witness]: 'cyan',
    [JudgementActorRole.Jury]: 'green',
    [JudgementActorRole.Public]: 'blue',
    [JudgementActorRole.Admin]: 'purple',
};

const CONSENT_STATUS_OPTIONS: { label: string; value: JudgementConsentStatus }[] = [
    { label: '未确认', value: 'PENDING' },
    { label: '已同意', value: 'CONSENTED' },
    { label: '已拒绝', value: 'DECLINED' },
];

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
const isFinished = (status: JudgementCaseStatus) =>
    [JudgementCaseStatus.Published, JudgementCaseStatus.ForceClosed].includes(status);
const consentStatusText = (consented: boolean, decidedAt?: string | null) => {
    if (consented) return jLang('list.consentConsented');
    if (decidedAt) return jLang('list.consentDeclined');
    return jLang('list.consentPending');
};
type ConsentBadgeStatus = 'success' | 'warning' | 'error';
const consentStatusPresentation = (
    consented: boolean,
    decidedAt?: string | null
): { label: string; badgeStatus: ConsentBadgeStatus; className: string } => {
    const status = getConsentStatus(consented, decidedAt);
    if (status === 'CONSENTED') {
        return {
            label: jLang('list.consentConsented'),
            badgeStatus: 'success',
            className: 'is-consented',
        };
    }
    if (status === 'DECLINED') {
        return {
            label: jLang('list.consentDeclined'),
            badgeStatus: 'error',
            className: 'is-declined',
        };
    }
    return {
        label: jLang('list.consentPending'),
        badgeStatus: 'warning',
        className: 'is-pending',
    };
};
const PartyPill: React.FC<{
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    children: React.ReactNode;
}> = ({ role, children }) => (
    <span
        className={`ec-admin-judgement-party-pill ${
            role === JudgementActorRole.Plaintiff ? 'is-plaintiff' : 'is-defendant'
        }`}
    >
        {children}
    </span>
);

const partyIdentity = (
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant,
    ecid: string
) => (
    <Space size={6} wrap>
        <PartyPill role={role}>
            {role === JudgementActorRole.Plaintiff ? '举报方' : '被举报方'}
        </PartyPill>
        <Text code>{ecid}</Text>
    </Space>
);
const ConsentStatusItem: React.FC<{
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    consented: boolean;
    decidedAt?: string | null;
}> = ({ role, consented, decidedAt }) => {
    const presentation = consentStatusPresentation(consented, decidedAt);
    return (
        <div className={`ec-admin-judgement-consent-item ${presentation.className}`}>
            <span className="ec-admin-judgement-consent-party">
                {role === JudgementActorRole.Plaintiff ? '举报方' : '被举报方'}
            </span>
            <Badge status={presentation.badgeStatus} text={presentation.label} />
        </div>
    );
};
const ConsentStatusSummary: React.FC<{
    plaintiffConsented: boolean;
    plaintiffConsentDecidedAt?: string | null;
    defendantConsented: boolean;
    defendantConsentDecidedAt?: string | null;
}> = ({
    plaintiffConsented,
    plaintiffConsentDecidedAt,
    defendantConsented,
    defendantConsentDecidedAt,
}) => (
    <div className="ec-admin-judgement-consent-summary">
        <ConsentStatusItem
            role={JudgementActorRole.Plaintiff}
            consented={plaintiffConsented}
            decidedAt={plaintiffConsentDecidedAt}
        />
        <ConsentStatusItem
            role={JudgementActorRole.Defendant}
            consented={defendantConsented}
            decidedAt={defendantConsentDecidedAt}
        />
    </div>
);
const getConsentStatus = (
    consented: boolean,
    decidedAt?: string | null
): JudgementConsentStatus => {
    if (consented) return 'CONSENTED';
    if (decidedAt) return 'DECLINED';
    return 'PENDING';
};
const witnessOwnerText = (role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant) =>
    role === JudgementActorRole.Plaintiff ? '举报方' : '被举报方';
const witnessIdentityText = (witness?: JudgementWitnessDto | null) =>
    witness
        ? [
              witness.ecid ? `ECID: ${witness.ecid}` : '',
              witness.openid ? `OpenID: ${witness.openid}` : '',
          ]
              .filter(Boolean)
              .join(' / ') || '身份已隐藏'
        : '';
const witnessSlotStatus = (slot: JudgementWitnessSlotDto) => {
    if (slot.activeWitness) return '已加入';
    if (slot.cooldownUntil && new Date(slot.cooldownUntil).getTime() > Date.now()) {
        return `冷却至 ${formatTime(slot.cooldownUntil)}`;
    }
    return '可用';
};
const nextActionText = (item: JudgementCaseAdminDto) => {
    if (!item.plaintiffConsentDecidedAt || !item.defendantConsentDecidedAt)
        return '等待双方确认应诉';
    if (!item.plaintiffConsented || !item.defendantConsented) return '一方已拒绝，依据现有材料处理';
    if (item.currentStage === JudgementCaseStatus.Evidence) return '跟进双方举证';
    if (item.currentStage === JudgementCaseStatus.Debate) return '观察陪审投票与辩论';
    if (item.currentStage === JudgementCaseStatus.PendingJudgement) return '需要管理员终判';
    return STATUS_TEXT[item.currentStage];
};

const JudgementAdmin: React.FC = () => {
    const navigate = useNavigate();
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const useCompactList = !screens.xl;
    const { message: messageApi } = App.useApp();
    const [loading, setLoading] = useState(false);
    const [statsLoading, setStatsLoading] = useState(false);
    const [dashboardStats, setDashboardStats] = useState<DashboardStats>(EMPTY_DASHBOARD_STATS);
    const [cases, setCases] = useState<JudgementCaseAdminDto[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [sortBy, setSortBy] = useState<JudgementSortBy>('updatedAt');
    const [sortOrder, setSortOrder] = useState<JudgementSortOrder>('desc');
    const [searchInput, setSearchInput] = useState('');
    const [searchKeyword, setSearchKeyword] = useState('');
    const [activeTab, setActiveTab] = useState('overview');
    const [createOpen, setCreateOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [editFormKey, setEditFormKey] = useState(0);
    const [closeOpen, setCloseOpen] = useState(false);
    const [detail, setDetail] = useState<JudgementCaseDetailDto | null>(null);
    const [preview, setPreview] = useState<SourcePreview | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [adminUrging, setAdminUrging] = useState(false);
    const [claimingRebindId, setClaimingRebindId] = useState<number | null>(null);
    const [submittingFlagMessageId, setSubmittingFlagMessageId] = useState<number | null>(null);
    const [publishingReplayMessageId, setPublishingReplayMessageId] = useState<number | null>(null);
    const [createForm] = Form.useForm<CreateCaseForm>();
    const [finalForm] = Form.useForm<FinalizeJudgementRequest>();
    const [closeForm] = Form.useForm<CloseForm>();
    const [admissionForm] = Form.useForm<RequestJudgementAdmissionRequest>();
    const [witnessAddForm] = Form.useForm<AddJudgementWitnessRequest>();
    const [witnessLimitForm] = Form.useForm<WitnessLimitForm>();
    const caseInfo = detail?.case as JudgementCaseAdminDto | undefined;
    const finalizationPunishmentTemplates = useMemo<JudgementPunishmentTemplate[]>(
        () =>
            getPunishmentStandardOptions().map(option => {
                const suggestion = getPunishmentSuggestionByStandardId(option.value);
                return {
                    id: option.value,
                    label: option.label,
                    punishmentType: TICKET_TO_JUDGEMENT_PUNISHMENT_TYPE[suggestion.action],
                    hours: suggestion.hours,
                    reason: suggestion.reason,
                };
            }),
        []
    );

    const loadCases = async (
        nextPage = page,
        nextPageSize = pageSize,
        status = statusFilter,
        nextSortBy = sortBy,
        nextSortOrder = sortOrder,
        nextSearchKeyword = searchKeyword
    ) => {
        setLoading(true);
        try {
            const response = await fetchData<CaseListResponse>({
                url: '/judgement/admin/cases',
                method: 'GET',
                data: {
                    page: nextPage,
                    pageSize: nextPageSize,
                    sortBy: nextSortBy,
                    sortOrder: nextSortOrder,
                    ...(status !== 'ALL' ? { status } : {}),
                    ...(nextSearchKeyword ? { search: nextSearchKeyword } : {}),
                },
            });
            if (response.EPF_code === 200) {
                setCases(response.list || []);
                setTotal(response.total || 0);
            }
        } finally {
            setLoading(false);
        }
    };

    const loadDashboardStats = useCallback(async () => {
        setStatsLoading(true);
        try {
            const fetchStageTotal = async (status?: JudgementCaseStatus) => {
                const response = await fetchData<CaseListResponse>({
                    url: '/judgement/admin/cases',
                    method: 'GET',
                    data: {
                        page: 1,
                        pageSize: 1,
                        ...(status ? { status } : {}),
                    },
                });
                return response.EPF_code === 200 ? response.total || 0 : 0;
            };

            const stages = [
                JudgementCaseStatus.Evidence,
                JudgementCaseStatus.Debate,
                JudgementCaseStatus.PendingJudgement,
                JudgementCaseStatus.Published,
                JudgementCaseStatus.ForceClosed,
            ] as const;
            const [totalAll, evidence, debate, pending, published, closed] = await Promise.all([
                fetchStageTotal(),
                ...stages.map(stage => fetchStageTotal(stage)),
            ]);

            setDashboardStats({
                ALL: totalAll,
                [JudgementCaseStatus.Evidence]: evidence,
                [JudgementCaseStatus.Debate]: debate,
                [JudgementCaseStatus.PendingJudgement]: pending,
                [JudgementCaseStatus.Published]: published,
                [JudgementCaseStatus.ForceClosed]: closed,
            });
        } finally {
            setStatsLoading(false);
        }
    }, []);

    const refreshAll = async () => {
        await Promise.all([
            loadCases(page, pageSize, statusFilter, sortBy, sortOrder),
            loadDashboardStats(),
        ]);
    };

    const adminUrgeAllConsent = async () => {
        setAdminUrging(true);
        try {
            const response = await fetchData<AdminConsentUrgeResponse>({
                url: '/judgement/admin/cases/consent-urge',
                method: 'POST',
            });
            if (response.EPF_code === 200) {
                messageApi.success(
                    `管理加急完成：扫描 ${response.scannedCases} 个案件，已加急 ${response.urgedTargets} 个未应诉对象，邮件失败 ${response.mailFailed} 个，触发限制 ${response.restrictedTargets} 个，跳过 ${response.skippedTargets} 个。`
                );
                await refreshAll();
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '管理加急失败');
        } finally {
            setAdminUrging(false);
        }
    };

    const loadDetail = async (caseId: number, options: { resetTab?: boolean } = {}) => {
        const response = await fetchData<DetailResponse>({
            url: `/judgement/admin/cases/${caseId}`,
            method: 'GET',
        });
        if (response.EPF_code === 200) {
            setDetail(response);
            if (options.resetTab !== false) {
                setActiveTab('overview');
                finalForm.resetFields();
                closeForm.resetFields();
                admissionForm.resetFields();
                witnessAddForm.resetFields();
                witnessLimitForm.setFieldsValue({
                    plaintiffLimit: response.witnesses?.plaintiffLimit ?? 2,
                    defendantLimit: response.witnesses?.defendantLimit ?? 2,
                });
            }
            setDetailOpen(true);
        }
    };

    useEffect(() => {
        void loadDashboardStats();
        loadCases(1, pageSize, statusFilter, sortBy, sortOrder);
    }, []);

    useEffect(() => {
        if (!detail?.witnesses) return;
        witnessLimitForm.setFieldsValue({
            plaintiffLimit: detail.witnesses.plaintiffLimit,
            defendantLimit: detail.witnesses.defendantLimit,
        });
    }, [detail, witnessLimitForm]);

    const handleStatusChange = (value: string) => {
        setStatusFilter(value);
        setPage(1);
        loadCases(1, pageSize, value, sortBy, sortOrder);
    };

    const handleSearch = (value: string) => {
        const nextSearchKeyword = value.trim();
        setSearchInput(value);
        setSearchKeyword(nextSearchKeyword);
        setPage(1);
        loadCases(1, pageSize, statusFilter, sortBy, sortOrder, nextSearchKeyword);
    };

    const handleSortChange = (nextSortBy: JudgementSortBy, nextSortOrder = sortOrder) => {
        setSortBy(nextSortBy);
        setSortOrder(nextSortOrder);
        setPage(1);
        loadCases(1, pageSize, statusFilter, nextSortBy, nextSortOrder);
    };

    const handleSortOrderChange = (nextSortOrder: JudgementSortOrder) => {
        setSortOrder(nextSortOrder);
        setPage(1);
        loadCases(1, pageSize, statusFilter, sortBy, nextSortOrder);
    };

    const openCreateModal = () => {
        createForm.resetFields();
        setPreview(null);
        setCreateOpen(true);
    };

    const closeCreateModal = () => {
        setCreateOpen(false);
        createForm.resetFields();
        setPreview(null);
    };

    const previewSource = async () => {
        const sourceTid = createForm.getFieldValue('sourceTid');
        if (!sourceTid) {
            messageApi.warning('请先填写原工单 TID');
            return;
        }
        try {
            const response = await fetchData<SourcePreview>({
                url: `/judgement/admin/source-ticket/${sourceTid}`,
                method: 'GET',
            });
            if (response.EPF_code === 200) {
                setPreview(response);
                createForm.setFieldsValue({
                    plaintiffEcid: response.initiator,
                    defendantEcid: response.target,
                    publicTitle: response.title.replace(/^.*?:\s*/, ''),
                });
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '读取原工单失败');
        }
    };

    const createCase = async (values: CreateCaseForm) => {
        const payload: CreateJudgementCaseRequest = {
            ...values,
            evidenceDeadline: values.evidenceDeadline?.toISOString(),
            debateDeadline: values.debateDeadline?.toISOString(),
        };
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: '/judgement/admin/cases',
                method: 'POST',
                data: payload,
            });
            if (response.EPF_code === 200) {
                messageApi.success('案件已创建并发送传唤邮件');
                closeCreateModal();
                createForm.resetFields();
                setPreview(null);
                await loadCases(1, pageSize, statusFilter, sortBy, sortOrder);
                void loadDashboardStats();
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '创建失败');
        } finally {
            setSubmitting(false);
        }
    };

    const openEditCaseModal = () => {
        if (!caseInfo) return;
        setEditFormKey(key => key + 1);
        setEditOpen(true);
    };

    const updateCaseBasicInfo = async (values: EditCaseForm) => {
        if (!detail) return;
        if (!values.evidenceDeadline || !values.debateDeadline || !values.publishUntil) {
            messageApi.warning('请填写完整截止时间');
            return;
        }
        const payload: UpdateJudgementCaseRequest = {
            ...values,
            plaintiffOpenid: values.plaintiffOpenid || null,
            defendantOpenid: values.defendantOpenid || null,
            evidenceDeadline: values.evidenceDeadline.toISOString(),
            debateDeadline: values.debateDeadline.toISOString(),
            publishUntil: values.publishUntil.toISOString(),
        };
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/basic-info`,
                method: 'POST',
                data: payload,
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                setEditOpen(false);
                messageApi.success('案件信息已更新');
                await loadCases(page, pageSize, statusFilter, sortBy, sortOrder);
                void loadDashboardStats();
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '更新案件信息失败');
        } finally {
            setSubmitting(false);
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
                messageApi.success('已向被举报方发起认错确认');
            }
        } finally {
            setSubmitting(false);
        }
    };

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
            messageApi.error(error.response?.data?.EPF_description || '标记更新失败');
        } finally {
            setSubmittingFlagMessageId(null);
        }
    };

    const publishReplay = async (msg: JudgementMessageDto) => {
        if (!detail) return;
        setPublishingReplayMessageId(msg.id);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/messages/${msg.id}/replay-public`,
                method: 'POST',
            });
            if (response.EPF_code === 200) {
                setDetail(response);
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '设为公开失败');
        } finally {
            setPublishingReplayMessageId(null);
        }
    };

    const addPenaltyPreset = (ecid?: string, item = ReputationPenaltyItem.Loser) => {
        const current = finalForm.getFieldValue('penalties') || [];
        finalForm.setFieldValue('penalties', [...current, { ecid, item }]);
    };

    const finalizeCase = async (values: FinalizeJudgementRequest) => {
        if (!detail) return;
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
                await loadCases(page, pageSize, statusFilter, sortBy, sortOrder);
                void loadDashboardStats();
            }
        } catch (error: any) {
            if (!error.response?.data?.EPF_description) {
                messageApi.error(jLang('preview.finalizeFailed'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const forceClose = async (values: CloseForm) => {
        if (!detail) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/force-close`,
                method: 'POST',
                data: { reason: values.reason },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                setCloseOpen(false);
                closeForm.resetFields();
                messageApi.success('案件已关闭');
                await loadCases(page, pageSize, statusFilter, sortBy, sortOrder);
                void loadDashboardStats();
            }
        } finally {
            setSubmitting(false);
        }
    };

    const claimAdminRebindDefault = async (requirement: JudgementRebindRequirementDto) => {
        if (!detail) return;
        setClaimingRebindId(requirement.id);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/rebind-timeout/claim-default`,
                method: 'POST',
                data: { ecid: requirement.ecid },
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('已执行补绑逾期处理');
                await loadCases(page, pageSize, statusFilter, sortBy, sortOrder);
                void loadDashboardStats();
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '处理补绑超时失败');
        } finally {
            setClaimingRebindId(null);
        }
    };

    const addWitness = async (values: AddJudgementWitnessRequest) => {
        if (!detail) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/witnesses`,
                method: 'POST',
                data: values,
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                witnessAddForm.resetFields();
                messageApi.success('协同见证已加入');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '添加协同见证失败');
        } finally {
            setSubmitting(false);
        }
    };

    const endWitnessAdmin = async (witnessId: number) => {
        if (!detail) return;
        setSubmitting(true);
        try {
            const response = await fetchData<DetailResponse>({
                url: `/judgement/admin/cases/${detail.case.id}/witnesses/${witnessId}/end`,
                method: 'POST',
                data: {},
            });
            if (response.EPF_code === 200) {
                setDetail(response);
                messageApi.success('协同见证已移除');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '移除协同见证失败');
        } finally {
            setSubmitting(false);
        }
    };

    const updateWitnessLimits = async (values: WitnessLimitForm) => {
        if (!detail) return;
        const updates: UpdateJudgementWitnessLimitRequest[] = [];
        if (values.plaintiffLimit !== detail.witnesses?.plaintiffLimit) {
            updates.push({ ownerRole: JudgementActorRole.Plaintiff, limit: values.plaintiffLimit });
        }
        if (values.defendantLimit !== detail.witnesses?.defendantLimit) {
            updates.push({ ownerRole: JudgementActorRole.Defendant, limit: values.defendantLimit });
        }
        if (updates.length === 0) {
            messageApi.info('协同见证人数上限没有变化');
            return;
        }
        setSubmitting(true);
        try {
            let latest: DetailResponse | null = null;
            for (const payload of updates) {
                const response = await fetchData<DetailResponse>({
                    url: `/judgement/admin/cases/${detail.case.id}/witness-limit`,
                    method: 'POST',
                    data: payload,
                });
                if (response.EPF_code === 200) latest = response;
            }
            if (latest) {
                setDetail(latest);
                messageApi.success('协同见证人数上限已更新');
            }
        } catch (error: any) {
            messageApi.error(error.response?.data?.EPF_description || '更新人数上限失败');
        } finally {
            setSubmitting(false);
        }
    };

    const columns: ColumnsType<JudgementCaseAdminDto> = useMemo(
        () => [
            {
                title: jLang('list.case'),
                render: (_, record) => (
                    <div className="ec-admin-judgement-case-cell">
                        <Text strong>#{record.id}</Text>
                        <Button
                            className="ec-admin-judgement-case-title"
                            type="link"
                            title={record.publicTitle}
                            onClick={() => loadDetail(record.id)}
                        >
                            {record.publicTitle}
                        </Button>
                        <Text className="ec-admin-judgement-case-source" type="secondary">
                            {jLang('list.sourceTicket', { tid: record.sourceTid })}
                        </Text>
                    </div>
                ),
            },
            {
                title: jLang('list.parties'),
                render: (_, record) => (
                    <Space
                        className="ec-admin-judgement-parties-cell"
                        direction="vertical"
                        size={4}
                    >
                        {partyIdentity(JudgementActorRole.Plaintiff, record.plaintiffEcid)}
                        {partyIdentity(JudgementActorRole.Defendant, record.defendantEcid)}
                    </Space>
                ),
            },
            {
                title: jLang('list.progress'),
                render: (_, record) => (
                    <Space
                        className="ec-admin-judgement-progress-cell"
                        direction="vertical"
                        size={8}
                    >
                        <Tag color={JUDGEMENT_STATUS_TAG_COLOR[record.currentStage]}>
                            {STATUS_TEXT[record.currentStage]}
                        </Tag>
                        <ConsentStatusSummary
                            plaintiffConsented={record.plaintiffConsented}
                            plaintiffConsentDecidedAt={record.plaintiffConsentDecidedAt}
                            defendantConsented={record.defendantConsented}
                            defendantConsentDecidedAt={record.defendantConsentDecidedAt}
                        />
                    </Space>
                ),
            },
            {
                title: jLang('list.activity'),
                render: (_, record) => (
                    <Space
                        className="ec-admin-judgement-activity-cell"
                        direction="vertical"
                        size={4}
                    >
                        <Text>{jLang('list.voteCount', { count: record.voteSummary.total })}</Text>
                        <Text type="secondary">
                            {jLang('list.replyCount', { count: record.messageCount })}
                        </Text>
                        <Text type="secondary">
                            {jLang('list.updatedAt', { time: formatTime(record.updatedAt) })}
                        </Text>
                    </Space>
                ),
            },
            {
                title: '操作',
                width: 148,
                fixed: 'right',
                render: (_, record) => (
                    <Space className="ec-admin-judgement-actions-cell" size={8}>
                        <Button onClick={() => loadDetail(record.id)}>处理</Button>
                        <Button onClick={() => navigate(`/ticket/operate/backToMy/${record.tid}`)}>
                            工单
                        </Button>
                    </Space>
                ),
            },
        ],
        []
    );

    const pendingRebindRequirements = (detail?.rebindRequirements || []).filter(
        requirement => requirement.status === JudgementRebindRequirementStatus.Pending
    );
    const editFormInitialValues = caseInfo ? buildEditCaseFormValues(caseInfo) : undefined;

    const witnessManagement = (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Card title="协同见证人数上限">
                <Alert
                    type="info"
                    showIcon
                    message="默认每方 2 人，可按案件需要调整"
                    description="降低上限不会自动移除已经加入的协同见证；需要移除时请在席位列表中单独操作。"
                    style={{ marginBottom: 16 }}
                />
                <Form form={witnessLimitForm} layout="inline" onFinish={updateWitnessLimits}>
                    <Form.Item
                        name="plaintiffLimit"
                        label="举报方上限"
                        rules={[{ required: true }]}
                    >
                        <InputNumber min={0} max={8} />
                    </Form.Item>
                    <Form.Item
                        name="defendantLimit"
                        label="被举报方上限"
                        rules={[{ required: true }]}
                    >
                        <InputNumber min={0} max={8} />
                    </Form.Item>
                    <Form.Item>
                        <Button type="primary" htmlType="submit" loading={submitting}>
                            保存上限
                        </Button>
                    </Form.Item>
                </Form>
            </Card>

            <Card title="直接添加协同见证">
                <Form
                    form={witnessAddForm}
                    layout={isMobile ? 'vertical' : 'inline'}
                    onFinish={addWitness}
                >
                    <Form.Item name="ownerRole" label="所属方" rules={[{ required: true }]}>
                        <Select
                            style={{ minWidth: 140 }}
                            options={[
                                { label: '举报方', value: JudgementActorRole.Plaintiff },
                                { label: '被举报方', value: JudgementActorRole.Defendant },
                            ]}
                        />
                    </Form.Item>
                    <Form.Item name="ecid" label="ECID" rules={[{ required: true }]}>
                        <Input placeholder="协同见证 ECID" />
                    </Form.Item>
                    <Form.Item name="slotId" label="指定席位">
                        <Select
                            allowClear
                            style={{ minWidth: 180 }}
                            options={(detail?.witnesses?.slots || []).map(slot => ({
                                label: `${witnessOwnerText(slot.ownerRole)} #${slot.slotIndex} · ${witnessSlotStatus(slot)}`,
                                value: slot.id,
                                disabled: Boolean(slot.activeWitness),
                            }))}
                        />
                    </Form.Item>
                    <Form.Item>
                        <Button type="primary" htmlType="submit" loading={submitting}>
                            添加
                        </Button>
                    </Form.Item>
                </Form>
            </Card>

            <Card title="席位与邀请码" className="ec-admin-judgement-witness-slots">
                {(detail?.witnesses?.slots || []).length === 0 ? (
                    <Empty description={gLang('judgementAdmin.witnessSlotsEmpty')} />
                ) : (
                    <div className="ec-admin-judgement-witness-slot-list">
                        {(detail?.witnesses?.slots || []).map(slot => (
                            <div key={slot.id} className="ec-admin-judgement-witness-slot-item">
                                <Space wrap size={[4, 4]}>
                                    <Tag color={ROLE_COLOR[slot.ownerRole]}>
                                        {witnessOwnerText(slot.ownerRole)}席位 #{slot.slotIndex}
                                    </Tag>
                                    <Tag>{witnessSlotStatus(slot)}</Tag>
                                </Space>
                                {slot.inviteCode && (
                                    <div className="ec-admin-judgement-witness-slot-code">
                                        <Text type="secondary">邀请码：</Text>
                                        <Text code copyable={{ text: slot.inviteCode }}>
                                            {slot.inviteCode}
                                        </Text>
                                    </div>
                                )}
                                {slot.activeWitness ? (
                                    <>
                                        <Text style={{ display: 'block' }}>
                                            {witnessIdentityText(slot.activeWitness)}
                                        </Text>
                                        <Text type="secondary" style={{ display: 'block' }}>
                                            加入时间：{formatTime(slot.activeWitness.joinedAt)}
                                        </Text>
                                    </>
                                ) : (
                                    <Text type="secondary" style={{ display: 'block' }}>
                                        {slot.cooldownUntil &&
                                        new Date(slot.cooldownUntil).getTime() > Date.now()
                                            ? `冷却结束后可重新邀请：${formatTime(slot.cooldownUntil)}`
                                            : '可通过邀请码邀请玩家加入'}
                                    </Text>
                                )}
                                {slot.activeWitness && (
                                    <Space
                                        wrap
                                        size={[8, 8]}
                                        className="ec-admin-judgement-witness-slot-actions"
                                    >
                                        <Popconfirm
                                            title="移除协同见证？"
                                            description="移除后该席位进入 24 小时冷却。"
                                            okText="移除"
                                            cancelText="取消"
                                            okButtonProps={{ danger: true }}
                                            onConfirm={() => {
                                                const witness = slot.activeWitness;
                                                if (witness) {
                                                    void endWitnessAdmin(witness.id);
                                                }
                                            }}
                                        >
                                            <Button danger size="small" loading={submitting}>
                                                移除
                                            </Button>
                                        </Popconfirm>
                                        {slot.activeWitness.ecid ? (
                                            <Button
                                                size="small"
                                                onClick={() =>
                                                    addPenaltyPreset(
                                                        slot.activeWitness?.ecid,
                                                        ReputationPenaltyItem.PersonalAttack
                                                    )
                                                }
                                            >
                                                加入扣分项
                                            </Button>
                                        ) : null}
                                    </Space>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            {!!detail?.witnesses?.history?.length && (
                <Card title="协同见证历史">
                    <List
                        dataSource={detail.witnesses.history}
                        renderItem={witness => (
                            <List.Item>
                                <List.Item.Meta
                                    title={
                                        <Space wrap>
                                            <Tag color={ROLE_COLOR[witness.ownerRole]}>
                                                {witnessOwnerText(witness.ownerRole)}
                                            </Tag>
                                            <Text>{witnessIdentityText(witness)}</Text>
                                        </Space>
                                    }
                                    description={`加入：${formatTime(witness.joinedAt)}${
                                        witness.endedAt
                                            ? ` / 结束：${formatTime(witness.endedAt)}`
                                            : ''
                                    }${witness.endReason ? ` / 原因：${witness.endReason}` : ''}`}
                                />
                            </List.Item>
                        )}
                    />
                </Card>
            )}
        </Space>
    );

    const messageDiscussion = detail ? (
        <JudgementDiscussion
            mode="admin"
            caseId={detail.case.id}
            detail={detail}
            nestedInTab
            onDetailChange={setDetail}
            onToggleMessageFlag={updateMessageFlags}
            onPublishReplay={publishReplay}
            submittingFlagMessageId={submittingFlagMessageId}
            publishingReplayMessageId={publishingReplayMessageId}
        />
    ) : null;

    return (
        <AdminPage
            variant="wide"
            title={gLang('judgementAdmin.title')}
            description={gLang('judgementAdmin.intro')}
            actions={
                <>
                    <Button onClick={() => void refreshAll()} loading={loading || statsLoading}>
                        刷新
                    </Button>
                    <Popconfirm
                        title="管理加急所有未应诉方？"
                        description="会扫描所有未结束裁决案件，对仍未应诉且可加急的当事人发送服内邮件，并在案件详情写入仅管理侧可见记录。"
                        okText="开始加急"
                        cancelText="取消"
                        onConfirm={() => void adminUrgeAllConsent()}
                    >
                        <Button loading={adminUrging}>管理加急</Button>
                    </Popconfirm>
                    <Button type="primary" onClick={openCreateModal}>
                        新建立案
                    </Button>
                </>
            }
            className="ec-admin-judgement"
        >
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Card>
                    <Space direction="vertical" size={16} style={{ width: '100%' }}>
                        <div
                            className="ec-admin-judgement-stats"
                            role="tablist"
                            aria-label="案件阶段筛选"
                        >
                            {STATUS_FILTER_ITEMS.map(item => (
                                <button
                                    key={item.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={statusFilter === item.key}
                                    className={`ec-admin-judgement-stat${statusFilter === item.key ? ' is-active' : ''}`}
                                    onClick={() => handleStatusChange(item.key)}
                                    disabled={loading || statsLoading}
                                >
                                    <span className="ec-admin-judgement-stat-value">
                                        {statsLoading ? '—' : dashboardStats[item.key]}
                                    </span>
                                    <span className="ec-admin-judgement-stat-label">
                                        {item.label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </Space>
                </Card>

                <Card>
                    <Space wrap size={[8, 8]} className="ec-admin-judgement-list-toolbar">
                        <Input.Search
                            allowClear
                            value={searchInput}
                            placeholder="搜索案件标题或案件 ID"
                            enterButton="搜索"
                            loading={loading}
                            onChange={event => {
                                const value = event.target.value;
                                setSearchInput(value);
                                if (!value) handleSearch('');
                            }}
                            onSearch={handleSearch}
                            style={{ width: isMobile ? '100%' : 300 }}
                        />
                        <Text type="secondary">排序</Text>
                        <Select
                            value={sortBy}
                            onChange={value => handleSortChange(value)}
                            options={ADMIN_SORT_OPTIONS}
                            style={{ minWidth: 128 }}
                        />
                        <Select
                            value={sortOrder}
                            onChange={value => handleSortOrderChange(value)}
                            options={SORT_ORDER_OPTIONS}
                            style={{ minWidth: isMobile ? 180 : 190 }}
                        />
                    </Space>
                    {useCompactList ? (
                        <List
                            loading={loading}
                            dataSource={cases}
                            locale={{ emptyText: <Empty description={jLang('list.empty')} /> }}
                            pagination={{
                                current: page,
                                pageSize,
                                total,
                                size: 'small',
                                showSizeChanger: false,
                                onChange: nextPage => {
                                    setPage(nextPage);
                                    loadCases(nextPage, pageSize, statusFilter, sortBy, sortOrder);
                                },
                            }}
                            renderItem={item => (
                                <List.Item className="ec-admin-judgement-mobile-item">
                                    <Card
                                        size="small"
                                        className="ec-admin-judgement-mobile-card"
                                        title={
                                            <Space wrap size={[6, 6]}>
                                                <Text strong>#{item.id}</Text>
                                                <Tag
                                                    color={
                                                        JUDGEMENT_STATUS_TAG_COLOR[
                                                            item.currentStage
                                                        ]
                                                    }
                                                >
                                                    {STATUS_TEXT[item.currentStage]}
                                                </Tag>
                                            </Space>
                                        }
                                        extra={
                                            <Space>
                                                <Button
                                                    size="small"
                                                    onClick={() => loadDetail(item.id)}
                                                >
                                                    处理
                                                </Button>
                                                <Button
                                                    size="small"
                                                    onClick={() =>
                                                        navigate(
                                                            `/ticket/operate/backToMy/${item.tid}`
                                                        )
                                                    }
                                                >
                                                    工单
                                                </Button>
                                            </Space>
                                        }
                                    >
                                        <Space
                                            direction="vertical"
                                            size={10}
                                            style={{ width: '100%' }}
                                        >
                                            <Button
                                                type="link"
                                                onClick={() => loadDetail(item.id)}
                                                className="ec-admin-judgement-mobile-title"
                                            >
                                                {item.publicTitle}
                                            </Button>
                                            <Space wrap size={[8, 4]}>
                                                <Text type="secondary">
                                                    原工单 #{item.sourceTid}
                                                </Text>
                                                <Text type="secondary">
                                                    投票 {item.voteSummary.total}
                                                </Text>
                                                <Text type="secondary">
                                                    回复 {item.messageCount}
                                                </Text>
                                                <Tag
                                                    color={
                                                        item.currentStage ===
                                                        JudgementCaseStatus.PendingJudgement
                                                            ? 'orange'
                                                            : 'default'
                                                    }
                                                >
                                                    {nextActionText(item)}
                                                </Tag>
                                            </Space>
                                            <Descriptions column={1} size="small">
                                                <Descriptions.Item label="举报方">
                                                    {partyIdentity(
                                                        JudgementActorRole.Plaintiff,
                                                        item.plaintiffEcid
                                                    )}
                                                </Descriptions.Item>
                                                <Descriptions.Item label="被举报方">
                                                    {partyIdentity(
                                                        JudgementActorRole.Defendant,
                                                        item.defendantEcid
                                                    )}
                                                </Descriptions.Item>
                                                <Descriptions.Item label="确认状态">
                                                    举报方
                                                    {consentStatusText(
                                                        item.plaintiffConsented,
                                                        item.plaintiffConsentDecidedAt
                                                    )}{' '}
                                                    / 被举报方
                                                    {consentStatusText(
                                                        item.defendantConsented,
                                                        item.defendantConsentDecidedAt
                                                    )}
                                                </Descriptions.Item>
                                                <Descriptions.Item label="更新">
                                                    {formatTime(item.updatedAt)}
                                                </Descriptions.Item>
                                            </Descriptions>
                                        </Space>
                                    </Card>
                                </List.Item>
                            )}
                        />
                    ) : (
                        <div className="ec-admin-judgement-table-scroll">
                            <Table
                                className="ec-admin-judgement-table"
                                rowKey="id"
                                loading={loading}
                                columns={columns}
                                dataSource={cases}
                                pagination={{
                                    current: page,
                                    pageSize,
                                    total,
                                    showSizeChanger: true,
                                    onChange: (nextPage, nextPageSize) => {
                                        setPage(nextPage);
                                        setPageSize(nextPageSize);
                                        loadCases(
                                            nextPage,
                                            nextPageSize,
                                            statusFilter,
                                            sortBy,
                                            sortOrder
                                        );
                                    },
                                }}
                            />
                        </div>
                    )}
                </Card>
            </Space>

            <ResponsiveModal
                size="standard"
                title={`从工单新建${JUDGEMENT_PRODUCT_NAME}案件`}
                open={createOpen}

                confirmLoading={submitting}
                okText="创建案件"
                onCancel={closeCreateModal}
                onOk={() => createForm.submit()}
            >
                <Form form={createForm} layout="vertical" onFinish={createCase} preserve={false}>
                    <Alert
                        type="warning"
                        showIcon
                        message="公开文案必须先脱敏"
                        description="公开标题、传唤理由、给陪审团的说明会展示给玩家。请不要写出举报人或被举报人的 ECID、昵称、OpenID；系统会尝试遮盖双方 ECID，但管理员仍需先人工脱敏。"
                        style={{ marginBottom: 16 }}
                    />
                    <Space.Compact style={{ width: '100%' }}>
                        <Form.Item
                            name="sourceTid"
                            label="原工单 TID"
                            rules={[{ required: true }]}
                            style={{ flex: 1 }}
                        >
                            <InputNumber min={1} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item label=" ">
                            <Button onClick={previewSource}>读取工单</Button>
                        </Form.Item>
                    </Space.Compact>
                    {preview && (
                        <Alert
                            type={preview.existingCaseId ? 'warning' : 'info'}
                            showIcon
                            message={`原工单 #${preview.tid}：${preview.title}`}
                            description={
                                preview.existingCaseId
                                    ? `已存在案件 #${preview.existingCaseId}`
                                    : `举报方 ${preview.initiator} / 被举报方 ${preview.target}`
                            }
                            style={{ marginBottom: 16 }}
                        />
                    )}
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="plaintiffEcid"
                                label="举报方 ECID"
                                rules={[{ required: true }]}
                            >
                                <Input />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="defendantEcid"
                                label="被举报方 ECID"
                                rules={[{ required: true }]}
                            >
                                <Input />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Form.Item
                        name="publicTitle"
                        label="公开标题（需脱敏）"
                        rules={[{ required: true }]}
                    >
                        <Input
                            maxLength={160}
                            showCount
                            placeholder="示例：某局回放中的疑似刷榜争议"
                        />
                    </Form.Item>
                    <Form.Item
                        name="reason"
                        label="传唤理由（公开，需脱敏）"
                        rules={[{ required: true }]}
                    >
                        <Input.TextArea
                            rows={4}
                            placeholder={`说明为什么进入${JUDGEMENT_PRODUCT_NAME}：例如双方对同一回放证据理解不一致，需要在公开记录中完成举证、辩论和终判。`}
                        />
                    </Form.Item>
                    <Form.Item
                        name="adminSummary"
                        label="给陪审团的说明（公开，需脱敏）"
                        rules={[{ required: true }]}
                    >
                        <Input.TextArea
                            rows={4}
                            placeholder="请用中立语言告诉陪审员要看什么：回放号、时间段、双方争议点、哪些材料最关键。不要写入双方真实身份。"
                        />
                    </Form.Item>
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="evidenceDeadline"
                                label="举证截止（不填默认 7 天）"
                                extra={jLang('schedule.createDeadlineHint')}
                            >
                                <DatePicker showTime style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item name="debateDeadline" label="辩论截止（不填默认 14 天）">
                                <DatePicker showTime style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                    </Row>
                </Form>
            </ResponsiveModal>

            <ResponsiveDrawer
                size="standard"
                title={
                    <div className="ec-admin-judgement-drawer-header">
                        <div className="ec-admin-judgement-drawer-header-title">
                            {caseInfo ? (
                                <>
                                    <span className="ec-admin-judgement-drawer-header-id">
                                        案件 #{caseInfo.id}
                                    </span>
                                    <span className="ec-admin-judgement-drawer-header-name">
                                        {caseInfo.publicTitle}
                                    </span>
                                </>
                            ) : (
                                '案件详情'
                            )}
                        </div>
                        {caseInfo && (
                            <Space
                                wrap
                                size={[8, 8]}
                                className="ec-admin-judgement-drawer-header-actions"
                            >
                                <Tag color={JUDGEMENT_STATUS_TAG_COLOR[caseInfo.currentStage]}>
                                    {STATUS_TEXT[caseInfo.currentStage]}
                                </Tag>
                                <Button
                                    size="small"
                                    onClick={() => loadDetail(caseInfo.id, { resetTab: false })}
                                >
                                    刷新详情
                                </Button>
                                {caseInfo.currentStage !== JudgementCaseStatus.ForceClosed && (
                                    <Button size="small" danger onClick={() => setCloseOpen(true)}>
                                        强制关闭
                                    </Button>
                                )}
                            </Space>
                        )}
                    </div>
                }
                open={detailOpen}

                rootClassName="ec-admin-judgement-drawer"
                onClose={() => setDetailOpen(false)}
            >
                {detail && caseInfo && (
                    <Tabs
                        className="ec-admin-judgement-drawer-tabs ec-judgement-preview-tabs"
                        activeKey={activeTab}
                        onChange={setActiveTab}
                        items={[
                            {
                                key: 'overview',
                                label: '概览',
                                children: (
                                    <Space direction="vertical" size={16} style={{ width: '100%' }}>
                                        <div
                                            style={{ display: 'flex', justifyContent: 'flex-end' }}
                                        >
                                            <Button type="primary" onClick={openEditCaseModal}>
                                                编辑
                                            </Button>
                                        </div>
                                        <Descriptions
                                            bordered
                                            column={isMobile ? 1 : 2}
                                            size="small"
                                        >
                                            <Descriptions.Item label="原工单">
                                                <AdminTicketTidLink tid={caseInfo.sourceTid} />
                                            </Descriptions.Item>
                                            <Descriptions.Item label="裁议工单">
                                                <AdminTicketTidLink tid={caseInfo.tid} />
                                            </Descriptions.Item>
                                            <Descriptions.Item label="举报方">
                                                {partyIdentity(
                                                    JudgementActorRole.Plaintiff,
                                                    caseInfo.plaintiffEcid
                                                )}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="被举报方">
                                                {partyIdentity(
                                                    JudgementActorRole.Defendant,
                                                    caseInfo.defendantEcid
                                                )}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="举报方 OpenID">
                                                {caseInfo.plaintiffOpenid || '未绑定'}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="被举报方 OpenID">
                                                {caseInfo.defendantOpenid || '未绑定'}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="举报方确认">
                                                {consentStatusText(
                                                    caseInfo.plaintiffConsented,
                                                    caseInfo.plaintiffConsentDecidedAt
                                                )}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="被举报方确认">
                                                {consentStatusText(
                                                    caseInfo.defendantConsented,
                                                    caseInfo.defendantConsentDecidedAt
                                                )}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="举证截止">
                                                {formatTime(caseInfo.evidenceDeadline)}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="辩论截止">
                                                {formatTime(caseInfo.debateDeadline)}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="陪审投票">
                                                违规 {caseInfo.voteSummary.violation} / 总票{' '}
                                                {caseInfo.voteSummary.total}
                                            </Descriptions.Item>
                                            <Descriptions.Item label="回复数">
                                                {caseInfo.messageCount} 条
                                            </Descriptions.Item>
                                            {caseInfo.mutualConsentAcceleratedAt && (
                                                <Descriptions.Item
                                                    label={jLang(
                                                        'schedule.mutualConsentAccelerated'
                                                    )}
                                                >
                                                    <Space size={6} wrap>
                                                        <Tag color="processing">
                                                            {jLang(
                                                                'schedule.mutualConsentAccelerated'
                                                            )}
                                                        </Tag>
                                                        <Text type="secondary">
                                                            {jLang(
                                                                'schedule.mutualConsentAcceleratedAt',
                                                                {
                                                                    time: formatTime(
                                                                        caseInfo.mutualConsentAcceleratedAt
                                                                    ),
                                                                }
                                                            )}
                                                        </Text>
                                                    </Space>
                                                </Descriptions.Item>
                                            )}
                                            <Descriptions.Item label="创建人">
                                                {caseInfo.createdBy}
                                            </Descriptions.Item>
                                            {caseInfo.finalizedBy && (
                                                <>
                                                    <Descriptions.Item
                                                        label={jLang('list.finalJudge')}
                                                    >
                                                        <Text code>{caseInfo.finalizedBy}</Text>
                                                    </Descriptions.Item>
                                                    {caseInfo.finalizedAt && (
                                                        <Descriptions.Item
                                                            label={jLang('list.finalizedAt')}
                                                        >
                                                            {formatTime(caseInfo.finalizedAt)}
                                                        </Descriptions.Item>
                                                    )}
                                                </>
                                            )}
                                        </Descriptions>
                                        {pendingRebindRequirements.length > 0 && (
                                            <Card title="补绑要求">
                                                <Alert
                                                    type="warning"
                                                    showIcon
                                                    message="强制解绑后 7 天内需要补绑"
                                                    description="当事人通过找回账号触发强制解绑后，应在 7 天内补绑工单并回到裁决事件处理；逾期后案件将按自动认罪/撤诉处理。"
                                                    style={{ marginBottom: 16 }}
                                                />
                                                <List
                                                    dataSource={pendingRebindRequirements}
                                                    renderItem={requirement => (
                                                        <List.Item
                                                            actions={[
                                                                requirement.canClaimDefault ? (
                                                                    <Popconfirm
                                                                        key="claim"
                                                                        title={getRebindClaimActionText(
                                                                            requirement
                                                                        )}
                                                                        description="确认后会将该当事人的补绑逾期记录写入裁决流程，案件将按自动认罪/撤诉处理。"
                                                                        okText="确认处理"
                                                                        cancelText="取消"
                                                                        okButtonProps={{
                                                                            danger: true,
                                                                        }}
                                                                        onConfirm={() =>
                                                                            claimAdminRebindDefault(
                                                                                requirement
                                                                            )
                                                                        }
                                                                    >
                                                                        <Button
                                                                            danger
                                                                            loading={
                                                                                claimingRebindId ===
                                                                                requirement.id
                                                                            }
                                                                        >
                                                                            {getRebindClaimActionText(
                                                                                requirement
                                                                            )}
                                                                        </Button>
                                                                    </Popconfirm>
                                                                ) : (
                                                                    <Tag key="waiting">
                                                                        未到超时处理时间
                                                                    </Tag>
                                                                ),
                                                            ]}
                                                        >
                                                            <List.Item.Meta
                                                                title={
                                                                    <Space wrap>
                                                                        <Tag
                                                                            color={
                                                                                ROLE_COLOR[
                                                                                    requirement.role
                                                                                ]
                                                                            }
                                                                        >
                                                                            {
                                                                                ROLE_TEXT[
                                                                                    requirement.role
                                                                                ]
                                                                            }
                                                                        </Tag>
                                                                        <Tag color="warning">
                                                                            {
                                                                                REBIND_STATUS_TEXT[
                                                                                    requirement
                                                                                        .status
                                                                                ]
                                                                            }
                                                                        </Tag>
                                                                        <Text code>
                                                                            {requirement.ecid}
                                                                        </Text>
                                                                    </Space>
                                                                }
                                                                description={
                                                                    <Space
                                                                        direction="vertical"
                                                                        size={2}
                                                                    >
                                                                        <Text type="secondary">
                                                                            补绑截止：
                                                                            {formatTime(
                                                                                requirement.deadlineAt
                                                                            )}
                                                                        </Text>
                                                                        {requirement.reason && (
                                                                            <Text type="secondary">
                                                                                原因：
                                                                                {requirement.reason}
                                                                            </Text>
                                                                        )}
                                                                    </Space>
                                                                }
                                                            />
                                                        </List.Item>
                                                    )}
                                                />
                                            </Card>
                                        )}
                                        <Card title="给陪审团的说明">
                                            <Paragraph>{caseInfo.adminSummary}</Paragraph>
                                        </Card>
                                        {caseInfo.finalVerdict && (
                                            <Alert
                                                type="success"
                                                showIcon
                                                message={jLang('list.finalResult', {
                                                    status: getFinalResultStatusText(
                                                        caseInfo.resultStatus
                                                    ),
                                                })}
                                                description={caseInfo.finalVerdict}
                                            />
                                        )}
                                        {caseInfo.closeReason && (
                                            <Alert
                                                type="warning"
                                                showIcon
                                                message="关闭原因"
                                                description={caseInfo.closeReason}
                                            />
                                        )}
                                    </Space>
                                ),
                            },
                            {
                                key: 'witnesses',
                                label: '协同见证',
                                children: witnessManagement,
                            },
                            {
                                key: 'messages',
                                label: '证据与发言',
                                children: messageDiscussion,
                            },
                            {
                                key: 'admission',
                                label: '认错确认',
                                children: (
                                    <Space direction="vertical" size={16} style={{ width: '100%' }}>
                                        <Alert
                                            type="info"
                                            showIcon
                                            message="适用于证据基本清楚，但希望玩家正式确认认错、承诺不再断章取义或滥用申诉的场景。"
                                            description="发起后，被举报方会在玩家侧看到确认表单；确认内容和检讨材料会进入公开裁议记录，终判时可作为态度与事实确认的参考，不会自动免除处罚。"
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
                                                        ? '被举报方已提交认错确认'
                                                        : '已发起，等待被举报方确认'
                                                }
                                                description={
                                                    detail.admission.confirmedAt
                                                        ? `确认时间：${formatTime(detail.admission.confirmedAt)}`
                                                        : `发起时间：${formatTime(detail.admission.requestedAt)}`
                                                }
                                            />
                                        )}
                                        {detail.admission?.statement && (
                                            <Card size="small" title="已提交内容">
                                                <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                                                    {detail.admission.statement}
                                                </Paragraph>
                                                <AttachmentPreview
                                                    attachments={detail.admission.attachments}
                                                />
                                            </Card>
                                        )}
                                        <Form
                                            preserve={false}
                                            form={admissionForm}
                                            layout="vertical"
                                            onFinish={requestAdmission}
                                            initialValues={{
                                                requireReflectionImage: true,
                                                prompt: '请你认真阅读本案公开记录，确认是否承认本案中被指出的问题。若确认，请说明你理解到的问题、后续会如何避免断章取义/隐瞒上下文/重复提交误导性材料，并按要求上传检讨或手写材料。',
                                            }}
                                        >
                                            <Form.Item
                                                name="prompt"
                                                label="给被举报方的确认说明"
                                                rules={[
                                                    { required: true, message: '请输入确认说明' },
                                                ]}
                                            >
                                                <Input.TextArea rows={5} />
                                            </Form.Item>
                                            <Form.Item
                                                name="requireReflectionImage"
                                                valuePropName="checked"
                                            >
                                                <Checkbox>要求上传检讨/手写材料图片或链接</Checkbox>
                                            </Form.Item>
                                            <Button
                                                type="primary"
                                                htmlType="submit"
                                                loading={submitting}
                                                disabled={Boolean(detail.admission?.confirmedAt)}
                                            >
                                                {detail.admission?.confirmedAt
                                                    ? '已提交认错确认'
                                                    : detail.admission?.requestedAt
                                                      ? '更新认错确认说明'
                                                      : '发起认错确认'}
                                            </Button>
                                        </Form>
                                    </Space>
                                ),
                            },
                            {
                                key: 'finalize',
                                label: '终判处理',
                                disabled: isFinished(caseInfo.currentStage),
                                children: (
                                    <JudgementFinalizationForm
                                        form={finalForm}
                                        caseInfo={caseInfo}
                                        punishmentTemplates={finalizationPunishmentTemplates}
                                        submitting={submitting}
                                        onFinish={finalizeCase}
                                    />
                                ),
                            },
                        ]}
                    />
                )}
            </ResponsiveDrawer>

            <ResponsiveModal
                size="standard"
                title="编辑案件信息"
                open={editOpen}

                okText="保存"
                okButtonProps={{
                    loading: submitting,
                    htmlType: 'submit',
                    form: 'judgement-edit-case-form',
                }}
                onCancel={() => setEditOpen(false)}
            >
                <Form
                    id="judgement-edit-case-form"
                    key={`${caseInfo?.id || 'empty'}-${editFormKey}`}
                    layout="vertical"
                    initialValues={editFormInitialValues}
                    onFinish={updateCaseBasicInfo}
                    preserve={false}
                >
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="publicTitle"
                                label="案件名"
                                rules={[{ required: true }]}
                            >
                                <Input maxLength={160} showCount />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item label="裁议工单">
                                <Input
                                    value={caseInfo ? `#${caseInfo.tid}` : ''}
                                    disabled
                                    readOnly
                                />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item name="sourceTid" label="原工单" rules={[{ required: true }]}>
                                <InputNumber min={1} style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item name="createdBy" label="创建人" rules={[{ required: true }]}>
                                <Input maxLength={64} />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="plaintiffEcid"
                                label="举报方 ECID"
                                rules={[{ required: true }]}
                            >
                                <Input maxLength={64} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="defendantEcid"
                                label="被举报方 ECID"
                                rules={[{ required: true }]}
                            >
                                <Input maxLength={64} />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item name="plaintiffOpenid" label="举报方 OpenID">
                                <Input allowClear maxLength={128} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item name="defendantOpenid" label="被举报方 OpenID">
                                <Input allowClear maxLength={128} />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="plaintiffConsentStatus"
                                label="举报方确认"
                                rules={[{ required: true }]}
                            >
                                <Select options={CONSENT_STATUS_OPTIONS} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="defendantConsentStatus"
                                label="被举报方确认"
                                rules={[{ required: true }]}
                            >
                                <Select options={CONSENT_STATUS_OPTIONS} />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Form.Item name="reason" label="传唤理由" rules={[{ required: true }]}>
                        <Input.TextArea rows={4} />
                    </Form.Item>
                    <Form.Item
                        name="adminSummary"
                        label="给陪审团的说明"
                        rules={[{ required: true }]}
                    >
                        <Input.TextArea rows={4} />
                    </Form.Item>
                    <Row gutter={16}>
                        <Col xs={24} md={8}>
                            <Form.Item
                                name="evidenceDeadline"
                                label="举证截止"
                                extra={jLang('schedule.adminDeadlineHint')}
                                rules={[{ required: true }]}
                            >
                                <DatePicker showTime style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item
                                name="debateDeadline"
                                label="辩论截止"
                                rules={[{ required: true }]}
                            >
                                <DatePicker showTime style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item
                                name="publishUntil"
                                label="公示截止"
                                rules={[{ required: true }]}
                            >
                                <DatePicker showTime style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                    </Row>
                </Form>
            </ResponsiveModal>

            <ResponsiveModal
                size="compact"
                title="强制关闭案件"
                open={closeOpen}
                okText="关闭案件"
                okButtonProps={{ danger: true, loading: submitting }}
                onOk={() => closeForm.submit()}
                onCancel={() => setCloseOpen(false)}
            >
                <Form form={closeForm} layout="vertical" onFinish={forceClose} preserve={false}>
                    <Alert
                        type="warning"
                        showIcon
                        message="强制关闭会终止本案，不会自动发布终判。"
                        style={{ marginBottom: 16 }}
                    />
                    <Form.Item
                        name="reason"
                        label="关闭原因"
                        rules={[{ required: true, message: '请输入关闭原因' }]}
                    >
                        <Input.TextArea rows={4} />
                    </Form.Item>
                </Form>
            </ResponsiveModal>
        </AdminPage>
    );
};

export default JudgementAdmin;
