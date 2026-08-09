import type {
    RecruitmentInterviewPosition,
    RecruitmentInterviewStatus,
} from '@ecuc/shared/types/recruitment-interview.types';

export const RECRUITMENT_INTERVIEW_STATUS_META: Record<
    RecruitmentInterviewStatus,
    { color: 'default' | 'processing' | 'warning' | 'success' | 'error'; languageKey: string }
> = {
    not_started: {
        color: 'default',
        languageKey: 'recruitmentInterview.status.notStarted',
    },
    generating: {
        color: 'processing',
        languageKey: 'recruitmentInterview.status.generating',
    },
    waiting_candidate: {
        color: 'warning',
        languageKey: 'recruitmentInterview.status.waitingCandidate',
    },
    paused: {
        color: 'default',
        languageKey: 'recruitmentInterview.status.paused',
    },
    concluded: {
        color: 'success',
        languageKey: 'recruitmentInterview.status.concluded',
    },
    failed: {
        color: 'error',
        languageKey: 'recruitmentInterview.status.failed',
    },
    cancelled: {
        color: 'default',
        languageKey: 'recruitmentInterview.status.cancelled',
    },
};
export const RECRUITMENT_INTERVIEW_POSITION_KEYS: Record<
    RecruitmentInterviewPosition,
    string
> = {
    project_management: 'recruitmentInterview.position.projectManagement',
    testing_specialist: 'recruitmentInterview.position.testingSpecialist',
    in_server_admin: 'recruitmentInterview.position.inServerAdmin',
};

export type RecruitmentInterviewAdminAction = 'start' | 'pause' | 'resume' | 'retry' | 'cancel';

export const getRecruitmentInterviewAdminActions = (
    status: RecruitmentInterviewStatus
): RecruitmentInterviewAdminAction[] => {
    switch (status) {
        case 'not_started':
        case 'cancelled':
        case 'concluded':
            return ['start'];
        case 'waiting_candidate':
            return ['pause', 'cancel'];
        case 'paused':
            return ['resume', 'cancel'];
        case 'failed':
            return ['retry', 'cancel'];
        default:
            return [];
    }
};

export const shouldShowRecruitmentInterviewToApplicant = (
    enabled: boolean,
    status: RecruitmentInterviewStatus
): boolean => enabled || status !== 'not_started';

export const shouldStartRecruitmentInterviewFromEntry = (
    status: RecruitmentInterviewStatus
): boolean => status === 'not_started' || status === 'cancelled';
