import { fetchData } from '@common/axiosConfig';

export interface SharedReplayRecord {
    recordId: number;
    game?: string;
    mapNameZh?: string;
    mapNameEn?: string;
    map?: string;
    createTime: string | null;
    archiveAvailable?: boolean;
    matchedEcids?: string[];
}

export interface SharedReplayResult {
    startTime: string;
    endTime: string;
    game: string;
    ecids: string[];
    count: number;
    replayIds: number[];
    records: SharedReplayRecord[];
    perEcid: Array<{ ecid: string; count: number }>;
}

export interface SharedReplayQueryInput {
    ecids: string[];
    startTime: string;
    endTime: string;
    game?: string;
}

interface SharedReplayResponse {
    EPF_code?: number;
    data?: SharedReplayResult;
}

export const querySharedReplayRecords = async (
    input: SharedReplayQueryInput
): Promise<SharedReplayResult | null> => {
    const response = await fetchData<SharedReplayResponse>({
        url: '/ec/replays/shared-query',
        method: 'POST',
        data: input,
    });
    return response.data ?? null;
};
