export const POLL_STATUSES = ['VOTING', 'ENDED'] as const;
export type PollStatus = (typeof POLL_STATUSES)[number];

export const POLL_VOTE_MODES = ['SINGLE', 'MULTIPLE'] as const;
export type PollVoteMode = (typeof POLL_VOTE_MODES)[number];

export const POLL_RESULT_VISIBILITIES = ['ALWAYS', 'AFTER_VOTE', 'AFTER_END'] as const;
export type PollResultVisibility = (typeof POLL_RESULT_VISIBILITIES)[number];

export const POLL_WEIGHT_EVENT_TYPES = [
    'LEVEL',
    'VIP_LEVEL',
    'REGISTERED_AT',
    'REPUTATION',
    'PUNISHMENT',
    'GAMELOG',
    'MERCHANDISE',
    'TASK',
] as const;
export type PollWeightEventType = (typeof POLL_WEIGHT_EVENT_TYPES)[number];

export const POLL_WEIGHT_OPERATORS = ['GTE', 'LTE', 'HAS', 'NOT_HAS'] as const;
export type PollWeightOperator = (typeof POLL_WEIGHT_OPERATORS)[number];

export type PollWeightRuleInput = {
    id?: number;
    eventName: string;
    eventType: PollWeightEventType;
    /** GAMELOG uses a game name; MERCHANDISE/TASK use category.itemId. */
    eventKey?: string | null;
    operator: PollWeightOperator;
    comparisonValue?: string | null;
    multiplierExpression: string;
};

export type PollWeightRule = PollWeightRuleInput & {
    id: number;
    sortOrder: number;
};

export type PollOptionInput = {
    id?: number;
    title: string;
    description?: string | null;
};

export type PollOption = {
    id: number;
    title: string;
    description: string | null;
    sortOrder: number;
    /** Weighted result. Individual voter multipliers are never returned to players. */
    voteCount?: number;
    participantPercentage?: number;
};

export type PollAdminOption = PollOption & {
    rawVoteCount?: number;
};

export type PollSummary = {
    id: number;
    feedbackTid: number;
    /** Derived from ticket.title. */
    title: string;
    /** Derived from the first public ticket_detail. */
    content: string;
    status: PollStatus;
    startsAt: string;
    endsAt: string | null;
    participantCount: number;
    createdAt: string;
};

export type PollDetail = PollSummary & {
    attachments: string[];
    voteMode: PollVoteMode;
    maxSelections: number | null;
    resultVisibility: PollResultVisibility;
    options: PollOption[];
    myOptionIds: number[];
    hasVoted: boolean;
    canViewResults: boolean;
    /** Calculated by the backend for the authenticated player's selected ECID. */
    myWeightMultiplier?: number;
};

export type PollAdminDetail = Omit<PollDetail, 'options'> & {
    options: PollAdminOption[];
    weightRules: PollWeightRule[];
    auditLogs: Array<{
        id: number;
        action: string;
        operatorOpenid: string;
        detail: Record<string, unknown> | null;
        createdAt: string;
    }>;
};

/** Aggregated voting data shown only to poll administrators. */
export type PollAdminAnalytics = {
    participantCount: number;
    selectionCount: number;
    weightedVoteCount: number;
    timeline: Array<{
        date: string;
        participantCount: number;
        weightedVoteCount: number;
    }>;
};

export type PollConfigurationInput = {
    options: PollOptionInput[];
    voteMode: PollVoteMode;
    maxSelections?: number | null;
    resultVisibility: PollResultVisibility;
    endsAt?: string | null;
    weightRules?: PollWeightRuleInput[];
};

export type PollMigratedCommentInput = {
    sourceDetailId: number;
    content: string;
    anonymous?: boolean;
    /** Omitted keeps the source comment attachments; an empty array removes them. */
    attachments?: string[];
};

export type CreatePollFeedbackInput = {
    sourceFeedbackTid: number;
    title: string;
    content: string;
    /** Omitted keeps the source first-floor attachments; an empty array removes them. */
    attachments?: string[];
    feedbackType: 'SUGGESTION' | 'BUG';
    comments?: PollMigratedCommentInput[];
    anonymizeAllComments?: boolean;
    poll: PollConfigurationInput;
};

export type PollWeightEventDefinition = {
    eventName: string;
    eventType: PollWeightEventType;
    eventKey?: string | null;
    label: string;
};
