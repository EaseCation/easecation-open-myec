import { TicketType } from './ticket.types';

export enum JudgementCaseStatus {
    Evidence = 'EVIDENCE',
    Debate = 'DEBATE',
    PendingJudgement = 'PENDING_JUDGEMENT',
    Published = 'PUBLISHED',
    ForceClosed = 'FORCE_CLOSED',
}

export enum JudgementMessageType {
    Statement = 'STATEMENT',
    Evidence = 'EVIDENCE',
    Replay = 'REPLAY',
    Comment = 'COMMENT',
    AdminReply = 'ADMIN_REPLY',
}

export enum JudgementActorRole {
    Plaintiff = 'PLAINTIFF',
    Defendant = 'DEFENDANT',
    Witness = 'WITNESS',
    Jury = 'JURY',
    Public = 'PUBLIC',
    Admin = 'ADMIN',
}

export enum JudgementVoteVerdict {
    Violation = 'VIOLATION',
    NotViolation = 'NOT_VIOLATION',
    InsufficientEvidence = 'INSUFFICIENT_EVIDENCE',
}

export enum ReputationTier {
    Normal = 'NORMAL',
    Poor = 'POOR',
    Untrusted = 'UNTRUSTED',
    Closed = 'CLOSED',
}

export enum ReputationPenaltyItem {
    Loser = 'LOSER',
    MaliciousReport = 'MALICIOUS_REPORT',
    MaliciousAppeal = 'MALICIOUS_APPEAL',
    ForgedEvidence = 'FORGED_EVIDENCE',
    Absence = 'ABSENCE',
    PersonalAttack = 'PERSONAL_ATTACK',
}

export enum JudgementFinalPunishmentType {
    None = 'none',
    Ban = 'ban',
    Hack = 'hack',
    Mute = 'mute',
    FreezeScoreTop = 'freeze_score_top',
    RestrictNick = 'restrict_nick',
    Warning = 'warning',
    Overwatch = 'overwatch',
}

export const REPUTATION_PENALTY_SCORES: Record<ReputationPenaltyItem, number> = {
    [ReputationPenaltyItem.Loser]: 5,
    [ReputationPenaltyItem.MaliciousReport]: 15,
    [ReputationPenaltyItem.MaliciousAppeal]: 15,
    [ReputationPenaltyItem.ForgedEvidence]: 25,
    [ReputationPenaltyItem.Absence]: 10,
    [ReputationPenaltyItem.PersonalAttack]: 8,
};

