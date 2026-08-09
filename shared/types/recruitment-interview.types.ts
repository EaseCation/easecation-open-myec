import type { TicketStatus } from './ticket.types';

export const RECRUITMENT_INTERVIEW_MODEL = 'deepseek-v4-flash-0731' as const;
export const RECRUITMENT_INTERVIEW_MAX_QUESTIONS = 10 as const;

export type RecruitmentInterviewPosition =
    'project_management' | 'testing_specialist' | 'in_server_admin';

export type RecruitmentInterviewStatus =
    | 'not_started'
    | 'generating'
    | 'waiting_candidate'
    | 'paused'
    | 'concluded'
    | 'failed'
    | 'cancelled';

export type RecruitmentInterviewJobStatus =
    'pending' | 'leased' | 'processing' | 'completed' | 'retryable' | 'dead';

export type RecruitmentReviewOpinion = 'accepted' | 'pending' | 'rejected';

export type RecruitmentAgeEligibility = 'met' | 'not_met' | 'unknown';

export type RecruitmentEducationLevel =
    | 'middle_or_below'
    | 'high_school'
    | 'college'
    | 'bachelor'
    | 'master'
    | 'doctor_or_above'
    | 'other'
    | 'unknown';

export const RECRUITMENT_INTERVIEW_BREAKDOWN_ITEMS = ['业务能力', '综合素质', '特殊加分'] as const;

export type RecruitmentInterviewBreakdownItem =
    (typeof RECRUITMENT_INTERVIEW_BREAKDOWN_ITEMS)[number];

export type RecruitmentInterviewBreakdown = {
    item: RecruitmentInterviewBreakdownItem;
    score: number;
    conclusion: string;
};

export type RecruitmentInterviewModelResult = {
    action: 'chat' | 'conclusion';
    msg: string;
    pass: boolean;
    score: number;
    conclusion: string;
    breakdown: RecruitmentInterviewBreakdown[];
};

export type RecruitmentInterviewWikiSource = {
    query?: string;
    title: string;
    url: string;
    revisionId: string;
    updatedAt?: string;
    excerpt: string;
};

export type RecruitmentInterviewMaterial = {
    position: RecruitmentInterviewPosition;
    ageEligibility: RecruitmentAgeEligibility;
    educationLevel: RecruitmentEducationLevel;
    mcOrganizationExperience: string;
    skills: string;
    personalStatement: string;
    writtenTest: {
        question: string;
        answer: string;
    };
    attachmentText: string[];
};

export type RecruitmentInterviewHistoryItem = {
    sequence: number;
    question: string;
    answer: string;
};

export type RecruitmentInterviewJobPayload = {
    payloadVersion: 1;
    model: typeof RECRUITMENT_INTERVIEW_MODEL;
    position: RecruitmentInterviewPosition;
    questionCount: number;
    forceConclusion: boolean;
    rules: {
        version: string;
        revisionId: string;
        sha256: string;
    };
    material: RecruitmentInterviewMaterial;
    history: RecruitmentInterviewHistoryItem[];
};

export type RecruitmentInterviewJobClaim = {
    jobId: number;
    sessionId: number;
    leaseExpiresAt: string;
    payload: RecruitmentInterviewJobPayload;
};

export type RecruitmentInterviewMaterialAssessment = {
    detectedPosition: RecruitmentInterviewPosition | null;
    textSufficient: boolean;
    usableCharacterCount: number;
    attachmentTextCount: number;
    attachmentWarnings: string[];
};

export type RecruitmentInterviewPublicView = {
    enabled: boolean;
    status: RecruitmentInterviewStatus;
    questionCount: number;
    maxQuestions: typeof RECRUITMENT_INTERVIEW_MAX_QUESTIONS;
    modelLabel: 'DeepSeek V4 Flash 0731';
    completionMessage?: string;
};

export type RecruitmentInterviewAdminView = RecruitmentInterviewPublicView & {
    sessionId?: number;
    attemptNo?: number;
    position?: RecruitmentInterviewPosition;
    material: RecruitmentInterviewMaterialAssessment;
    rulesVersion?: string;
    rulesRevisionId?: string;
    rulesSha256?: string;
    score?: number | null;
    pass?: boolean | null;
    conclusion?: string | null;
    breakdown?: RecruitmentInterviewBreakdown[] | null;
    wikiSources?: RecruitmentInterviewWikiSource[];
    errorCode?: string | null;
    errorMessage?: string | null;
};

export type RecruitmentInterviewStartRequest = {
    confirmInsufficientMaterials?: boolean;
};

export type RecruitmentInterviewCompleteRequest = {
    result: RecruitmentInterviewModelResult;
    wikiSources?: RecruitmentInterviewWikiSource[];
    model: typeof RECRUITMENT_INTERVIEW_MODEL;
    promptVersion: string;
    agentGitCommit: string;
    inputTokens?: number;
    outputTokens?: number;
    latencyMs?: number;
};

export type RecruitmentInterviewFailRequest = {
    errorCode: string;
    retryable: boolean;
};

export type RecruitmentSystemTicketItem = {
    tid: number;
    title: string;
    initiator: string;
    ticketStatus: TicketStatus;
    createTime: string;
    position: RecruitmentInterviewPosition | null;
    interviewStatus: RecruitmentInterviewStatus;
    interviewCompleted: boolean;
    aiScore: number | null;
    reviewOpinion: RecruitmentReviewOpinion | null;
    reviewNote: string;
    feishuJoined: boolean;
    applicationQq?: string;
    applicationBirthDate?: string;
    applicationPersonalStatement?: string;
};

export type RecruitmentSystemTicketFilters = {
    tid?: number;
    qqNumber?: string;
    ecid?: string;
    position?: RecruitmentInterviewPosition[];
    interviewStatus?: RecruitmentInterviewStatus[];
    ticketStatus?: TicketStatus[];
    reviewOpinion?: RecruitmentReviewOpinion[];
    createdAtStart?: string;
    createdAtEnd?: string;
    aiScoreMin?: number;
    aiScoreMax?: number;
    unreviewedOnly?: boolean;
    reviewedOnly?: boolean;
    feishuJoined?: boolean;
};

export type RecruitmentReviewUpdateRequest = {
    opinion: RecruitmentReviewOpinion | null;
    note: string;
    feishuJoined?: boolean;
};

export type RecruitmentSystemTicketList = {
    list: RecruitmentSystemTicketItem[];
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
};
