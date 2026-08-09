import rawLibrary from './ticketTemplateLibrary';
import { Ticket } from '@ecuc/shared/types/ticket.types';
import type { TicketTemplateLibraryDto } from '@ecuc/shared/types/ticket-quality.types';
import { getClosingByType, TemplateClosingType } from './templateClosings';
import { getRouteById, getRouteForTicketType, ProcessingConclusion, ProcessingRoute } from './processingRoutes';
import { GENERAL_INTENT, TicketIntentRule, TICKET_INTENT_RULES } from './ticketIntentRules';
import { ChecklistItem } from './preSendChecklists';
import { createTicketAutomationHints, TicketAutomationHints } from './ticketAutomationAdapter';
import { TicketActionContext } from './ticketActionContext';

type RawTemplate = Record<string, unknown>;

export type TicketTemplate = {
    id: string;
    channel: string;
    group: string;
    scenario: string;
    name: string;
    difficulty: string;
    outcome: string;
    variables: string[];
    body: string;
    internalAction: string;
    recommendedNextAction: string;
    whenToUse: string;
    publicReply: boolean;
    raw: RawTemplate;
};

export type TicketIntentAnalysis = {
    intent: TicketIntentRule;
    matchedKeywords: string[];
    hitReason: string;
    route: ProcessingRoute;
};

export type TemplateUsagePayload = {
    ticket_id?: number;
    template_id?: string;
    channel?: string;
    scenario?: string;
    difficulty?: string;
    outcome?: string;
    variables?: Record<string, string>;
    final_body: string;
    whether_modified: boolean;
    manual_short_reply: boolean;
    processing_route_id?: string;
    intent_type?: string;
    hit_keywords?: string[];
    hit_reason?: string;
    selected_conclusion?: string;
    checklist_items?: string[];
    checklist_completed?: string[];
    novice_mode?: boolean;
    reply_audience?: 'player' | 'internal';
    closing_type?: TemplateClosingType;
    composed_parts?: string[];
    automation_hints?: TicketAutomationHints;
    migration_fields?: Record<string, string>;
    action_context?: TicketActionContext;
};

export type ShortReplyResult = {
    isShort: boolean;
    reason?: 'length' | 'phrase';
    message?: string;
};

export const FIRST_RESPONSE_TEMPLATE = {
    id: 'GUIDE-FIRST-REPLY',
    body:
        '玩家你好，我们已收到你的工单。\n' +
        '我正在查看你提交的内容和相关记录，请稍等，我们会根据实际情况进行核查处理。\n' +
        '若本工单还需要你补充信息，我们会在本工单内继续说明。感谢你的理解与配合。',
    internalAction: '发送该模板后，工单状态应保持处理中，不要直接结案。',
};

const library = rawLibrary as { templates?: RawTemplate[] };

const LEGACY_EVIDENCE_INSUFFICIENT_BODY =
    '经核查，目前证据不足以认定被举报玩家违规，原因：{{reason}}。本次举报暂不作处罚处理。';
const EVIDENCE_INSUFFICIENT_BODY =
    '经核查，目前提交的材料不足以认定被举报玩家存在违规行为，本次举报暂不作处罚处理。如后续补充新的有效证据，可在本工单内继续说明。';

const toStringValue = (value: unknown, fallback = ''): string =>
    typeof value === 'string' ? value : value == null ? fallback : String(value);

const normalizeVariableName = (value: string): string =>
    value
        .trim()
        .replace(/^\{\{\s*/, '')
        .replace(/\s*\}\}$/, '')
        .trim();

export const extractTemplateVariables = (body: string): string[] => {
    const matches = [...body.matchAll(/\{\{\s*([^{}\s]+)\s*\}\}/g)];
    return [...new Set(matches.map(match => normalizeVariableName(match[1] ?? '')))].filter(Boolean);
};

