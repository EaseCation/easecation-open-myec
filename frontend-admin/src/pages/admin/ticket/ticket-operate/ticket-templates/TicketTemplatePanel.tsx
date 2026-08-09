import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    App,
    Button,
    Checkbox,
    Collapse,
    Empty,
    Input,
    Radio,
    Select,
    Space,
    Steps,
    Switch,
    Tag,
    Tooltip,
    Typography,
} from 'antd';
import type { FormInstance } from 'antd';

import {
    CheckCircleFilled,
    ClearOutlined,
    CopyOutlined,
    ExclamationCircleFilled,
    FileTextOutlined,
    InfoCircleOutlined,
    SearchOutlined,
    SendOutlined,
} from '@ant-design/icons';
import { Ticket, TicketType } from '@ecuc/shared/types/ticket.types';
import type { TicketTemplateLibraryListResponse } from '@ecuc/shared/types/ticket-quality.types';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { usePlayerBasicCache } from '@common/hooks/usePlayerBasicCache';
import PunishCopyMailModal from '../components/player-action-card/PunishCopyMailModal';
import { getChannelTrainingGuide } from './channelTrainingGuide';
import { getPreSendChecklist } from './preSendChecklists';
import {
    createTicketAutomationHints,
    extractStructuredViolationType,
} from './ticketAutomationAdapter';
import {
    buildFastActionContext,
    loadTicketActionContexts,
    saveTicketActionContext,
    TicketActionContext,
    ticketActionContextEvent,
} from './ticketActionContext';
import {
    getPunishmentStandardOptions,
    getPunishmentSuggestionByStandardId,
    inferPunishmentStandard,
    matchPunishmentStandard,
    PUNISHMENT_DURATION_PRESETS,
    PunishmentFastActionType,
    PunishmentSuggestion,
} from './punishmentStandards';
import { getClosingByType, TEMPLATE_CLOSINGS, TemplateClosingType } from './templateClosings';
import { getVariableGuide } from './templateVariableGuide';
import {
    analyzeTicketContent,
    composeTemplateReply,
    createVariableDefaults,
    detectShortReply,
    FIRST_RESPONSE_TEMPLATE,
    getChecklistRisk,
    getTemplatesForRoute,
    hasStaffReply,
    inferTemplateChannelCode,
    isPlayerReplyTemplate,
    normalizeLibraryTemplate,
    renderTemplateBody,
    TemplateUsagePayload,
    TICKET_TEMPLATES,
    validateTemplateVariables,
} from './templateUtils';
import {
    getTicketFeedbackMigrationSync,
    ticketFeedbackMigrationSyncEvent,
    TicketFeedbackMigrationSyncDetail,
} from '../ticketFeedbackMigrationSync';
import './TicketTemplatePanel.css';

const { Text, Paragraph, Title } = Typography;

type TicketTemplatePanelProps = {
    ticket?: Ticket;
    form: FormInstance;
    onDirectSend: (usage: TemplateUsagePayload) => void;
};

type Filters = {
    channel?: string;
    scenario?: string;
    difficulty?: string;
    outcome?: string;
    keyword: string;
};

const noviceStorageKey = 'ticket-processing-guide:novice-mode';
const emptyFilters: Filters = { keyword: '' };
const uniq = (values: string[]): string[] => [...new Set(values.filter(Boolean))].sort();
const compactText = (value: string, max = 96): string =>
    value.length > max ? `${value.slice(0, max)}...` : value;

const feedbackConclusionIds = new Set(['new_feedback', 'recommend', 'admin_repost']);
type PunishmentDraft = {
    standard_id: string;
    violation_type: string;
    rule_ref: string;
    action: PunishmentFastActionType;
    duration_hours: string;
    reason: string;
    standard: string;
};

const overwatchDraftPatch = {
    action: 'overwatch' as PunishmentFastActionType,
    duration_hours: '',
    reason: '加入监管观察，暂不作为处罚处理',
    rule_ref: '监管观察记录',
    standard:
        '当前仅记录为监管观察，不按玩家守则处罚条款执行处罚；后续以实际核查或系统判定结果为准。',
};

const createPunishmentDraft = (suggestion: PunishmentSuggestion): PunishmentDraft => ({
    standard_id: suggestion.standardId,
    violation_type: suggestion.violationType,
    rule_ref: suggestion.ruleRef,
    action: suggestion.action,
    duration_hours: suggestion.hours ? String(suggestion.hours) : '',
    reason: suggestion.reason,
    standard: suggestion.standard,
});

