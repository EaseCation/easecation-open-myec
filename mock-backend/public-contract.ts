import publicTemplateLibrary from '../frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/ticket_template_library_v3_full.public.json';

type HeadersLike = {
    get(name: string): string | null;
};

type PublicTemplateSource = {
    id: string;
    channel: string;
    group?: string;
    scenario?: string;
    name: string;
    difficulty?: string;
    outcome?: string;
    public_reply?: boolean;
    variables?: string[];
    body: string;
    internal_action?: string;
    recommended_next_action?: string;
    when_to_use?: string;
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const formatMockStaffNickname = (alias?: string | null): string => {
    const normalized = String(alias || '')
        .trim()
        .replace(/\s+#\d+(?:\s+#\d+)*$/, '')
        .trim();
    return normalized || 'Mock客服';
};

export const formatMockStaffDisplayName = (
    uid: string | number,
    alias?: string | null,
    includeUid = true
): string => {
    const nickname = formatMockStaffNickname(alias);
    return includeUid && String(uid).trim() ? `${nickname} #${uid}` : nickname;
};

export const isMockAdminRequest = (
    headers: HeadersLike | Record<string, string | string[] | undefined>,
    adminFrontendUrl: string
): boolean => {
    const getHeader = (name: string): string => {
        const value =
            typeof (headers as HeadersLike).get === 'function'
                ? (headers as HeadersLike).get(name)
                : (headers as Record<string, string | string[] | undefined>)[name.toLowerCase()];
        return Array.isArray(value) ? value[0] || '' : String(value || '');
    };
    if (getHeader('x-mock-viewer').toLowerCase() === 'admin') return true;
    const adminOrigin = adminFrontendUrl.replace(/\/$/, '');
    return [getHeader('origin'), getHeader('referer')].some(value => value.startsWith(adminOrigin));
};

const hideStaffNumberInPlayerContent = (content: unknown): string =>
    String(content || '').replace(/\s+#\d+(?=\s+刚刚对)/g, '');

export const toMockTicketForAdmin = <T>(source: T): T => {
    const ticket: any = clone(source);
    const advisorUid = String(ticket.advisor_uid || '');
    ticket.details = (ticket.details || []).map(detail => {
        if (!detail.isOfficial && !String(detail.operator || '').startsWith('AUTH_UID_')) {
            return detail;
        }
        const uid = String(detail.operator || '').startsWith('AUTH_UID_')
            ? String(detail.operator).slice(9)
            : advisorUid;
        return {
            ...detail,
            operator: uid ? `AUTH_UID_${uid}` : detail.operator,
            displayTitle: formatMockStaffDisplayName(uid, detail.displayTitle, true),
        };
    });
    return ticket;
};

export const toMockTicketForPlayer = <T>(source: T): T => {
    const ticket: any = clone(source);
    delete ticket.advisor_uid;
    delete ticket.staff_alias;
    delete ticket.is_key;
    delete ticket.related_report_warnings;
    ticket.ip = '';
    ticket.details = (ticket.details || [])
        .filter(detail => detail.action === 'R')
        .map(detail => {
            const content = hideStaffNumberInPlayerContent(detail.content);
            return {
                ...detail,
                operator: '',
                displayTitle:
                    detail.isOfficial || String(detail.operator || '').startsWith('AUTH_UID_')
                        ? formatMockStaffNickname(detail.displayTitle)
                        : detail.displayTitle,
                content,
                contentHtml: hideStaffNumberInPlayerContent(detail.contentHtml || content),
                contentHtmlUser: hideStaffNumberInPlayerContent(detail.contentHtmlUser || content),
                ip: '',
                userReadStatus: undefined,
            };
        });
    return ticket;
};

export const toMockPlayerTicketListItem = (source: any) => ({
    tid: source.tid,
    status: source.status,
    type: source.type,
    title: source.title,
    priority: source.priority,
    ...(source.type === 'GU' && source.create_time ? { create_time: source.create_time } : {}),
    ...(source.judgementCaseId ? { judgementCaseId: source.judgementCaseId } : {}),
});

export const createPublicTicketTemplates = () =>
    ((publicTemplateLibrary.templates || []) as PublicTemplateSource[]).map(template => ({
        id: template.id,
        channel: template.channel,
        groupName: template.group || template.channel,
        scenario: template.scenario || null,
        name: template.name,
        difficulty: template.difficulty || null,
        outcome: template.outcome || null,
        publicReply: template.public_reply !== false,
        variables: template.variables || [],
        body: template.body,
        internalAction: template.internal_action || null,
        recommendedNextAction: template.recommended_next_action || null,
        whenToUse: template.when_to_use || null,
        raw: clone(template),
        sourceTitle: null,
        sourceCreatedAt: null,
        sourceMonth: null,
        updatedAt: '2026-08-10T00:00:00.000Z',
    }));
