export type TicketIntentType =
    | 'violation_report'
    | 'account_appeal'
    | 'bug_feedback'
    | 'suggestion_feedback'
    | 'reissue'
    | 'public_judgement'
    | 'general';

export type TicketIntentRule = {
    intent: TicketIntentType;
    label: string;
    routeId: string;
    keywords: string[];
    templatePrefixes: string[];
};

export const TICKET_INTENT_RULES: TicketIntentRule[] = [];

export const GENERAL_INTENT: TicketIntentRule = {
    intent: 'general',
    label: '公开演示工单',
    routeId: 'public_demo',
    keywords: [],
    templatePrefixes: ['DEMO'],
};
