export interface TicketRatingDto {
    id: number;
    tid: number;
    advisorUid: string;
    score: number;
    comment: string | null;
    ratedAt: string;
}

export interface TicketRatingViewDto {
    rating: TicketRatingDto | null;
    canRate: boolean;
}

export interface TicketRatingSummaryDto {
    startDate: string;
    endDate: string;
    totalRatings: number;
    averageScore: number | null;
    scoreDistribution: Array<{
        score: number;
        count: number;
    }>;
    advisors: Array<{
        advisorUid: string;
        ratingCount: number;
        averageScore: number;
    }>;
    ratings: TicketRatingDto[];
}

export interface SubmitTicketRatingRequest {
    score: number;
    comment?: string;
}

export interface TicketWorkloadItemDto {
    code: string;
    label: string;
    description: string | null;
    groupKey: string;
    groupLabel: string;
    sortOrder: number;
    applicableTicketTypes: string[] | null;
    captureMode: 'AUTO' | 'MANUAL';
}

export interface TicketWorkloadRecordDto {
    id: number;
    tid: number;
    advisorUid: string;
    note: string | null;
    items: TicketWorkloadItemDto[];
    recordedAt: string;
    updatedAt: string;
    locked: boolean;
}

export interface TicketWorkloadViewDto {
    record: TicketWorkloadRecordDto | null;
    automaticItemCodes: string[];
    locked: boolean;
}

export interface SaveTicketWorkloadRequest {
    itemCodes: string[];
    note?: string;
}

export interface ExternalAdvisorWorkloadSummary {
    advisor_uid: string;
    ticket_count: number;
    workload_record_count: number;
    workload_types: Array<{
        type: string;
        label: string;
        count: number;
        source: 'AUTO' | 'MANUAL';
    }>;
}

export interface TicketWorkloadSettlementDto {
    id: number;
    start: string;
    end: string;
    excludeTypes: string[];
    lockedByApiKeyId: string;
    lockedAt: string;
    data: ExternalAdvisorWorkloadSummary[];
}

export interface CreateTicketWorkloadSettlementRequest {
    start: string;
    end: string;
    excludeTypes?: string[];
}
