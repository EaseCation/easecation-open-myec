import { fetchData } from '@common/axiosConfig';

export interface ManagementWeeklyReportInput {
    startDate: string;
    endDate: string;
}

export interface ManagementWeeklyReportStats {
    startDate: string;
    endDate: string;
    rangeLabel: string;
    timezoneLabel: string;
    inGameWarningCount: number;
    inGameMuteCount: number;
    inGameKickCount: number;
    inGameHackCount: number;
    inGameTotalCount: number;
    antiCheatBanCount: number;
    antiCheatHackCount: number;
    antiCheatMuteCount: number;
    antiCheatTotalCount: number;
    ticketAcceptedCount: number;
    ticketRejectedCount: number;
    ticketAcceptedReportCount: number;
    ticketAcceptedAppealCount: number;
    ticketJudgementCaseCount: number;
    ticketClosedJudgementCount: number;
    ticketTotalCount: number;
    scannedOperationCount: number;
    fetchedAt: string;
}

interface WeeklyReportResponse {
    EPF_code: number;
    EPF_description: string;
    data?: ManagementWeeklyReportStats;
}

export interface UserWeeklyReportConfig {
    reportWeek: number;
    maxReportWeek: number;
    updatedAt?: string;
    updatedBy?: string;
}

interface UserWeeklyReportConfigResponse {
    EPF_code: number;
    EPF_description: string;
    data?: UserWeeklyReportConfig;
}

export const managementWeeklyReportService = {
    async getStats(input: ManagementWeeklyReportInput): Promise<ManagementWeeklyReportStats> {
        const response = await fetchData<WeeklyReportResponse>({
            url: '/media/tools/management-weekly-report',
            method: 'GET',
            data: input,
        });
        return response.data as ManagementWeeklyReportStats;
    },
    async getUserWeeklyReportConfig(): Promise<UserWeeklyReportConfig> {
        const response = await fetchData<UserWeeklyReportConfigResponse>({
            url: '/ec/weekly-report/admin/config',
            method: 'GET',
            data: {},
        });
        return response.data as UserWeeklyReportConfig;
    },
    async openNextUserWeeklyReport(): Promise<UserWeeklyReportConfig> {
        const response = await fetchData<UserWeeklyReportConfigResponse>({
            url: '/ec/weekly-report/admin/open-next-week',
            method: 'POST',
            data: {},
        });
        return response.data as UserWeeklyReportConfig;
    },
    async rollbackUserWeeklyReportWeek(): Promise<UserWeeklyReportConfig> {
        const response = await fetchData<UserWeeklyReportConfigResponse>({
            url: '/ec/weekly-report/admin/rollback-week',
            method: 'POST',
            data: {},
        });
        return response.data as UserWeeklyReportConfig;
    },
    async setUserWeeklyReportWeek(week: number): Promise<UserWeeklyReportConfig> {
        const response = await fetchData<UserWeeklyReportConfigResponse>({
            url: '/ec/weekly-report/admin/config',
            method: 'POST',
            data: { week },
        });
        return response.data as UserWeeklyReportConfig;
    },
};
