import { Ticket, TicketType } from './ticket.types';

export type TicketQualityDecision = 'PASS' | 'FAIL' | 'NEEDS_REVIEW' | 'SKIP';

export type TicketQualitySeverity = 'P1' | 'P2' | 'P3';

export type TicketQualityFollowUpAction =
    | 'RECORD_ONLY'
    | 'ADD_TO_EXCEPTION_POOL';

export type TicketQualityExceptionStatus =
    | 'OPEN'
    | 'CONFIRMED'
    | 'REJECTED'
    | 'NEED_INFO'
    | 'FIXED'
    | 'CLOSED';

export type TicketQualityExceptionAction =
    | 'CONFIRM'
    | 'REJECT';

export type TicketQualityTemplateUsageSnapshot = {
    usedTemplate: boolean;
    templateId: string | null;
    processingRouteId: string | null;
    raw?: Record<string, unknown> | null;
};

export type TicketQualitySnapshot = {
    ticket: Pick<
        Ticket,
        | 'tid'
        | 'title'
        | 'type'
        | 'priority'
        | 'status'
        | 'creator_openid'
        | 'initiator'
        | 'target'
        | 'create_time'
        | 'complete_time'
        | 'advisor_uid'
        | 'is_key'
    >;
    channel: TicketType | string;
    lastHandlerUid: string;
    playerOriginalContents: Array<{
        id: number;
        content: string;
        create_time: string;
        attachments: string[];
    }>;
    adminReplies: Array<{
        id: number;
        operator: string;
        displayTitle: string;
        content: string;
        create_time: string;
        attachments: string[];
    }>;
    internalNotes: Array<{
        id: number;
        operator: string;
        displayTitle: string;
        content: string;
        create_time: string;
    }>;
    systemActions: Array<{
        id: number;
        action: string;
        operator: string;
        content: string;
        create_time: string;
    }>;
    templateUsage: TicketQualityTemplateUsageSnapshot;
    processingPath: string[];
    riskTags: string[];
};

export type TicketQualityDrawResponse = {
    ticket: TicketQualitySnapshot | null;
    reason?: string;
};

export type TicketQualityReviewRequest = {
    ticketId: number;
    decision: TicketQualityDecision;
    failureReasons?: string[];
    severity?: TicketQualitySeverity;
    description?: string;
    followUpAction?: TicketQualityFollowUpAction;
    reviewerNote?: string;
};

export type TicketQualityRecordDto = {
    id: number;
    ticketId: number;
    reviewerUid: string;
    lastHandlerUid: string;
    decision: TicketQualityDecision;
    failureReasons: string[];
    severity: TicketQualitySeverity | null;
    description: string | null;
    followUpAction: TicketQualityFollowUpAction | null;
    snapshot: TicketQualitySnapshot;
    createdAt: string;
};

export type TicketQualityExceptionDto = {
    id: number;
    recordId: number;
    ticketId: number;
    status: TicketQualityExceptionStatus;
    severity: TicketQualitySeverity | null;
    failureReasons: string[];
    description: string | null;
    reviewerUid: string;
    lastHandlerUid: string;
    createdAt: string;
    updatedAt: string;
    closedAt: string | null;
    record: TicketQualityRecordDto;
};

export type TicketQualityStatsResponse = {
    byLastHandler: Array<{ key: string; total: number; pass: number; fail: number; needsReview: number }>;
    byChannel: Array<{ key: string; total: number; fail: number }>;
    byFailureReason: Array<{ key: string; total: number }>;
    byTemplate: Array<{ key: string; total: number; fail: number }>;
    total: number;
};

export type TicketQualityMyReviewsResponse = {
    records: TicketQualityRecordDto[];
};

export type TicketTemplateLibraryDto = {
    id: string;
    channel: string;
    groupName: string | null;
    scenario: string | null;
    name: string;
    difficulty: string | null;
    outcome: string | null;
    publicReply: boolean;
    variables: string[];
    body: string;
    internalAction: string | null;
    recommendedNextAction: string | null;
    whenToUse: string | null;
    raw: Record<string, unknown>;
    sourceTitle: string | null;
    sourceCreatedAt: string | null;
    sourceMonth: string | null;
    updatedAt: string;
};

export type TicketTemplateLibraryListResponse = {
    templates: TicketTemplateLibraryDto[];
    total: number;
    page: number;
    pageSize: number;
};

export type UpsertTicketTemplateLibraryRequest = {
    id: string;
    channel: string;
    groupName?: string | null;
    scenario?: string | null;
    name: string;
    difficulty?: string | null;
    outcome?: string | null;
    publicReply?: boolean;
    variables?: string[];
    body: string;
    internalAction?: string | null;
    recommendedNextAction?: string | null;
    whenToUse?: string | null;
    raw?: Record<string, unknown>;
};