export const normalizeTemplate = (raw: RawTemplate): TicketTemplate => {
    const id = toStringValue(raw.id);
    let body = toStringValue(raw.body);
    const isLegacyEvidenceInsufficientTemplate = id === 'RP-005' && body === LEGACY_EVIDENCE_INSUFFICIENT_BODY;
    if (isLegacyEvidenceInsufficientTemplate) {
        body = EVIDENCE_INSUFFICIENT_BODY;
    }
    if (id === 'AG-003') {
        body = body.replace(/[:：]\s*\{\{\s*restore_scope\s*\}\}/g, '').replace(/\{\{\s*restore_scope\s*\}\}/g, '');
    }
    const variablesFromJson = Array.isArray(raw.variables)
        ? raw.variables.map(item => normalizeVariableName(toStringValue(item))).filter(Boolean)
        : [];
    const variables = [...new Set([...variablesFromJson, ...extractTemplateVariables(body)])].filter(
        name =>
            !(id === 'AG-003' && name === 'restore_scope') &&
            !(isLegacyEvidenceInsufficientTemplate && name === 'reason')
    );

    return {
        id,
        channel: toStringValue(raw.channel, '通用'),
        group: toStringValue(raw.group, toStringValue(raw.channel, '通用')),
        scenario: toStringValue(raw.scenario),
        name: toStringValue(raw.name, id),
        difficulty: toStringValue(raw.difficulty),
        outcome: toStringValue(raw.outcome),
        variables,
        body,
        internalAction: toStringValue(raw.internal_action),
        recommendedNextAction: toStringValue(raw.recommended_next_action),
        whenToUse: toStringValue(raw.when_to_use),
        publicReply: raw.public_reply !== false,
        raw,
    };
};

/** Convert the editable server-side library representation into the guide model. */
export const normalizeLibraryTemplate = (template: TicketTemplateLibraryDto): TicketTemplate =>
    normalizeTemplate({
        ...(template.raw ?? {}),
        id: template.id,
        channel: template.channel,
        group: template.groupName ?? template.channel,
        scenario: template.scenario ?? '',
        name: template.name,
        difficulty: template.difficulty ?? '',
        outcome: template.outcome ?? '',
        public_reply: template.publicReply,
        variables: template.variables ?? [],
        body: template.body,
        internal_action: template.internalAction ?? '',
        recommended_next_action: template.recommendedNextAction ?? '',
        when_to_use: template.whenToUse ?? '',
    });

export const loadTicketTemplates = (): TicketTemplate[] =>
    (library.templates ?? []).map(normalizeTemplate).filter(template => template.id && template.body);

export const TICKET_TEMPLATES = loadTicketTemplates();

export const renderTemplateBody = (body: string, variables: Record<string, string | undefined>): string =>
    body.replace(/\{\{\s*([^{}\s]+)\s*\}\}/g, (_, key: string) => variables[key]?.trim() || `{{${key}}}`);

export const validateTemplateVariables = (template: TicketTemplate, variables: Record<string, string | undefined>): string[] =>
    template.variables.filter(name => !(variables[name] ?? '').trim());

export const inferTemplateChannelCode = (template: TicketTemplate): string => {
    const idPrefix = template.id.split('-')[0];
    if (idPrefix && /^[A-Z]{2,4}$/.test(idPrefix)) return idPrefix;
    if (template.channel.includes('通用')) return '通用';
    return template.channel;
};

const getTicketText = (ticket?: Ticket): string =>
    [
        ticket?.title,
        ticket?.initiator,
        ticket?.target,
        ticket?.details?.map(detail => `${detail.displayTitle}\n${detail.content}\n${detail.attachments?.join('\n')}`).join('\n'),
    ]
        .filter(Boolean)
        .join('\n');