export const TicketTemplatePanel = React.memo(
    ({ ticket, form, onDirectSend }: TicketTemplatePanelProps) => {
        const analysis = useMemo(() => analyzeTicketContent(ticket), [ticket]);
        const automationHints = useMemo(() => createTicketAutomationHints(ticket), [ticket]);
        const appealEcid =
            ticket?.type === TicketType.Argument ? ticket.initiator || ticket.target || '' : '';
        const { player: appealPlayer } = usePlayerBasicCache(appealEcid);
        const currentAppealBanData = appealPlayer?.ban_data;
        const route = analysis.route;
        const [noviceMode, setNoviceMode] = useState(() => {
            if (typeof window === 'undefined') return true;
            const saved = window.localStorage.getItem(noviceStorageKey);
            return saved == null ? true : saved === 'true';
        });
        const [guideStarted, setGuideStarted] = useState(false);
        const [useRecommendedFlow, setUseRecommendedFlow] = useState(true);
        const [currentStep, setCurrentStep] = useState(0);
        const [actionContexts, setActionContexts] = useState<TicketActionContext[]>(() =>
            loadTicketActionContexts(ticket?.tid ? String(ticket.tid) : undefined)
        );
        const [selectedConclusionId, setSelectedConclusionId] = useState(
            route.conclusions[0]?.id ?? ''
        );
        const [ticketTemplates, setTicketTemplates] = useState(TICKET_TEMPLATES);
        const selectedConclusion =
            route.conclusions.find(item => item.id === selectedConclusionId) ??
            route.conclusions[0];
        const recommended = useMemo(
            () => getTemplatesForRoute(route, selectedConclusion, analysis.intent, ticketTemplates),
            [analysis.intent, route, selectedConclusion, ticketTemplates]
        );
        const [filters, setFilters] = useState<Filters>(() => ({
            ...emptyFilters,
            channel: ticket?.type || undefined,
        }));
        const [selectedId, setSelectedId] = useState<string>(
            recommended[0]?.id ?? ticketTemplates[0]?.id ?? ''
        );
        const [variables, setVariables] = useState<Record<string, string>>({});
        const [closingType, setClosingType] = useState<TemplateClosingType>(
            selectedConclusion?.closingType ?? 'normal'
        );
        const [editablePreview, setEditablePreview] = useState('');
        const [checkedItems, setCheckedItems] = useState<string[]>([]);
        const { message: messageApi } = App.useApp();
        const templateUsageRecordedForTicketRef = useRef<number | null>(null);
        const [punishSubmitting, setPunishSubmitting] = useState(false);
        const [copyMailOpen, setCopyMailOpen] = useState(false);
        const [accountStatus, setAccountStatus] = useState<{
            isFrozen?: boolean;
            isMuted?: boolean;
            muteExpiresAt?: string | null;
            summary?: string;
        } | null>(null);
        const [historyCount, setHistoryCount] = useState(0);
        const [punishmentDraft, setPunishmentDraft] = useState<PunishmentDraft>(() => {
            const structuredViolationType = extractStructuredViolationType(ticket);
            const suggestion = inferPunishmentStandard(
                `${ticket?.title || ''}\n${ticket?.details?.map(item => item.content).join('\n') || ''}`,
                0,
                structuredViolationType
            );
            return createPunishmentDraft(suggestion);
        });
        const [migrationFields, setMigrationFields] = useState<Record<string, string>>(() => ({
            feedback_tid: automationHints.feedback.feedbackTid,
            target_feedback_tid: automationHints.feedback.targetFeedbackTid,
            source_tid: automationHints.feedback.sourceTid,
            count: automationHints.feedback.count,
            excerpt_count: automationHints.feedback.excerptCount,
            attachment_count: automationHints.feedback.attachmentCount,
            match_percent: automationHints.feedback.matchPercent,
        }));
        const [includeGreeting, setIncludeGreeting] = useState(true);
        const [includeClosing, setIncludeClosing] = useState(true);
        const pendingPageScrollYRef = useRef<number | null>(null);
        const skipNextPreviewSyncRef = useRef(false);
        const lastPunishmentTicketIdRef = useRef(ticket?.tid ? String(ticket.tid) : '');

        const changeStep = (nextStep: number) => {
            if (typeof window !== 'undefined') {
                pendingPageScrollYRef.current = window.scrollY;
            }
            setCurrentStep(nextStep);
        };

        const selectedTemplate = useMemo(
            () =>
                ticketTemplates.find(template => template.id === selectedId) ??
                recommended[0] ??
                ticketTemplates[0],
            [recommended, selectedId, ticketTemplates]
        );
        const checklist = useMemo(() => getPreSendChecklist(ticket?.type), [ticket?.type]);
        const checklistRisk = getChecklistRisk(checklist, checkedItems);
        const draftKey =
            ticket?.tid && selectedTemplate?.id
                ? `ticket-template-draft:${ticket.tid}:${selectedTemplate.id}`
                : '';

        const channelOptions = useMemo(
            () =>
                uniq(ticketTemplates.map(inferTemplateChannelCode)).map(value => ({
                    value,
                    label: value,
                })),
            [ticketTemplates]
        );
        const scenarioOptions = useMemo(
            () =>
                uniq(ticketTemplates.map(template => template.scenario)).map(value => ({
                    value,
                    label: value,
                })),
            [ticketTemplates]
        );
        const difficultyOptions = useMemo(
            () =>
                uniq(ticketTemplates.map(template => template.difficulty)).map(value => ({
                    value,
                    label: value,
                })),
            [ticketTemplates]
        );
        const outcomeOptions = useMemo(
            () =>
                uniq(ticketTemplates.map(template => template.outcome)).map(value => ({
                    value,
                    label: value,
                })),
            [ticketTemplates]
        );
        const punishmentStandardOptions = useMemo(() => getPunishmentStandardOptions(), []);
        const durationPresetOptions = useMemo(
            () => [
                ...PUNISHMENT_DURATION_PRESETS.map(value => ({ value, label: `${value} 小时` })),
                { value: 'custom', label: '自定义' },
            ],
            []
        );

        const filteredTemplates = useMemo(() => {
            const keyword = filters.keyword.trim().toLowerCase();
            return ticketTemplates
                .filter(template => {
                    if (filters.channel && inferTemplateChannelCode(template) !== filters.channel)
                        return false;
                    if (filters.scenario && template.scenario !== filters.scenario) return false;
                    if (filters.difficulty && template.difficulty !== filters.difficulty)
                        return false;
                    if (filters.outcome && template.outcome !== filters.outcome) return false;
                    if (!keyword) return true;
                    return [
                        template.id,
                        template.name,
                        template.channel,
                        template.group,
                        template.scenario,
                        template.body,
                        template.whenToUse,
                        template.internalAction,
                        template.recommendedNextAction,
                        template.variables.join(' '),
                    ]
                        .join('\n')
                        .toLowerCase()
                        .includes(keyword);
                })
                .slice(0, 80);
        }, [filters, ticketTemplates]);

        const renderedBody = useMemo(
            () => (selectedTemplate ? renderTemplateBody(selectedTemplate.body, variables) : ''),
            [selectedTemplate, variables]
        );
        const composedReply = useMemo(
            () =>
                composeTemplateReply(renderedBody, closingType, {
                    includeGreeting,
                    includeClosing,
                }),
            [closingType, includeClosing, includeGreeting, renderedBody]
        );
        const missingVariables = useMemo(
            () => (selectedTemplate ? validateTemplateVariables(selectedTemplate, variables) : []),
            [selectedTemplate, variables]
        );
        const isModified = editablePreview !== composedReply.text;
        const shortReply = detectShortReply(editablePreview);
        const firstReplyRecommended = !hasStaffReply(ticket);
        const isPlayerReply = isPlayerReplyTemplate(selectedTemplate);
        // 处罚是“已确认违规”这一处理结论的必经操作，不能由回复模板是否携带
        // requires_punishment 决定；否则系统推荐到通用结案模板时，处罚区会被隐藏。
        const shouldShowPunishmentAction =
            ticket?.type === TicketType.ReportPlayer && selectedConclusion?.id === 'accepted';
        const disabledByVariables = missingVariables.length > 0;
        const steps = ['接单确认', '判断类型', '核查信息', '选择结论', '生成回复', '记录动作'];
        const latestActionContext = actionContexts[0];
        const mergeMigrationFieldValues = (
            overrides: Record<string, string>,
            previous: Record<string, string> = migrationFields
        ): Record<string, string> => ({
            ...previous,
            ...overrides,
            target_feedback_tid:
                overrides.target_feedback_tid ||
                overrides.feedback_tid ||
                previous.target_feedback_tid ||
                '',
            source_tid:
                overrides.source_tid || previous.source_tid || automationHints.feedback.sourceTid,
            count:
                overrides.count ||
                overrides.excerpt_count ||
                previous.count ||
                automationHints.feedback.count,
            excerpt_count:
                overrides.excerpt_count ||
                overrides.count ||
                previous.excerpt_count ||
                automationHints.feedback.excerptCount,
            attachment_count:
                overrides.attachment_count ||
                previous.attachment_count ||
                automationHints.feedback.attachmentCount,
        });
        const syncMigrationFields = (overrides: Record<string, string>) => {
            const next = mergeMigrationFieldValues(overrides);
            setMigrationFields(next);
            setVariables(prev => ({
                ...prev,
                feedback_tid: next.feedback_tid || prev.feedback_tid || '',
                target_feedback_tid:
                    next.target_feedback_tid || next.feedback_tid || prev.target_feedback_tid || '',
                target_tid: next.target_feedback_tid || next.feedback_tid || prev.target_tid || '',
                source_tid: next.source_tid || prev.source_tid || '',
                count: next.count || prev.count || '',
                excerpt_count: next.excerpt_count || next.count || prev.excerpt_count || '',
                attachment_count: next.attachment_count || prev.attachment_count || '',
                match_percent: next.match_percent || prev.match_percent || '',
            }));
        };
        const syncMigrationDetail = (detail: TicketFeedbackMigrationSyncDetail) => {
            const currentTid = ticket?.tid ? String(ticket.tid) : '';
            if (!currentTid || String(detail.sourceTid) !== currentTid) return;
            const feedbackTid = String(detail.feedbackTid || '').trim();
            if (!feedbackTid) return;
            syncMigrationFields({
                feedback_tid: feedbackTid,
                target_feedback_tid: feedbackTid,
                target_tid: feedbackTid,
                source_tid: currentTid,
                count:
                    detail.excerptCount != null
                        ? String(detail.excerptCount)
                        : automationHints.feedback.count,
                excerpt_count:
                    detail.excerptCount != null
                        ? String(detail.excerptCount)
                        : automationHints.feedback.excerptCount,
                attachment_count:
                    detail.attachmentCount != null
                        ? String(detail.attachmentCount)
                        : automationHints.feedback.attachmentCount,
                match_percent:
                    detail.matchPercent != null
                        ? String(detail.matchPercent)
                        : automationHints.feedback.matchPercent,
            });
        };

        useEffect(() => {
            if (typeof window !== 'undefined') {
                window.localStorage.setItem(noviceStorageKey, String(noviceMode));
            }
        }, [noviceMode]);

        useEffect(() => {
            let cancelled = false;
            void fetchData<TicketTemplateLibraryListResponse>({
                url: '/ticket-quality/templates',
                method: 'GET',
                data: { page: 1, pageSize: 200 },
                setData: data => {
                    if (cancelled) return;
                    const templates = data.templates
                        .map(normalizeLibraryTemplate)
                        .filter(template => template.id && template.body);
                    // The bundled library keeps the guide usable before the server-side library is initialized.
                    if (templates.length > 0) setTicketTemplates(templates);
                },
            }).catch(() => undefined);
            return () => {
                cancelled = true;
            };
        }, []);

        useEffect(() => {
            const ticketText = `${ticket?.title || ''}\n${ticket?.details?.map(item => item.content).join('\n') || ''}`;
            const structuredViolationType = extractStructuredViolationType(ticket);
            const currentTicketId = ticket?.tid ? String(ticket.tid) : '';
            const ticketChanged = lastPunishmentTicketIdRef.current !== currentTicketId;
            lastPunishmentTicketIdRef.current = currentTicketId;
            setPunishmentDraft(prev => {
                const suggestion =
                    !ticketChanged && prev.standard_id
                        ? getPunishmentSuggestionByStandardId(prev.standard_id, historyCount)
                        : inferPunishmentStandard(
                              ticketText,
                              historyCount,
                              structuredViolationType
                          );
                return createPunishmentDraft(suggestion);
            });
        }, [historyCount, ticket]);

        useEffect(() => {
            const tid = ticket?.tid ? String(ticket.tid) : undefined;
            setActionContexts(loadTicketActionContexts(tid));
            const handleUpdate = (event: Event) => {
                const detail = (event as CustomEvent<TicketActionContext>).detail;
                if (!detail || detail.tid !== tid) return;
                setActionContexts(loadTicketActionContexts(tid));
            };
            window.addEventListener(ticketActionContextEvent, handleUpdate);
            return () => window.removeEventListener(ticketActionContextEvent, handleUpdate);
        }, [ticket?.tid]);

        useEffect(() => {
            if (typeof window === 'undefined' || !ticket?.tid) return;
            const currentTid = String(ticket.tid);
            const cached = getTicketFeedbackMigrationSync(currentTid);
            if (cached) syncMigrationDetail(cached);
            const handleFeedbackMigrationSync = (event: Event) => {
                const detail = (event as CustomEvent<TicketFeedbackMigrationSyncDetail>).detail;
                if (!detail) return;
                syncMigrationDetail(detail);
            };
            window.addEventListener(ticketFeedbackMigrationSyncEvent, handleFeedbackMigrationSync);
            return () =>
                window.removeEventListener(
                    ticketFeedbackMigrationSyncEvent,
                    handleFeedbackMigrationSync
                );
        }, [automationHints.feedback, ticket?.tid]);

        useEffect(() => {
            if (!ticket?.tid) return;
            let cancelled = false;
            fetchData({
                url: '/ticket/admin/recommendation',
                method: 'GET',
                data: { sourceTid: ticket.tid },
                setData: (res: any) => {
                    if (cancelled) return;
                    const rec = res?.result?.recommendation;
                    const targetFeedbackTid = rec?.target_feedback_tid;
                    if (!targetFeedbackTid || (rec.status !== 'PENDING' && rec.status !== 'VIEWED'))
                        return;
                    syncMigrationFields({
                        feedback_tid: String(targetFeedbackTid),
                        target_feedback_tid: String(targetFeedbackTid),
                        target_tid: String(targetFeedbackTid),
                        source_tid: String(ticket.tid),
                        count: automationHints.feedback.count,
                        excerpt_count: automationHints.feedback.excerptCount,
                        attachment_count: automationHints.feedback.attachmentCount,
                        match_percent: automationHints.feedback.matchPercent,
                    });
                },
            });
            return () => {
                cancelled = true;
            };
        }, [automationHints.feedback, ticket?.tid, ticket?.details?.length]);

        useEffect(() => {
            if (ticket?.type !== TicketType.Argument) {
                setAccountStatus(null);
                return;
            }
            const panelReason = currentAppealBanData?.reason || '';
            const panelPunishType =
                currentAppealBanData?.type === 'MUTE'
                    ? '禁言'
                    : currentAppealBanData?.type
                      ? '账号封禁/小黑屋'
                      : '';
            const panelExpireAt = currentAppealBanData?.dateexpire || '';
            const syncPanelVariables = (summary: string) => {
                const matchedStandard = matchPunishmentStandard(panelReason);
                setVariables(prev => ({
                    ...prev,
                    account: ticket.initiator || ticket.target || prev.account || '',
                    punishment_type: panelPunishType || prev.punishment_type || '账号处罚',
                    account_status: summary,
                    checked_scope: '处罚记录、账号当前状态、历史申诉与抄送信息',
                    violation_type:
                        matchedStandard?.label || panelReason || prev.violation_type || '',
                    reason: panelReason || prev.reason || '',
                    rule_ref: matchedStandard?.ruleRef || prev.rule_ref || '',
                    penalty_summary: panelReason || prev.penalty_summary || '',
                    duration: panelExpireAt || prev.duration || '',
                }));
            };
            if (!ticket.creator_openid) {
                if (panelReason || panelExpireAt || panelPunishType) {
                    const summary = [
                        panelPunishType ? `处罚类型：${panelPunishType}` : '',
                        panelReason ? `处罚理由：${panelReason}` : '',
                        panelExpireAt ? `处罚到期：${panelExpireAt}` : '',
                    ]
                        .filter(Boolean)
                        .join('；');
                    setAccountStatus({ summary });
                    syncPanelVariables(summary);
                    return;
                }
                setAccountStatus(null);
                return;
            }
            void fetchData({
                url: '/user/punishment',
                method: 'GET',
                data: { openid: ticket.creator_openid },
                setData: response => {
                    const data = response.data || response;
                    const isFrozen = data?.is_frozen === 1;
                    const isMuted = data?.is_muted === 1;
                    const muteExpiresAt = data?.mute_expires_at ?? null;
                    const summary = [
                        isFrozen ? '账号冻结中' : '账号未冻结',
                        isMuted
                            ? `禁言中${muteExpiresAt ? `，到期 ${muteExpiresAt}` : ''}`
                            : '未禁言',
                        panelReason ? `处罚理由：${panelReason}` : '',
                        panelExpireAt ? `处罚到期：${panelExpireAt}` : '',
                    ]
                        .filter(Boolean)
                        .join('；');
                    const matchedStandard = matchPunishmentStandard(panelReason);
                    setAccountStatus({ isFrozen, isMuted, muteExpiresAt, summary });
                    setVariables(prev => ({
                        ...prev,
                        account: ticket.initiator || ticket.target || prev.account || '',
                        punishment_type:
                            panelPunishType ||
                            (isFrozen
                                ? '账号冻结/封禁'
                                : isMuted
                                  ? '禁言'
                                  : prev.punishment_type || '账号处罚'),
                        account_status: summary,
                        checked_scope: '处罚记录、账号当前状态、历史申诉与抄送信息',
                        violation_type:
                            matchedStandard?.label || panelReason || prev.violation_type || '',
                        reason: panelReason || prev.reason || '',
                        rule_ref: matchedStandard?.ruleRef || prev.rule_ref || '',
                        penalty_summary: panelReason || prev.penalty_summary || '',
                        duration: panelExpireAt || prev.duration || '',
                    }));
                },
            }).catch(() => setAccountStatus(null));
        }, [currentAppealBanData, ticket]);

        useEffect(() => {
            const nextConclusion = route.conclusions[0];
            const nextRecommended = getTemplatesForRoute(
                route,
                nextConclusion,
                analysis.intent,
                ticketTemplates
            );
            const cachedMigration = ticket?.tid ? getTicketFeedbackMigrationSync(ticket.tid) : null;
            const cachedFeedbackTid = cachedMigration?.feedbackTid
                ? String(cachedMigration.feedbackTid)
                : '';
            const cachedExcerptCount =
                cachedMigration?.excerptCount != null ? String(cachedMigration.excerptCount) : '';
            const cachedAttachmentCount =
                cachedMigration?.attachmentCount != null
                    ? String(cachedMigration.attachmentCount)
                    : '';
            const cachedMatchPercent =
                cachedMigration?.matchPercent != null ? String(cachedMigration.matchPercent) : '';
            setGuideStarted(false);
            setUseRecommendedFlow(true);
            setSelectedConclusionId(nextConclusion?.id ?? '');
            setSelectedId(nextRecommended[0]?.id ?? ticketTemplates[0]?.id ?? '');
            setClosingType(nextConclusion?.closingType ?? 'normal');
            setCurrentStep(firstReplyRecommended ? 0 : 1);
            setCheckedItems([]);
            setMigrationFields({
                feedback_tid: cachedFeedbackTid || automationHints.feedback.feedbackTid,
                target_feedback_tid:
                    cachedFeedbackTid || automationHints.feedback.targetFeedbackTid,
                source_tid: automationHints.feedback.sourceTid,
                count: cachedExcerptCount || automationHints.feedback.count,
                excerpt_count: cachedExcerptCount || automationHints.feedback.excerptCount,
                attachment_count: cachedAttachmentCount || automationHints.feedback.attachmentCount,
                match_percent: cachedMatchPercent || automationHints.feedback.matchPercent,
            });
        }, [
            analysis.intent,
            automationHints,
            firstReplyRecommended,
            route,
            ticket?.tid,
            ticketTemplates,
        ]);

        useEffect(() => {
            if (!selectedConclusion) return;
            setClosingType(selectedConclusion.closingType);
        }, [selectedConclusion]);

        useEffect(() => {
            if (!latestActionContext) return;
            if (
                latestActionContext.kind === 'rp_punishment_applied' &&
                route.id === 'rp_violation_report'
            ) {
                const accepted = route.conclusions.find(item => item.id === 'accepted');
                if (accepted && selectedConclusionId !== accepted.id) {
                    const nextRecommended = getTemplatesForRoute(
                        route,
                        accepted,
                        analysis.intent,
                        ticketTemplates
                    );
                    setSelectedConclusionId(accepted.id);
                    setSelectedId(nextRecommended[0]?.id ?? ticketTemplates[0]?.id ?? '');
                    changeStep(4);
                }
            }
            if (
                latestActionContext.kind === 'ag_account_restored' &&
                route.id === 'ag_account_appeal'
            ) {
                const mistake = route.conclusions.find(item => item.id === 'mistake');
                if (mistake && selectedConclusionId !== mistake.id) {
                    const nextRecommended = getTemplatesForRoute(
                        route,
                        mistake,
                        analysis.intent,
                        ticketTemplates
                    );
                    setSelectedConclusionId(mistake.id);
                    setSelectedId(nextRecommended[0]?.id ?? ticketTemplates[0]?.id ?? '');
                    changeStep(4);
                }
            }
        }, [analysis.intent, latestActionContext, route, selectedConclusionId, ticketTemplates]);

        useEffect(() => {
            if (!selectedTemplate) return;
            const defaults = createVariableDefaults(ticket, latestActionContext);
            const savedDraft =
                draftKey && typeof window !== 'undefined'
                    ? window.localStorage.getItem(draftKey)
                    : null;
            if (savedDraft) {
                try {
                    const parsed = JSON.parse(savedDraft) as {
                        variables?: Record<string, string>;
                        preview?: string;
                        closingType?: TemplateClosingType;
                    };
                    const cachedMigration = ticket?.tid
                        ? getTicketFeedbackMigrationSync(ticket.tid)
                        : null;
                    const cachedFeedbackTid = cachedMigration?.feedbackTid
                        ? String(cachedMigration.feedbackTid)
                        : '';
                    const savedVariables = { ...(parsed.variables ?? {}) };
                    if (!savedVariables.account && defaults.account) {
                        savedVariables.account = defaults.account;
                    }
                    setVariables({
                        ...savedVariables,
                        ...(cachedFeedbackTid
                            ? {
                                  feedback_tid: cachedFeedbackTid,
                                  target_feedback_tid: cachedFeedbackTid,
                                  target_tid: cachedFeedbackTid,
                                  source_tid: ticket?.tid
                                      ? String(ticket.tid)
                                      : savedVariables.source_tid || '',
                                  count:
                                      cachedMigration?.excerptCount != null
                                          ? String(cachedMigration.excerptCount)
                                          : savedVariables.count || automationHints.feedback.count,
                                  excerpt_count:
                                      cachedMigration?.excerptCount != null
                                          ? String(cachedMigration.excerptCount)
                                          : savedVariables.excerpt_count ||
                                            automationHints.feedback.excerptCount,
                                  attachment_count:
                                      cachedMigration?.attachmentCount != null
                                          ? String(cachedMigration.attachmentCount)
                                          : savedVariables.attachment_count ||
                                            automationHints.feedback.attachmentCount,
                                  match_percent:
                                      cachedMigration?.matchPercent != null
                                          ? String(cachedMigration.matchPercent)
                                          : savedVariables.match_percent ||
                                            automationHints.feedback.matchPercent,
                              }
                            : migrationFields),
                    });
                    setEditablePreview(parsed.preview ?? selectedTemplate.body);
                    if (parsed.closingType) setClosingType(parsed.closingType);
                    skipNextPreviewSyncRef.current = true;
                    return;
                } catch {
                    window.localStorage.removeItem(draftKey);
                }
            }
            const nextVariables = selectedTemplate.variables.reduce<Record<string, string>>(
                (acc, name) => {
                    acc[name] = defaults[name] ?? '';
                    return acc;
                },
                {}
            );
            const cachedMigration = ticket?.tid ? getTicketFeedbackMigrationSync(ticket.tid) : null;
            const cachedFeedbackTid = cachedMigration?.feedbackTid
                ? String(cachedMigration.feedbackTid)
                : '';
            if (cachedFeedbackTid) {
                nextVariables.feedback_tid = cachedFeedbackTid;
                nextVariables.target_feedback_tid = cachedFeedbackTid;
                nextVariables.target_tid = cachedFeedbackTid;
                nextVariables.source_tid = ticket?.tid
                    ? String(ticket.tid)
                    : nextVariables.source_tid || '';
                nextVariables.count =
                    cachedMigration?.excerptCount != null
                        ? String(cachedMigration.excerptCount)
                        : nextVariables.count || automationHints.feedback.count;
                nextVariables.excerpt_count =
                    cachedMigration?.excerptCount != null
                        ? String(cachedMigration.excerptCount)
                        : nextVariables.excerpt_count || automationHints.feedback.excerptCount;
                nextVariables.attachment_count =
                    cachedMigration?.attachmentCount != null
                        ? String(cachedMigration.attachmentCount)
                        : nextVariables.attachment_count ||
                          automationHints.feedback.attachmentCount;
                nextVariables.match_percent =
                    cachedMigration?.matchPercent != null
                        ? String(cachedMigration.matchPercent)
                        : nextVariables.match_percent || automationHints.feedback.matchPercent;
            } else {
                Object.assign(nextVariables, migrationFields);
            }
            setVariables(nextVariables);
        }, [
            automationHints.feedback,
            draftKey,
            latestActionContext,
            migrationFields,
            selectedTemplate,
            ticket,
        ]);

        useEffect(() => {
            if (skipNextPreviewSyncRef.current) {
                skipNextPreviewSyncRef.current = false;
                return;
            }
            setEditablePreview(composedReply.text);
        }, [composedReply.text]);

        useLayoutEffect(() => {
            if (pendingPageScrollYRef.current == null) return;
            window.scrollTo({ top: pendingPageScrollYRef.current, behavior: 'auto' });
            pendingPageScrollYRef.current = null;
        }, [currentStep, guideStarted]);

        const buildUsage = (
            manualShortReply = false,
            audience: 'player' | 'internal' = isPlayerReply ? 'player' : 'internal'
        ): TemplateUsagePayload => ({
            ticket_id: ticket?.tid,
            template_id: selectedTemplate?.id,
            channel: selectedTemplate?.channel,
            scenario: selectedTemplate?.scenario,
            difficulty: selectedTemplate?.difficulty,
            outcome: selectedTemplate?.outcome,
            variables,
            final_body: editablePreview,
            whether_modified: isModified,
            manual_short_reply: manualShortReply,
            processing_route_id: route.id,
            intent_type: analysis.intent.intent,
            hit_keywords: analysis.matchedKeywords,
            hit_reason: analysis.hitReason,
            selected_conclusion: selectedConclusion?.id,
            checklist_items: checklist.map(item => item.id),
            checklist_completed: checkedItems,
            novice_mode: noviceMode,
            reply_audience: audience,
            closing_type: closingType,
            composed_parts: composedReply.parts,
            automation_hints: automationHints,
            migration_fields: migrationFields,
            action_context: latestActionContext,
        });

        const insertPreview = () => {
            form.setFieldValue('details', editablePreview);
            form.setFieldValue('type', isPlayerReply ? 'reply' : 'note');
            form.setFieldValue('templateUsage', buildUsage(false));
        };

        const handleDirectSend = () => {
            form.setFieldValue('details', editablePreview);
            form.setFieldValue('type', isPlayerReply ? 'reply' : 'note');
            onDirectSend(buildUsage(false));
        };

        const sendFirstReply = (asNote = false) => {
            form.setFieldValue('details', FIRST_RESPONSE_TEMPLATE.body);
            form.setFieldValue('type', asNote ? 'note' : 'reply');
            onDirectSend({
                ticket_id: ticket?.tid,
                template_id: FIRST_RESPONSE_TEMPLATE.id,
                channel: '接单确认',
                scenario: '接单确认',
                difficulty: 'L0',
                outcome: 'pending',
                variables: {},
                final_body: FIRST_RESPONSE_TEMPLATE.body,
                whether_modified: false,
                manual_short_reply: false,
                processing_route_id: route.id,
                intent_type: analysis.intent.intent,
                hit_keywords: analysis.matchedKeywords,
                hit_reason: analysis.hitReason,
                selected_conclusion: 'first_response',
                checklist_items: checklist.map(item => item.id),
                checklist_completed: checkedItems,
                novice_mode: noviceMode,
                reply_audience: asNote ? 'internal' : 'player',
                closing_type: 'normal',
                composed_parts: ['first_response'],
                automation_hints: automationHints,
                migration_fields: migrationFields,
                action_context: latestActionContext,
            });
        };

        const saveDraft = () => {
            if (!draftKey || typeof window === 'undefined') return;
            window.localStorage.setItem(
                draftKey,
                JSON.stringify({
                    variables,
                    preview: editablePreview,
                    closingType,
                    savedAt: new Date().toISOString(),
                })
            );
        };

        const selectConclusion = (conclusionId: string) => {
            const conclusion = route.conclusions.find(item => item.id === conclusionId);
            const nextRecommended = getTemplatesForRoute(
                route,
                conclusion,
                analysis.intent,
                ticketTemplates
            );
            setSelectedConclusionId(conclusionId);
            setSelectedId(nextRecommended[0]?.id ?? ticketTemplates[0]?.id ?? '');
            if (feedbackConclusionIds.has(conclusionId)) {
                applyMigrationFields();
            }
            changeStep(4);
        };

        const markTemplateButtonUsage = (event: React.MouseEvent<HTMLElement>) => {
            if (!(event.target as HTMLElement).closest('button, [role="radio"]')) return;

            const usage = buildUsage(false);
            form.setFieldValue('templateUsage', usage);
            if (!ticket?.tid || templateUsageRecordedForTicketRef.current === ticket.tid) return;

            templateUsageRecordedForTicketRef.current = ticket.tid;
            void fetchData({
                url: '/ticket/template-usage',
                method: 'POST',
                data: { tid: ticket.tid, templateUsage: usage },
            });
        };

        const applyMigrationFields = (overrides: Record<string, string> = migrationFields) => {
            syncMigrationFields(overrides);
        };

        const updateMigrationField = (name: string, value: string) => {
            syncMigrationFields({ [name]: value });
        };

        const executePunishment = async () => {
            if (!ticket?.target) {
                messageApi.warning('当前工单没有被举报玩家，无法执行处罚');
                return;
            }
            if (
                punishmentDraft.action !== 'warn' &&
                punishmentDraft.action !== 'overwatch' &&
                (!punishmentDraft.duration_hours || Number(punishmentDraft.duration_hours) <= 0)
            ) {
                messageApi.warning('请选择或填写有效的处罚时长');
                return;
            }
            setPunishSubmitting(true);
            try {
                const values = {
                    ecid: ticket.target,
                    type: punishmentDraft.action,
                    value: punishmentDraft.duration_hours,
                    reason: punishmentDraft.reason,
                    violation_type: punishmentDraft.violation_type,
                    rule_ref: punishmentDraft.rule_ref,
                    standard: punishmentDraft.standard,
                };
                await fetchData({
                    url: '/ec/fast-action',
                    method: 'POST',
                    data: {
                        ecid: ticket.target,
                        action: 'punish',
                        ...(punishmentDraft.action !== 'warn' &&
                            punishmentDraft.action !== 'overwatch' && {
                                time: Number(punishmentDraft.duration_hours || 0),
                            }),
                        reason: punishmentDraft.reason,
                        type: punishmentDraft.action,
                        authorizer: `TID_${ticket.tid}`,
                        tid: String(ticket.tid),
                    },
                    setData: () => {
                        const context = buildFastActionContext({
                            tid: String(ticket.tid),
                            action: 'punish',
                            ecid: ticket.target,
                            values,
                        });
                        saveTicketActionContext(context);
                        setVariables(prev => ({
                            ...prev,
                            reported_player: ticket.target,
                            violation_type: punishmentDraft.violation_type,
                            reason: punishmentDraft.reason,
                            rule_ref: punishmentDraft.rule_ref,
                            punishment_type:
                                punishmentDraft.action === 'mute'
                                    ? '禁言'
                                    : punishmentDraft.action === 'warn'
                                      ? '警告'
                                      : punishmentDraft.action === 'ban'
                                        ? '封禁'
                                        : '小黑屋',
                            duration_hours: punishmentDraft.duration_hours,
                            result_summary: context.resultSummary || '已完成处罚处理',
                        }));
                        messageApi.success('处罚已执行，并已同步到模板变量');
                    },
                });
            } catch {
                messageApi.error('处罚执行失败，请检查 fast-action 返回结果');
            } finally {
                setPunishSubmitting(false);
            }
        };

        const startRecommendedFlow = () => {
            setNoviceMode(true);
            setUseRecommendedFlow(true);
            setGuideStarted(true);
            changeStep(firstReplyRecommended ? 0 : 1);
        };

        const startManualFlow = () => {
            setUseRecommendedFlow(false);
            setGuideStarted(true);
            changeStep(4);
        };

        const renderStepHint = (description: React.ReactNode) => (
            <div
                className={`ticket-template-guide__hint${
                    noviceMode ? '' : ' ticket-template-guide__is-hidden'
                }`}
                aria-hidden={!noviceMode}
            >
                <InfoCircleOutlined className="ticket-template-guide__hint-icon" />
                <span>{description}</span>
            </div>
        );

        const renderGuideNotice = (
            tone: 'info' | 'success' | 'warning',
            title: React.ReactNode,
            content: React.ReactNode,
            hidden = false
        ) => {
            const icon =
                tone === 'success' ? (
                    <CheckCircleFilled className="ticket-template-guide__notice-icon" />
                ) : tone === 'warning' ? (
                    <ExclamationCircleFilled className="ticket-template-guide__notice-icon" />
                ) : (
                    <InfoCircleOutlined className="ticket-template-guide__notice-icon" />
                );
            return (
                <div
                    className={`ticket-template-guide__notice ticket-template-guide__notice--${tone}${
                        hidden ? ' ticket-template-guide__is-hidden' : ''
                    }`}
                    aria-hidden={hidden}
                >
                    {icon}
                    <div className="ticket-template-guide__notice-content">
                        <div className="ticket-template-guide__notice-title">
                            <Text strong>{title}</Text>
                        </div>
                        {content}
                    </div>
                </div>
            );
        };

        const renderRouteSummary = (showTrainingGuide = false) => (
            <div className="ticket-template-guide__summary">
                <div className="ticket-template-guide__summary-row">
                    <Space size={6} wrap>
                        <Text type="secondary">识别结果</Text>
                        <Text strong>{analysis.intent.label}</Text>
                    </Space>
                    <Space size={6} wrap>
                        <Text type="secondary">推荐路径</Text>
                        <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                            {route.title}
                        </Tag>
                    </Space>
                    {analysis.matchedKeywords.length > 0 && (
                        <Space size={4} wrap>
                            <Text type="secondary">命中关键词</Text>
                            {analysis.matchedKeywords.map(keyword => (
                                <Tag key={keyword} style={{ marginInlineEnd: 0 }}>
                                    {keyword}
                                </Tag>
                            ))}
                        </Space>
                    )}
                </div>
                {showTrainingGuide && (
                    <Text type="secondary">{getChannelTrainingGuide(ticket?.type)}</Text>
                )}
            </div>
        );

        const renderDecisionPage = () => (
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <div className="ticket-template-guide__section">
                    <Space direction="vertical" size={8} style={{ width: '100%' }}>
                        <Text strong>开始处理</Text>
                        <Text type="secondary">
                            系统已完成初步判断；你可以按建议逐步处理，也可以直接进入模板中心。
                        </Text>
                        {renderRouteSummary()}
                        <div className="ticket-template-guide__actions">
                            <Button type="primary" onClick={startRecommendedFlow}>
                                使用推荐流程
                            </Button>
                            <Button onClick={startManualFlow}>
                                直接选择模板
                            </Button>
                        </div>
                    </Space>
                </div>
            </Space>
        );

        const renderEvidenceHints = () => {
            if (ticket?.type !== TicketType.ReportPlayer) return null;
            const { evidence } = automationHints;
            const hasEvidence =
                evidence.replayIds.length > 0 ||
                evidence.links.length > 0 ||
                evidence.videoAttachments.length > 0 ||
                evidence.imageAttachments.length > 0;
            return renderGuideNotice(
                hasEvidence ? 'success' : 'warning',
                hasEvidence ? '已识别举报材料' : '暂未识别可直接核查的材料',
                <Space direction="vertical" size={6}>
                    <Text>{evidence.summary}</Text>
                    {hasEvidence && (
                        <Space wrap>
                            {evidence.replayIds.map(id => (
                                <Tag color="blue" key={`replay-${id}`}>
                                    回放 {id}
                                </Tag>
                            ))}
                            {evidence.videoAttachments.length > 0 && (
                                <Tag color="purple">视频 {evidence.videoAttachments.length}</Tag>
                            )}
                            {evidence.imageAttachments.length > 0 && (
                                <Tag color="cyan">图片 {evidence.imageAttachments.length}</Tag>
                            )}
                            {evidence.links.length > 0 && (
                                <Tag color="geekblue">链接 {evidence.links.length}</Tag>
                            )}
                        </Space>
                    )}
                    <Text type="secondary">
                        已同步至回放、附件与核查范围等模板变量。
                    </Text>
                </Space>
            );
        };

        const renderActionContext = () => {
            if (!latestActionContext) return null;
            const message =
                latestActionContext.kind === 'rp_punishment_applied'
                    ? '已同步处罚动作结果'
                    : latestActionContext.kind === 'ag_account_restored'
                      ? '已同步账号恢复动作结果'
                      : '已同步快捷动作结果';
            return renderGuideNotice(
                'success',
                message,
                <Space direction="vertical" size={4}>
                    <Text>
                        对象：{latestActionContext.target || latestActionContext.ecid || '-'}；结果：
                        {latestActionContext.resultSummary || latestActionContext.action}
                    </Text>
                    {latestActionContext.reason && (
                        <Text>原因/依据：{latestActionContext.reason}</Text>
                    )}
                    {latestActionContext.durationHours && (
                        <Text>时长：{latestActionContext.durationHours} 小时</Text>
                    )}
                    <Text type="secondary">处理结果已同步至相关模板变量。</Text>
                </Space>
            );
        };

        const renderAccountStatus = () => {
            if (ticket?.type !== TicketType.Argument) return null;
            return renderGuideNotice(
                accountStatus ? 'info' : 'warning',
                '账号状态',
                <Text>
                    {accountStatus?.summary ||
                        '暂未读取到账号状态，请先确认申请人 OpenID 或使用处罚抄送核查。'}
                </Text>
            );
        };

        const renderPunishmentActionPanel = () => {
            if (!shouldShowPunishmentAction) return null;
            const isOverwatchAction = punishmentDraft.action === 'overwatch';
            const durationDisabled = punishmentDraft.action === 'warn' || isOverwatchAction;
            const missingDuration =
                !durationDisabled &&
                (!punishmentDraft.duration_hours || Number(punishmentDraft.duration_hours) <= 0);
            const durationSelectValue = PUNISHMENT_DURATION_PRESETS.some(
                value => value === punishmentDraft.duration_hours
            )
                ? punishmentDraft.duration_hours
                : 'custom';
            return (
                <div className="ticket-template-guide__section">
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Space align="center" wrap>
                            <Text strong>处罚组合拳</Text>
                            <Tag color={punishmentDraft.action === 'mute' ? 'purple' : 'blue'}>
                                {punishmentDraft.action === 'mute'
                                    ? '语言违规：只禁言'
                                    : punishmentDraft.action === 'warn'
                                      ? '首次普通违规：警告'
                                      : '行为违规：小黑屋/封禁'}
                            </Tag>
                        </Space>
                        {renderGuideNotice(
                            'info',
                            isOverwatchAction ? '监管观察说明' : '玩家守则建议',
                            <Text>{punishmentDraft.standard}</Text>
                        )}
                        <div className="ticket-template-guide__form-grid">
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>历史有效处罚/警告次数</Text>
                                <Input
                                    type="number"
                                    min={0}
                                    value={historyCount}
                                    onChange={event =>
                                        setHistoryCount(
                                            Math.max(0, Number(event.target.value || 0))
                                        )
                                    }
                                />
                            </label>
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>违规类型</Text>
                                <Select
                                    showSearch
                                    value={punishmentDraft.standard_id}
                                    options={punishmentStandardOptions}
                                    optionFilterProp="label"
                                    onChange={standardId =>
                                        setPunishmentDraft(
                                            createPunishmentDraft(
                                                getPunishmentSuggestionByStandardId(
                                                    standardId,
                                                    historyCount
                                                )
                                            )
                                        )
                                    }
                                />
                            </label>
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>处罚动作</Text>
                                <Select
                                    value={punishmentDraft.action}
                                    options={[
                                        { value: 'warn', label: '警告' },
                                        { value: 'mute', label: '禁言' },
                                        { value: 'hack', label: '小黑屋' },
                                        { value: 'ban', label: '封禁' },
                                        { value: 'overwatch', label: '监管观察' },
                                    ]}
                                    onChange={value =>
                                        setPunishmentDraft(prev => ({
                                            ...prev,
                                            action: value as PunishmentFastActionType,
                                            ...(value === 'overwatch' ? overwatchDraftPatch : {}),
                                            duration_hours:
                                                value === 'warn' || value === 'overwatch'
                                                    ? ''
                                                    : prev.duration_hours,
                                        }))
                                    }
                                />
                            </label>
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>处罚时长（小时）</Text>
                                <Select
                                    disabled={durationDisabled}
                                    value={durationSelectValue}
                                    options={durationPresetOptions}
                                    onChange={value =>
                                        setPunishmentDraft(prev => ({
                                            ...prev,
                                            duration_hours:
                                                value === 'custom'
                                                    ? PUNISHMENT_DURATION_PRESETS.some(
                                                          preset => preset === prev.duration_hours
                                                      )
                                                        ? ''
                                                        : prev.duration_hours
                                                    : value,
                                        }))
                                    }
                                />
                                {durationSelectValue === 'custom' && (
                                    <Input
                                        disabled={durationDisabled}
                                        placeholder="自定义小时数"
                                        value={punishmentDraft.duration_hours}
                                        onChange={event =>
                                            setPunishmentDraft(prev => ({
                                                ...prev,
                                                duration_hours: event.target.value,
                                            }))
                                        }
                                    />
                                )}
                            </label>
                        </div>
                        <label style={{ display: 'grid', gap: 4 }}>
                            <Text>规则依据</Text>
                            <Input
                                value={punishmentDraft.rule_ref}
                                onChange={event =>
                                    setPunishmentDraft(prev => ({
                                        ...prev,
                                        rule_ref: event.target.value,
                                    }))
                                }
                            />
                        </label>
                        <label style={{ display: 'grid', gap: 4 }}>
                            <Text>处罚原因</Text>
                            <Input.TextArea
                                rows={2}
                                value={punishmentDraft.reason}
                                onChange={event =>
                                    setPunishmentDraft(prev => ({
                                        ...prev,
                                        reason: event.target.value,
                                    }))
                                }
                            />
                        </label>
                        <div className="ticket-template-guide__actions">
                            <Button
                                type="primary"
                                danger
                                loading={punishSubmitting}
                                disabled={
                                    !ticket?.target ||
                                    !punishmentDraft.violation_type ||
                                    !punishmentDraft.reason ||
                                    missingDuration
                                }
                                onClick={executePunishment}
                            >
                                执行处罚并同步回复
                            </Button>
                            <Button
                                onClick={() =>
                                    setVariables(prev => ({
                                        ...prev,
                                        reported_player: ticket?.target || '',
                                        violation_type: punishmentDraft.violation_type,
                                        reason: punishmentDraft.reason,
                                        rule_ref: punishmentDraft.rule_ref,
                                        duration_hours: punishmentDraft.duration_hours,
                                    }))
                                }
                            >
                                仅同步到模板变量
                            </Button>
                        </div>
                    </Space>
                </div>
            );
        };

        const renderMigrationFields = () => {
            if (!selectedConclusion || !feedbackConclusionIds.has(selectedConclusion.id))
                return null;
            return (
                <div className="ticket-template-guide__section">
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Text strong>反馈中心迁移字段</Text>
                        <Text type="secondary">
                            选择迁移、挂接或管理员代发后，只需要在这里填一次，系统会同步到
                            feedback_tid、count、excerpt_count、attachment_count 等模板变量。
                        </Text>
                        <div className="ticket-template-guide__field-grid">
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>反馈 TID</Text>
                                <Input
                                    placeholder="例如 12345"
                                    value={migrationFields.feedback_tid}
                                    onChange={event =>
                                        updateMigrationField('feedback_tid', event.target.value)
                                    }
                                />
                            </label>
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>摘录条数</Text>
                                <Input
                                    placeholder="例如 2"
                                    value={migrationFields.excerpt_count}
                                    onChange={event =>
                                        updateMigrationField('excerpt_count', event.target.value)
                                    }
                                />
                            </label>
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>附件数</Text>
                                <Input
                                    placeholder="例如 3"
                                    value={migrationFields.attachment_count}
                                    onChange={event =>
                                        updateMigrationField('attachment_count', event.target.value)
                                    }
                                />
                            </label>
                            <label style={{ display: 'grid', gap: 4 }}>
                                <Text>匹配度</Text>
                                <Input
                                    placeholder="例如 86%"
                                    value={migrationFields.match_percent}
                                    onChange={event =>
                                        updateMigrationField('match_percent', event.target.value)
                                    }
                                />
                            </label>
                        </div>
                        <div className="ticket-template-guide__actions">
                            <Button onClick={() => applyMigrationFields()}>同步到模板变量</Button>
                            <Text type="secondary">
                                当前自动识别：
                                {automationHints.feedback.feedbackTid
                                    ? `反馈 ${automationHints.feedback.feedbackTid}`
                                    : '未识别反馈 TID'}
                                ， 摘录 {automationHints.feedback.excerptCount} 条，附件{' '}
                                {automationHints.feedback.attachmentCount} 个
                            </Text>
                        </div>
                    </Space>
                </div>
            );
        };

        const renderTemplateFilters = () => (
            <Space wrap size={8} aria-label="模板筛选">
                <Select
                    allowClear
                    showSearch
                    size="small"
                    aria-label="工单通道"
                    placeholder="工单通道"
                    style={{ width: 132 }}
                    value={filters.channel}
                    options={channelOptions}
                    onChange={channel => setFilters(prev => ({ ...prev, channel }))}
                />
                <Select
                    allowClear
                    showSearch
                    size="small"
                    aria-label="处理场景"
                    placeholder="处理场景"
                    style={{ width: 160 }}
                    value={filters.scenario}
                    options={scenarioOptions}
                    onChange={scenario => setFilters(prev => ({ ...prev, scenario }))}
                />
                <Select
                    allowClear
                    showSearch
                    size="small"
                    aria-label="难度"
                    placeholder="难度"
                    style={{ width: 96 }}
                    value={filters.difficulty}
                    options={difficultyOptions}
                    onChange={difficulty => setFilters(prev => ({ ...prev, difficulty }))}
                />
                <Select
                    allowClear
                    showSearch
                    size="small"
                    aria-label="处理结果"
                    placeholder="处理结果"
                    style={{ width: 128 }}
                    value={filters.outcome}
                    options={outcomeOptions}
                    onChange={outcome => setFilters(prev => ({ ...prev, outcome }))}
                />
                <Input
                    allowClear
                    size="small"
                    aria-label="关键词搜索"
                    prefix={<SearchOutlined />}
                    placeholder="关键词搜索"
                    style={{ width: 180 }}
                    value={filters.keyword}
                    onChange={event =>
                        setFilters(prev => ({ ...prev, keyword: event.target.value }))
                    }
                />
                <Button
                    size="small"
                    icon={<ClearOutlined />}
                    onClick={() => {
                        setFilters(emptyFilters);
                        setVariables({});
                    }}
                >
                    清空
                </Button>
            </Space>
        );

        const renderTemplatePicker = () => (
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
                <Space wrap size={6}>
                    {recommended.slice(0, 8).map(template => (
                        <Button
                            key={template.id}
                            size="small"
                            type={template.id === selectedTemplate?.id ? 'primary' : 'default'}
                            onClick={() => setSelectedId(template.id)}
                        >
                            {template.id}
                        </Button>
                    ))}
                </Space>
                <Collapse
                    size="small"
                    items={[
                        {
                            key: 'library',
                            label: '展开模板中心',
                            children: (
                                <Space direction="vertical" size={10} style={{ width: '100%' }}>
                                    {renderTemplateFilters()}
                                    <div
                                        role="listbox"
                                        aria-label="模板列表"
                                        style={{
                                            maxHeight: 220,
                                            overflow: 'auto',
                                            border: '1px solid var(--ant-color-border-secondary)',
                                            borderRadius: 6,
                                        }}
                                    >
                                        {filteredTemplates.length === 0 ? (
                                            <Empty
                                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                                description={gLang(
                                                    'ticketQuality.templates.noMatch'
                                                )}
                                            />
                                        ) : (
                                            filteredTemplates.map(template => (
                                                <button
                                                    key={template.id}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={
                                                        template.id === selectedTemplate?.id
                                                    }
                                                    onClick={() => setSelectedId(template.id)}
                                                    style={{
                                                        display: 'block',
                                                        width: '100%',
                                                        textAlign: 'left',
                                                        padding: '8px 10px',
                                                        border: 0,
                                                        borderBottom:
                                                            '1px solid var(--ant-color-border-secondary)',
                                                        background:
                                                            template.id === selectedTemplate?.id
                                                                ? 'var(--ant-color-primary-bg)'
                                                                : 'transparent',
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    <Space size={6} wrap>
                                                        <Text strong>{template.id}</Text>
                                                        <Text>{template.name}</Text>
                                                        <Tag>{template.difficulty}</Tag>
                                                        <Tag>{template.outcome}</Tag>
                                                        <Tag
                                                            color={
                                                                template.publicReply
                                                                    ? 'green'
                                                                    : 'orange'
                                                            }
                                                        >
                                                            {template.publicReply
                                                                ? '玩家侧回复'
                                                                : '内部备注'}
                                                        </Tag>
                                                    </Space>
                                                    <div>
                                                        <Text type="secondary">
                                                            {compactText(
                                                                template.whenToUse ||
                                                                    template.scenario
                                                            )}
                                                        </Text>
                                                    </div>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </Space>
                            ),
                        },
                    ]}
                />
            </Space>
        );

        const renderVariables = () => {
            if (!selectedTemplate || selectedTemplate.variables.length === 0) return null;
            return (
                <div className="ticket-template-guide__field-grid">
                    {selectedTemplate.variables.map(name => {
                        const guide = getVariableGuide(name);
                        return (
                            <label key={name} style={{ display: 'grid', gap: 4 }}>
                                <Space wrap>
                                    <Text
                                        strong
                                        type={
                                            missingVariables.includes(name) ? 'danger' : undefined
                                        }
                                    >
                                        {guide.label}
                                    </Text>
                                    <Tag>{`{{${name}}}`}</Tag>
                                    {(guide.required ?? true) && <Tag color="red">必填</Tag>}
                                </Space>
                                <Text
                                    type="secondary"
                                    className={
                                        noviceMode ? undefined : 'ticket-template-guide__is-hidden'
                                    }
                                    aria-hidden={!noviceMode}
                                >
                                    {guide.description}
                                </Text>
                                <Input
                                    status={missingVariables.includes(name) ? 'error' : undefined}
                                    placeholder={guide.examples[0] || guide.description}
                                    value={variables[name] ?? ''}
                                    onChange={event =>
                                        setVariables(prev => ({
                                            ...prev,
                                            [name]: event.target.value,
                                        }))
                                    }
                                />
                            </label>
                        );
                    })}
                </div>
            );
        };

        const renderReplyComposer = () => (
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
                {selectedTemplate && (
                    <Space wrap>
                        <Text strong>{selectedTemplate.name}</Text>
                        <Tag color={isPlayerReply ? 'green' : 'orange'}>
                            {isPlayerReply ? '玩家会看到' : '仅管理员可见'}
                        </Tag>
                        <Tag>{selectedTemplate.channel}</Tag>
                        <Tag>{getClosingByType(closingType).label}</Tag>
                    </Space>
                )}

                {selectedTemplate &&
                    renderGuideNotice(
                        'info',
                        '当前模板说明',
                        <Text>{selectedTemplate.whenToUse || selectedTemplate.scenario}</Text>,
                        !noviceMode
                    )}

                {!isPlayerReply && (
                    renderGuideNotice(
                        'warning',
                        '仅内部可见',
                        <Text>该模板不会发送给玩家，仅作为内部处理记录。</Text>
                    )
                )}

                {renderVariables()}

                {missingVariables.length > 0 && (
                    renderGuideNotice(
                        'warning',
                        '仍有变量未填写',
                        <Text>{missingVariables.map(name => getVariableGuide(name).label).join('、')}</Text>
                    )
                )}

                <Space wrap>
                    <Text strong>回复组合</Text>
                    <Checkbox
                        checked={includeGreeting}
                        onChange={event => setIncludeGreeting(event.target.checked)}
                    >
                        自动补称呼
                    </Checkbox>
                    <Checkbox
                        checked={includeClosing}
                        onChange={event => setIncludeClosing(event.target.checked)}
                    >
                        自动补结尾
                    </Checkbox>
                    <Select
                        size="small"
                        style={{ width: 180 }}
                        value={closingType}
                        options={TEMPLATE_CLOSINGS.map(item => ({
                            value: item.type,
                            label: item.label,
                        }))}
                        onChange={value => setClosingType(value as TemplateClosingType)}
                    />
                </Space>

                <label style={{ display: 'grid', gap: 4 }}>
                    <Space>
                        <Text strong>预览回复内容</Text>
                        {isModified && <Tag color="gold">已修改模板内容</Tag>}
                    </Space>
                    <Input.TextArea
                        value={editablePreview}
                        autoSize={{ minRows: 6, maxRows: 14 }}
                        onChange={event => setEditablePreview(event.target.value)}
                    />
                </label>

                {shortReply.isShort &&
                    renderGuideNotice('warning', '回复内容过短', <Text>{shortReply.message}</Text>)}
            </Space>
        );

        const renderStepBody = () => {
            if (!useRecommendedFlow) {
                return (
                    <Space direction="vertical" size={12} style={{ width: '100%' }}>
                        {renderStepHint(
                            '已进入自由处理模式：可以直接选择模板、编辑变量并发送。'
                        )}
                        {renderTemplatePicker()}
                        {renderReplyComposer()}
                        <Space wrap>
                            <Button onClick={() => setGuideStarted(false)}>返回推荐页</Button>
                            <Button disabled={disabledByVariables} onClick={insertPreview}>
                                插入回复
                            </Button>
                            <Button onClick={saveDraft}>保存草稿</Button>
                            <Button
                                type="primary"
                                icon={<SendOutlined />}
                                disabled={disabledByVariables}
                                onClick={handleDirectSend}
                            >
                                {isPlayerReply ? '发送玩家回复' : '记录内部备注'}
                            </Button>
                        </Space>
                    </Space>
                );
            }

            if (currentStep === 0) {
                if (ticket?.type === TicketType.Argument) {
                    return (
                        <Space direction="vertical" size={10} style={{ width: '100%' }}>
                            <Title level={5} style={{ margin: 0 }}>
                                第一步：处罚抄送
                            </Title>
                            {renderStepHint(
                                '先抄送处罚信息，确认账号、处罚类型、规则依据和证据范围，再决定解除、维持或要求补充材料。'
                            )}
                            {renderAccountStatus()}
                            <Space wrap>
                                <Button type="primary" onClick={() => setCopyMailOpen(true)}>
                                    打开处罚抄送
                                </Button>
                                <Button onClick={() => changeStep(1)}>已抄送，继续判断类型</Button>
                                <Button onClick={() => changeStep(1)}>跳过</Button>
                            </Space>
                        </Space>
                    );
                }
                return (
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Title level={5} style={{ margin: 0 }}>
                            第一步：接单确认
                        </Title>
                        {renderStepHint(
                            '此回复可先安抚玩家。发送后继续核查后续信息，不要直接结案。'
                        )}
                        <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                            {FIRST_RESPONSE_TEMPLATE.body}
                        </Paragraph>
                        <Space wrap>
                            {firstReplyRecommended ? (
                                <Button type="primary" onClick={() => sendFirstReply(false)}>
                                    回复
                                </Button>
                            ) : (
                                <Button type="primary" onClick={() => changeStep(1)}>
                                    下一步
                                </Button>
                            )}
                            <Button onClick={() => changeStep(1)}>跳过</Button>
                        </Space>
                    </Space>
                );
            }

            if (currentStep === 1) {
                return (
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Title level={5} style={{ margin: 0 }}>
                            第二步：判断类型
                        </Title>
                        {renderStepHint(
                            '确认系统推荐是否符合工单内容；若关键词误判，可直接切换为自由处理。'
                        )}
                        {renderRouteSummary(true)}
                        {renderAccountStatus()}
                        <Space wrap>
                            <Button type="primary" onClick={() => changeStep(2)}>
                                确认，继续核查
                            </Button>
                            <Button onClick={startManualFlow}>不采用推荐流程</Button>
                        </Space>
                    </Space>
                );
            }

            if (currentStep === 2) {
                return (
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Title level={5} style={{ margin: 0 }}>
                            第三步：核查信息
                        </Title>
                        {renderStepHint(
                            '先完成必要核查，再选择结论；必查项未确认时，发送前仍会提示。'
                        )}
                        {renderEvidenceHints()}
                        {renderPunishmentActionPanel()}
                        <Checkbox.Group
                            value={checkedItems}
                            onChange={values => setCheckedItems(values.map(String))}
                        >
                            <Space direction="vertical">
                                {checklist.map(item => (
                                    <Checkbox key={item.id} value={item.id}>
                                        {item.label}
                                        {item.required && (
                                            <Tag color="red" style={{ marginLeft: 6 }}>
                                                必查
                                            </Tag>
                                        )}
                                    </Checkbox>
                                ))}
                            </Space>
                        </Checkbox.Group>
                        {checklistRisk &&
                            renderGuideNotice('warning', '核查项待确认', <Text>{checklistRisk}</Text>)}
                        <Space wrap>
                            <Button onClick={() => changeStep(1)}>上一步</Button>
                            <Button type="primary" onClick={() => changeStep(3)}>
                                下一步，选择结论
                            </Button>
                        </Space>
                    </Space>
                );
            }

            if (currentStep === 3) {
                return (
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Title level={5} style={{ margin: 0 }}>
                            第四步：选择结论
                        </Title>
                        {renderStepHint(
                            '根据核查结果选择处理结论，系统会据此推荐对应模板和结案语。'
                        )}
                        {renderActionContext()}
                        {renderPunishmentActionPanel()}
                        <Radio.Group
                            value={selectedConclusionId}
                            onChange={event => selectConclusion(event.target.value)}
                        >
                            <Space wrap>
                                {route.conclusions.map(conclusion => (
                                    <Radio.Button key={conclusion.id} value={conclusion.id}>
                                        {conclusion.label}
                                    </Radio.Button>
                                ))}
                            </Space>
                        </Radio.Group>
                        {selectedConclusion &&
                            renderGuideNotice(
                                'info',
                                '系统建议下一步',
                                <Text>{selectedConclusion.nextAction}</Text>
                            )}
                        {renderMigrationFields()}
                        <Space wrap>
                            <Button onClick={() => changeStep(2)}>上一步</Button>
                            <Button type="primary" onClick={() => changeStep(4)}>
                                下一步，生成回复
                            </Button>
                        </Space>
                    </Space>
                );
            }

            if (currentStep === 4) {
                return (
                    <Space direction="vertical" size={12} style={{ width: '100%' }}>
                        <Title level={5} style={{ margin: 0 }}>
                            第五步：生成回复
                        </Title>
                        {renderStepHint(
                            '优先使用系统推荐模板；如不合适可在模板中心切换，但不要改变 v3 模板原文含义。'
                        )}
                        {renderTemplatePicker()}
                        {renderActionContext()}
                        {renderPunishmentActionPanel()}
                        {renderMigrationFields()}
                        {renderReplyComposer()}
                        <Space wrap>
                            <Button onClick={() => changeStep(3)}>上一步</Button>
                            <Button
                                type="primary"
                                disabled={disabledByVariables}
                                onClick={() => changeStep(5)}
                            >
                                下一步，记录动作
                            </Button>
                        </Space>
                    </Space>
                );
            }

            return (
                <Space direction="vertical" size={10} style={{ width: '100%' }}>
                    <Title level={5} style={{ margin: 0 }}>
                        第六步：记录内部处理结果
                    </Title>
                    {renderStepHint(
                        '发送前确认玩家可见内容、内部记录和下一步动作；确认无误后再发送或插入到回复框。'
                    )}
                    <div className="ticket-template-guide__review-grid">
                        {renderGuideNotice(
                            'success',
                            '玩家会看到',
                            <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                                {editablePreview}
                            </Paragraph>
                        )}
                        {renderGuideNotice(
                            'info',
                            '仅管理员可见',
                            <Text>
                                {selectedTemplate?.internalAction || '按核查清单记录本次处理依据。'}
                            </Text>
                        )}
                        {renderGuideNotice(
                            'info',
                            '系统建议下一步',
                            <Text>
                                {selectedTemplate?.recommendedNextAction ||
                                    selectedConclusion?.nextAction}
                            </Text>
                        )}
                    </div>
                    {checklistRisk &&
                        renderGuideNotice('warning', '核查项待确认', <Text>{checklistRisk}</Text>)}
                    <Space wrap>
                        <Button onClick={() => changeStep(4)}>上一步</Button>
                        <Tooltip title="复制回复预览">
                            <Button
                                icon={<CopyOutlined />}
                                onClick={() => navigator.clipboard?.writeText(editablePreview)}
                            >
                                复制
                            </Button>
                        </Tooltip>
                        <Button disabled={disabledByVariables} onClick={insertPreview}>
                            插入回复
                        </Button>
                        <Button onClick={saveDraft}>保存草稿</Button>
                        <Button
                            type="primary"
                            icon={<SendOutlined />}
                            disabled={disabledByVariables}
                            onClick={handleDirectSend}
                        >
                            {isPlayerReply ? '发送玩家回复' : '记录内部备注'}
                        </Button>
                    </Space>
                </Space>
            );
        };

        return (
            <section
                aria-label="工单处理向导"
                onClickCapture={markTemplateButtonUsage}
                className="ticket-template-guide"
            >
                <Space direction="vertical" size={12} className="ticket-template-guide__stack">
                    <div className="ticket-template-guide__header">
                        <div className="ticket-template-guide__heading">
                            <FileTextOutlined
                                className="ticket-template-guide__heading-icon"
                                aria-hidden="true"
                            />
                            <div className="ticket-template-guide__title">
                                <Text strong>工单处理向导</Text>
                                <span className="ticket-template-guide__subtitle">
                                    核查、回复与处理记录
                                </span>
                            </div>
                        </div>
                        <Tooltip title="关闭后隐藏每一步的操作提示，不影响处理功能。">
                            <span className="ticket-template-guide__toggle">
                                <Text type="secondary">步骤提示</Text>
                                <Switch
                                    size="small"
                                    checked={noviceMode}
                                    onChange={setNoviceMode}
                                />
                            </span>
                        </Tooltip>
                    </div>

                    <div>
                        {!guideStarted ? (
                            renderDecisionPage()
                        ) : (
                            <>
                                {useRecommendedFlow && (
                                    <div className="ticket-template-guide__progress">
                                        <Steps
                                            size="small"
                                            current={currentStep}
                                            responsive={false}
                                            items={steps.map((title, index) => ({
                                                title,
                                                onClick: () => changeStep(index),
                                            }))}
                                        />
                                    </div>
                                )}
                                <div className="ticket-template-guide__section ticket-template-guide__step-body">
                                    {renderStepBody()}
                                </div>
                                <Button
                                    type="link"
                                    onClick={() => setGuideStarted(false)}
                                    style={{ paddingLeft: 0 }}
                                >
                                    返回推荐流程判断
                                </Button>
                            </>
                        )}
                    </div>
                </Space>
                <PunishCopyMailModal
                    open={copyMailOpen}
                    onClose={() => setCopyMailOpen(false)}
                    tid={ticket?.tid ? String(ticket.tid) : undefined}
                    reportedEcid={appealEcid || ticket?.initiator || ticket?.target || ''}
                    ticketTitle={ticket?.title}
                    ticketDetails={ticket?.details}
                    currentBanData={currentAppealBanData}
                />
            </section>
        );
    }
);

TicketTemplatePanel.displayName = 'TicketTemplatePanel';
