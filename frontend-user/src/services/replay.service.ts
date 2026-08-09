import type {
    CreateReplayVisualizationDataJobBodyDto,
    ReplayRecordDataDto,
    ReplayRecordListDataDto,
    ReplayVisualizationDataJobDataDto,
    ReplayVisualizationDatasetDto,
    ReplayVisualizationDatasetDtoBlockDiffsItem,
} from '@easecation/ecapi-sdk';
import type {
    TacticalAnalysisAccess,
    TacticalDemoReplay,
} from '@ecuc/shared/types/tactical-analysis.types';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';

const unwrapData = <T>(responseData: any): T => {
    if (responseData?.EPF_code && responseData.EPF_code !== 200) {
        throw new Error(
            responseData.EPF_description ||
                responseData.message ||
                gLang('replayViewer.requestFailed')
        );
    }
    return (responseData?.data ?? responseData) as T;
};

type ReplayVisualizationEquipmentTimelineEntry = {
    playerId: string;
    changes: Array<{
        tick: number;
        mainHandName: string | null;
    }>;
};

type ReplayVisualizationCoreData = Omit<ReplayVisualizationDatasetDto, 'blockDiffs'> & {
    blockDiffs?: ReplayVisualizationDatasetDtoBlockDiffsItem[];
    equipmentTimelines?: ReplayVisualizationEquipmentTimelineEntry[];
};

type ReplayVisualizationLayerMeta = Pick<
    ReplayVisualizationDatasetDto,
    'schemaVersion' | 'recordId' | 'tickRate' | 'durationTicks' | 'rawDurationTicks'
>;

type ReplayVisualizationBlocksLayer = ReplayVisualizationLayerMeta & {
    blockDiffs?: ReplayVisualizationDatasetDtoBlockDiffsItem[];
};

type ReplayVisualizationEquipmentLayer = ReplayVisualizationLayerMeta & {
    equipmentTimelines?: ReplayVisualizationEquipmentTimelineEntry[];
};

const UTC_PLUS_8_OFFSET_MS = 8 * 60 * 60 * 1000;

const formatDateTimeParts = (date: Date): string => {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
        date.getUTCDate()
    )} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
};

const getUtcPlus8NaturalDayStart = (days: number, now: Date): Date => {
    const numericDays = Number(days);
    const safeDays = Number.isFinite(numericDays) ? Math.max(1, Math.floor(numericDays)) : 1;
    const utcPlus8Now = new Date(now.getTime() + UTC_PLUS_8_OFFSET_MS);
    return new Date(
        Date.UTC(
            utcPlus8Now.getUTCFullYear(),
            utcPlus8Now.getUTCMonth(),
            utcPlus8Now.getUTCDate() - safeDays + 1
        ) - UTC_PLUS_8_OFFSET_MS
    );
};

export const createRecentReplayTimeRange = (
    days: number,
    now: Date = new Date()
): { startTime: string; endTime: string } => {
    const utcPlus8Now = new Date(now.getTime() + UTC_PLUS_8_OFFSET_MS);
    const startDate = new Date(
        getUtcPlus8NaturalDayStart(days, now).getTime() + UTC_PLUS_8_OFFSET_MS
    );

    return {
        startTime: `${formatDateTimeParts(startDate).slice(0, 10)} 00:00:00`,
        endTime: formatDateTimeParts(utcPlus8Now),
    };
};

export const isReplayWithinRecentUtcPlus8NaturalDays = (
    time: string | null | undefined,
    days: number,
    now: Date = new Date()
): boolean => {
    if (!time) return true;
    const timestamp = new Date(time).getTime();
    if (!Number.isFinite(timestamp)) return true;
    return timestamp >= getUtcPlus8NaturalDayStart(days, now).getTime();
};

export type ReplayListParams = {
    startTime: string;
    endTime: string;
    current?: number;
    pageSize?: number;
    gamePrefix?: string;
};

export const listReplayRecords = async (
    ecid: string,
    params: ReplayListParams,
    silentError = false
): Promise<ReplayRecordListDataDto> => {
    const response = await fetchData({
        url: '/ec/replays',
        method: 'GET',
        data: {
            ecid,
            startTime: params.startTime,
            endTime: params.endTime,
            current: params.current ?? 1,
            pageSize: params.pageSize ?? 5,
            ...(params.gamePrefix ? { gamePrefix: params.gamePrefix } : {}),
        },
        silentError,
    });
    return unwrapData<ReplayRecordListDataDto>(response);
};

export const getTacticalAnalysisAccess = async (
    ecid: string,
    silentError = false
): Promise<TacticalAnalysisAccess> => {
    const response = await fetchData({
        url: '/ec/tactical-analysis/access',
        method: 'GET',
        data: { ecid },
        silentError,
    });
    return unwrapData<TacticalAnalysisAccess>(response);
};