export const analyzeTicketContent = (ticket?: Ticket): TicketIntentAnalysis => {
    const haystack = getTicketText(ticket).toLowerCase();
    const scored = TICKET_INTENT_RULES.map(rule => {
        const matchedKeywords = rule.keywords.filter(keyword => haystack.includes(keyword.toLowerCase()));
        return { rule, matchedKeywords, score: matchedKeywords.length };
    })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score);

    const bestRule = scored[0]?.rule ?? {
        ...GENERAL_INTENT,
        routeId: getRouteForTicketType(ticket?.type).id,
    };
    const matchedKeywords = scored[0]?.matchedKeywords ?? [];
    const route = getRouteById(bestRule.routeId);

    return {
        intent: bestRule,
        matchedKeywords,
        route,
        hitReason:
            matchedKeywords.length > 0
                ? `命中关键词：${matchedKeywords.join('、')}`
                : `未命中明确关键词，按当前工单通道 ${ticket?.type || '通用'} 推荐默认流程。`,
    };
};

export const createVariableDefaults = (ticket?: Ticket, actionContext?: TicketActionContext): Record<string, string> => {
    const defaults: Record<string, string> = {};
    if (!ticket) return defaults;
    const automation = createTicketAutomationHints(ticket);

    defaults.tid = String(ticket.tid ?? '');
    defaults.case_id = ticket.judgementCaseId ? String(ticket.judgementCaseId) : '';
    defaults.player_id = ticket.initiator || ticket.target || '';
    defaults.ecid = ticket.initiator || ticket.target || '';
    defaults.account = ticket.initiator || ticket.target || '';
    defaults.reporter_ecid = ticket.initiator || '';
    defaults.defendant_ecid = ticket.target || '';
    defaults.target_ecid = ticket.target || '';
    defaults.title = ticket.title || '';
    Object.assign(defaults, automation.variableDefaults);
    if (actionContext) {
        defaults.reason = actionContext.reason || defaults.reason;
        defaults.result_summary = actionContext.resultSummary || defaults.result_summary || '';
        defaults.rule_ref = actionContext.ruleRef || actionContext.reason || defaults.rule_ref || '';
        defaults.violation_type = actionContext.violationType || defaults.violation_type || '';
        defaults.punishment_type = actionContext.punishmentType || defaults.punishment_type || '';
        defaults.punish_type = actionContext.punishmentType || defaults.punish_type || '';
        defaults.duration = actionContext.durationHours || defaults.duration || '';
        defaults.duration_hours = actionContext.durationHours || defaults.duration_hours || '';
        defaults.reported_player = actionContext.target || ticket.target || defaults.reported_player || '';
        defaults.account = actionContext.target || ticket.initiator || ticket.target || defaults.account || '';
        defaults.restore_scope = actionContext.restoreScope || defaults.restore_scope || '';
        defaults.checked_scope = actionContext.kind === 'ag_account_restored' ? '处罚记录、账号状态与快捷处理结果' : defaults.checked_scope;
    }

    const replayMatch = getTicketText(ticket).match(/(?:Replay\s*ID|回放\s*ID|replay_id)[:：\s#]*([A-Za-z0-9_-]+)/i);
    if (replayMatch?.[1] && !defaults.replay_id) {
        defaults.replay_id = replayMatch[1];
    }

    return defaults;
};

export const getTemplatesForRoute = (
    route: ProcessingRoute,
    conclusion?: ProcessingConclusion,
    intent?: TicketIntentRule,
    templates: TicketTemplate[] = TICKET_TEMPLATES
): TicketTemplate[] => {
    const prefixes = conclusion?.templatePrefixes ?? intent?.templatePrefixes ?? route.templatePrefixes;
    const outcome = conclusion?.outcome;
    const preferredTemplateIds =
        route.id === 'ag_account_appeal'
            ? ({
                  mistake: ['AG-003', 'AG-008', 'AG-015'],
                  valid: ['AG-004', 'AG-013', 'AG-016'],
                  need_info: ['AG-002', 'AG-009'],
                  judgement: ['FLOW-009'],
              }[conclusion?.id ?? ''] ?? [])
            : [];
    return templates
        .map(template => {
            const prefix = template.id.split('-')[0] ?? '';
            const prefixScore = prefixes.includes(prefix) ? prefixes.length - prefixes.indexOf(prefix) + 1 : 0;
            const outcomeScore = outcome && template.outcome === outcome ? 4 : 0;
            const preferredIndex = preferredTemplateIds.indexOf(template.id);
            const preferredScore = preferredIndex >= 0 ? 100 - preferredIndex : 0;
            const intentScore = intent?.keywords.some(keyword =>
                `${template.name}\n${template.scenario}\n${template.whenToUse}`.includes(keyword)
            )
                ? 2
                : 0;
            return { template, score: preferredScore + prefixScore + outcomeScore + intentScore };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || a.template.id.localeCompare(b.template.id))
        .map(item => item.template);
};

export const getRecommendedTemplates = (ticket?: Ticket): TicketTemplate[] => {
    const analysis = analyzeTicketContent(ticket);
    return getTemplatesForRoute(analysis.route, undefined, analysis.intent).slice(0, 12);
};

const alreadyHasGreeting = (text: string): boolean => /玩家.{0,3}你好|您好|你好/.test(text.slice(0, 24));

const alreadyHasClosing = (text: string): boolean => /感谢|祝你游戏愉快|后续请以|后续进展/.test(text.slice(Math.max(0, text.length - 80)));

export const composeTemplateReply = (
    body: string,
    closingType: TemplateClosingType,
    options?: { includeGreeting?: boolean; includeClosing?: boolean }
): { text: string; parts: string[] } => {
    const trimmed = body.trim();
    const parts: string[] = ['body'];
    const segments: string[] = [];
    const includeGreeting = options?.includeGreeting !== false && !alreadyHasGreeting(trimmed);
    const includeClosing = options?.includeClosing !== false && !alreadyHasClosing(trimmed);

    if (includeGreeting) {
        segments.push('玩家你好，我们已收到你的工单。');
        parts.push('greeting');
    }

    segments.push(trimmed);

    if (includeClosing) {
        segments.push(getClosingByType(closingType).body);
        parts.push('closing');
    }

    return { text: segments.filter(Boolean).join('\n'), parts };
};

const shortPhrases = ['支持', '已处理', '不行', '看看', '等待', '补充证据'];

export const detectShortReply = (text: string): ShortReplyResult => {
    const compact = text.replace(/\s/g, '');
    if (!compact) return { isShort: false };
    if (compact.length < 15) {
        return {
            isShort: true,
            reason: 'length',
            message: '当前回复过短，建议使用标准模板，或作为内部备注处理。',
        };
    }
    if (compact.length <= 20 && shortPhrases.some(phrase => compact === phrase || compact.includes(phrase))) {
        return {
            isShort: true,
            reason: 'phrase',
            message: '当前回复过短，建议使用标准模板，或作为内部备注处理。',
        };
    }
    return { isShort: false };
};

export const getChecklistRisk = (items: ChecklistItem[], checkedIds: string[]): string | null => {
    const requiredMissing = items.filter(item => item.required && !checkedIds.includes(item.id));
    if (requiredMissing.length > 0) {
        return `仍有必查项未确认：${requiredMissing.map(item => item.label).join('、')}`;
    }
    const optionalMissing = items.filter(item => !item.required && !checkedIds.includes(item.id));
    if (optionalMissing.length > 0) {
        return `仍有未勾选检查项，发送前请确认风险：${optionalMissing.map(item => item.label).join('、')}`;
    }
    return null;
};

export const hasStaffReply = (ticket?: Ticket): boolean =>
    Boolean(ticket?.details?.some(detail => detail.operator?.startsWith('AUTH_UID_')));

export const isPlayerReplyTemplate = (template?: TicketTemplate): boolean => template?.publicReply !== false;