export interface JudgementCasePublicDto {
    id: number;
    tid: number;
    sourceTid: number;
    publicTitle: string;
    reason: string;
    adminSummary: string;
    status: JudgementCaseStatus;
    currentStage: JudgementCaseStatus;
    evidenceDeadline: string;
    debateDeadline: string;
    publishUntil: string;
    plaintiffConsented: boolean;
    defendantConsented: boolean;
    plaintiffConsentDecidedAt?: string | null;
    defendantConsentDecidedAt?: string | null;
    /** 双方同意应诉后，系统压缩举证/辩论排期的触发时间。 */
    mutualConsentAcceleratedAt?: string | null;
    voteSummary: JudgementVoteSummaryDto;
    messageCount: number;
    finalVerdict?: string | null;
    resultStatus?: string | null;
    closeReason?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface JudgementViewerCapabilityDto {
    role: JudgementActorRole;
    witnessForRole?: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant | null;
    witnessId?: number | null;
    selectedEcid?: string | null;
    canReply: boolean;
    canVote: boolean;
    hasVoted: boolean;
    juryEligible: boolean;
    allowedMessageTypes: JudgementMessageType[];
    notice: string;
}

export type JudgementJuryQualificationKey =
    | 'bindingChange'
    | 'level'
    | 'activePunishment'
    | 'violationCount';

export type JudgementJuryQualificationStatus = 'pass' | 'fail' | 'pending';

export type JudgementJuryQualificationChecks = Record<
    JudgementJuryQualificationKey,
    JudgementJuryQualificationStatus
>;

export interface JudgementJuryEligibilityDto {
    juryEligible: boolean;
    actorEcid?: string | null;
    notice: string;
    checkedAt: string;
    qualificationChecks: JudgementJuryQualificationChecks;
}

export interface JudgementConsentUrgencyDto {
    targetRole: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    targetConsented: boolean;
    targetDecidedAt?: string | null;
    canUrge: boolean;
    urgeCount: number;
    nextAvailableAt?: string | null;
    blackholed: boolean;
    notice: string;
}

export interface AdminJudgementConsentUrgeResultDto {
    scannedCases: number;
    urgedTargets: number;
    mailSent: number;
    mailFailed: number;
    restrictedTargets: number;
    skippedTargets: number;
}

export interface JudgementCaseAdminDto extends JudgementCasePublicDto {
    plaintiffEcid: string;
    defendantEcid: string;
    plaintiffOpenid?: string | null;
    defendantOpenid?: string | null;
    plaintiffWitnessLimit?: number;
    defendantWitnessLimit?: number;
    createdBy: string;
    /** 管理端审计字段：完成终判的管理员 UID。 */
    finalizedBy?: string | null;
    /** 管理端审计字段：终判完成时间。 */
    finalizedAt?: string | null;
}

export interface JudgementMessageDto {
    id: number;
    caseId: number;
    messageType: JudgementMessageType;
    actorRole: JudgementActorRole;
    actorOpenid?: string | null;
    actorEcid?: string | null;
    witnessForRole?: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant | null;
    displayName: string;
    content: string;
    attachments: string[];
    isPinned: boolean;
    isKeyEvidence: boolean;
    parentMessageId?: number | null;
    referencedMessageId?: number | null;
    createdAt: string;
}

export interface JudgementVoteDto {
    id: number;
    caseId: number;
    voterEcid: string;
    verdict: JudgementVoteVerdict;
    reason?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface JudgementVoteSummaryDto {
    total: number;
    violation: number;
    notViolation: number;
    insufficientEvidence: number;
}

export interface JudgementAdmissionDto {
    requested: boolean;
    prompt?: string | null;
    requireReflectionImage: boolean;
    requestedAt?: string | null;
    requestedBy?: string | null;
    confirmedAt?: string | null;
    statement?: string | null;
    attachments: string[];
}

export enum JudgementRebindRequirementStatus {
    Pending = 'PENDING',
    Claimed = 'CLAIMED',
    Resolved = 'RESOLVED',
    Cancelled = 'CANCELLED',
}

export type JudgementRebindDefaultAction = 'DEFENDANT_CONFESSION' | 'PLAINTIFF_WITHDRAWAL';

export interface JudgementRebindRequirementDto {
    id: number;
    caseId: number;
    ecid: string;
    role: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    source: string;
    reason?: string | null;
    deadlineAt: string;
    status: JudgementRebindRequirementStatus;
    actionTaken?: JudgementRebindDefaultAction | string | null;
    resolvedAt?: string | null;
    resolvedBy?: string | null;
    createdAt: string;
    canClaimDefault?: boolean;
    claimDefaultAction?: JudgementRebindDefaultAction;
}

export enum JudgementWitnessStatus {
    Active = 'ACTIVE',
    Ended = 'ENDED',
}

export interface JudgementWitnessDto {
    id: number;
    caseId: number;
    slotId: number;
    ownerRole: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    slotIndex: number;
    ecid?: string;
    openid?: string | null;
    status: JudgementWitnessStatus;
    joinedAt: string;
    endedAt?: string | null;
    endedBy?: string | null;
    endReason?: string | null;
}

export interface JudgementWitnessSlotDto {
    id: number;
    caseId: number;
    ownerRole: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    slotIndex: number;
    inviteCode?: string | null;
    cooldownUntil?: string | null;
    activeWitness?: JudgementWitnessDto | null;
    canEnd?: boolean;
}

export interface JudgementWitnessPanelDto {
    plaintiffLimit: number;
    defendantLimit: number;
    slots: JudgementWitnessSlotDto[];
    history?: JudgementWitnessDto[];
    myWitness?: JudgementWitnessDto | null;
    canManage?: boolean;
    canJoinByInvite?: boolean;
}

export interface JudgementCaseDetailDto {
    case: JudgementCasePublicDto | JudgementCaseAdminDto;
    messages: JudgementMessageDto[];
    viewer: JudgementViewerCapabilityDto;
    myVote?: JudgementVoteDto | null;
    admission?: JudgementAdmissionDto | null;
    rebindRequirements?: JudgementRebindRequirementDto[];
    witnesses?: JudgementWitnessPanelDto;
    consentUrgency?: JudgementConsentUrgencyDto | null;
    subscribed?: Record<string, boolean>;
    /** 举报类原工单中，举报方拒绝应诉会临时限制 RP 通道权限。 */
    reporterRefusalRestrictsReportChannel?: boolean;
    reporterRefusalRestrictionDays?: number;
}

export interface CreateJudgementCaseRequest {
    sourceTid: number;
    plaintiffEcid: string;
    defendantEcid: string;
    reason: string;
    publicTitle: string;
    adminSummary: string;
    replayIds?: string[];
    evidenceDeadline?: string;
    debateDeadline?: string;
}

export type JudgementConsentStatus = 'PENDING' | 'CONSENTED' | 'DECLINED';

export interface UpdateJudgementCaseRequest {
    sourceTid: number;
    plaintiffEcid: string;
    defendantEcid: string;
    plaintiffOpenid?: string | null;
    defendantOpenid?: string | null;
    plaintiffConsentStatus: JudgementConsentStatus;
    defendantConsentStatus: JudgementConsentStatus;
    reason: string;
    publicTitle: string;
    adminSummary: string;
    evidenceDeadline: string;
    debateDeadline: string;
    publishUntil: string;
    createdBy: string;
}

export interface JudgementSourceTicketPreviewDto {
    tid: number;
    type: TicketType.Argument | TicketType.ReportPlayer;
    title: string;
    initiator: string;
    target: string;
    consentAgreed: boolean;
    existingCaseId?: number | null;
}

export type JudgementQuickCreateReason =
    | 'UPGRADE_QUEUE'
    | 'REPEATED_REPORT_AFTER_APPEAL'
    | 'REPEATED_APPEAL_AFTER_REPORT';

export interface JudgementQuickCreateRelatedTicketDto {
    tid: number;
    type: TicketType.Argument | TicketType.ReportPlayer;
    title: string;
    initiator: string;
    target: string;
    creatorOpenid?: string | null;
    createTime?: string | null;
}

export interface JudgementQuickCreateContextDto {
    available: boolean;
    reasonCode?: JudgementQuickCreateReason;
    matchReason?: string;
    sourceTid?: number;
    sourceType?: TicketType.Argument | TicketType.ReportPlayer;
    sourceTitle?: string;
    plaintiffEcid?: string;
    defendantEcid?: string;
    existingCaseId?: number | null;
    relatedTickets?: JudgementQuickCreateRelatedTicketDto[];
}

export interface JudgementQuickCreateDraftDto extends JudgementQuickCreateContextDto {
    publicTitle: string;
    reason: string;
    adminSummary: string;
    replayIds?: string[];
}

export interface CreateJudgementMessageRequest {
    messageType: JudgementMessageType;
    content: string;
    attachments?: string[];
    replayId?: string;
    parentMessageId?: number | null;
    referencedMessageId?: number | null;
}

export interface CastJudgementVoteRequest {
    verdict: JudgementVoteVerdict;
    reason?: string;
}

export interface JoinJudgementWitnessRequest {
    inviteCode: string;
    ecid: string;
    pledgeAccepted: boolean;
}

export interface UpdateJudgementSubscriptionRequest {
    openid: string;
    subscribe: boolean;
}

export interface AddJudgementWitnessRequest {
    ownerRole: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    ecid: string;
    slotId?: number;
}

export interface UpdateJudgementWitnessLimitRequest {
    ownerRole: JudgementActorRole.Plaintiff | JudgementActorRole.Defendant;
    limit: number;
}

export interface JudgementConsentRequest {
    agreed: boolean;
}

export interface UpdateJudgementMessageFlagsRequest {
    isPinned?: boolean;
    isKeyEvidence?: boolean;
}

export interface RequestJudgementAdmissionRequest {
    prompt: string;
    requireReflectionImage?: boolean;
}

export interface ConfirmJudgementAdmissionRequest {
    statement: string;
    attachments?: string[];
    pledgeAccepted: boolean;
}

export interface JudgementFinalActionRequest {
    ecid: string;
    punishmentType?: JudgementFinalPunishmentType;
    hours?: number;
    reason?: string;
    releaseExisting?: boolean;
}

export interface FinalizeJudgementRequest {
    finalVerdict: string;
    resultStatus: string;
    finalActions?: JudgementFinalActionRequest[];
    penalties?: Array<{
        ecid: string;
        item: ReputationPenaltyItem;
        reason?: string;
    }>;
}

export interface ReputationProfileDto {
    ecid: string;
    score: number;
    tier: ReputationTier;
    status?: string; // NORMAL/WARNING/RESTRICTED
    updatedAt: string;
}

export interface ReputationLogDto {
    id: number;
    ecid: string;
    delta: number;
    scoreBefore: number;
    scoreAfter: number;
    reason: string;
    source: string;
    externalRef?: string | null;
    operator?: string | null;
    createdAt: string;
}

export interface ReputationIncrementRequest {
    ecid: string;
    delta: number;
    reason: string;
    source: string;
    externalRef?: string;
}

export interface TicketJudgementConsentPayload {
    agreed: boolean;
    ticketType: TicketType.Argument | TicketType.ReportPlayer;
    agreedAt: string;
    textVersion: string;
}