export const listTacticalDemoReplays = async (): Promise<TacticalDemoReplay[]> => {
    const response = await fetchData({
        url: '/ec/tactical-analysis/demo-replays',
        method: 'GET',
    });
    return unwrapData<TacticalDemoReplay[]>(response);
};

export const getReplayRecord = async (
    recordId: number,
    ecid?: string
): Promise<ReplayRecordDataDto> => {
    const response = await fetchData({
        url: `/ec/replays/${recordId}`,
        method: 'GET',
        data: ecid ? { ecid } : undefined,
    });
    return unwrapData<ReplayRecordDataDto>(response);
};

export const createReplayVisualizationDataJob = async (
    recordId: number,
    body: CreateReplayVisualizationDataJobBodyDto,
    ecid?: string
): Promise<ReplayVisualizationDataJobDataDto> => {
    const response = await fetchData({
        url: `/ec/replays/${recordId}/visualization-data-jobs`,
        method: 'POST',
        data: body,
        config: { params: ecid ? { ecid } : undefined },
    });
    return unwrapData<ReplayVisualizationDataJobDataDto>(response);
};

export const getReplayVisualizationDataJob = async (
    jobId: string,
    ecid?: string
): Promise<ReplayVisualizationDataJobDataDto> => {
    const response = await fetchData({
        url: `/ec/replay-visualization-data-jobs/${jobId}`,
        method: 'GET',
        data: ecid ? { ecid } : undefined,
    });
    return unwrapData<ReplayVisualizationDataJobDataDto>(response);
};

export const getReplayVisualizationData = async (
    jobId: string,
    ecid?: string
): Promise<ReplayVisualizationDatasetDto> => {
    const [coreResult, blocksResult, equipmentResult] = await Promise.allSettled([
        getReplayVisualizationCoreData(jobId, ecid),
        getReplayVisualizationBlocksLayer(jobId, ecid),
        getReplayVisualizationEquipmentLayer(jobId, ecid),
    ]);

    if (coreResult.status === 'fulfilled') {
        const coreData = coreResult.value;
        const blockDiffs =
            blocksResult.status === 'fulfilled'
                ? blocksResult.value.blockDiffs
                : (coreData.blockDiffs ?? []);
        const equipmentTimelines =
            equipmentResult.status === 'fulfilled'
                ? equipmentResult.value.equipmentTimelines
                : (coreData.equipmentTimelines ?? []);

        return {
            ...coreData,
            blockDiffs,
            equipmentTimelines,
        } as ReplayVisualizationDatasetDto;
    }

    return getReplayVisualizationLegacyData(jobId, ecid);
};

const getReplayVisualizationLegacyData = async (
    jobId: string,
    ecid?: string
): Promise<ReplayVisualizationDatasetDto> => {
    const response = await fetchData({
        url: `/ec/replay-visualization-data-jobs/${encodeURIComponent(jobId)}/data`,
        method: 'GET',
        data: ecid ? { ecid } : undefined,
    });
    return unwrapData<ReplayVisualizationDatasetDto>(response);
};

const getReplayVisualizationCoreData = async (
    jobId: string,
    ecid?: string
): Promise<ReplayVisualizationCoreData> => {
    const response = await fetchData({
        url: `/ec/replay-visualization-data-jobs/${encodeURIComponent(jobId)}/core`,
        method: 'GET',
        data: ecid ? { ecid } : undefined,
    });
    return unwrapData<ReplayVisualizationCoreData>(response);
};

const getReplayVisualizationBlocksLayer = async (
    jobId: string,
    ecid?: string
): Promise<ReplayVisualizationBlocksLayer> => {
    const response = await fetchData({
        url: `/ec/replay-visualization-data-jobs/${encodeURIComponent(jobId)}/layers/blocks`,
        method: 'GET',
        data: ecid ? { ecid } : undefined,
    });
    return unwrapData<ReplayVisualizationBlocksLayer>(response);
};

const getReplayVisualizationEquipmentLayer = async (
    jobId: string,
    ecid?: string
): Promise<ReplayVisualizationEquipmentLayer> => {
    const response = await fetchData({
        url: `/ec/replay-visualization-data-jobs/${encodeURIComponent(jobId)}/layers/equipment`,
        method: 'GET',
        data: ecid ? { ecid } : undefined,
    });
    return unwrapData<ReplayVisualizationEquipmentLayer>(response);
};

export const getReplayPlayerHeadIconObjectUrl = async (
    recordId: number,
    ecid: string,
    viewerEcid?: string
): Promise<string | null> => {
    try {
        const response = await fetchData<Blob>({
            url: `/ec/replays/${recordId}/players/${encodeURIComponent(ecid)}/head-icon`,
            method: 'GET',
            data: { size: 64, frame: 'false', ...(viewerEcid ? { ecid: viewerEcid } : {}) },
            config: {
                responseType: 'blob',
            },
        });
        return URL.createObjectURL(response);
    } catch {
        return null;
    }
};
