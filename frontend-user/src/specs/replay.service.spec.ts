// 测试前端以 UTC+8 精确时间范围请求回放列表。
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { gLang } from '@common/language';
import {
    createRecentReplayTimeRange,
    isReplayWithinRecentUtcPlus8NaturalDays,
    listReplayRecords,
} from '../services/replay.service';

const mockFetchData = jest.fn();

jest.mock('@common/axiosConfig', () => ({
    fetchData: (...args: unknown[]) => mockFetchData(...args),
}));

describe('replay.service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it(gLang('spec.replayRecentRange'), () => {
        const range = createRecentReplayTimeRange(7, new Date('2026-07-30T16:05:06.789Z'));

        expect(range).toEqual({
            startTime: '2026-07-25 00:00:00',
            endTime: '2026-07-31 00:05:06',
        });
    });

    it(gLang('spec.replayRequestRange'), async () => {
        const responseData = {
            EPF_code: 200,
            data: {
                data: [],
                total: 0,
                current: 1,
                pageSize: 5,
                totalPages: 0,
            },
        };
        (mockFetchData as any).mockResolvedValue(responseData);

        await expect(
            listReplayRecords('EC_REPLAY', {
                startTime: '2026-07-24 00:00:00',
                endTime: '2026-07-30 23:59:59',
                current: 2,
                pageSize: 20,
                gamePrefix: 'bedwars',
            })
        ).resolves.toEqual(responseData.data);

        expect(mockFetchData).toHaveBeenCalledWith({
            url: '/ec/replays',
            method: 'GET',
            data: {
                ecid: 'EC_REPLAY',
                startTime: '2026-07-24 00:00:00',
                endTime: '2026-07-30 23:59:59',
                current: 2,
                pageSize: 20,
                gamePrefix: 'bedwars',
            },
            silentError: false,
        });
    });

    it(gLang('spec.replayNaturalDayBoundary'), () => {
        const now = new Date('2026-07-30T12:00:00.000Z');

        expect(
            isReplayWithinRecentUtcPlus8NaturalDays('2026-07-23T16:00:00.000Z', 7, now)
        ).toBe(true);
        expect(
            isReplayWithinRecentUtcPlus8NaturalDays('2026-07-23T15:59:59.000Z', 7, now)
        ).toBe(false);
    });

    it(gLang('spec.replayNoLegacyDays'), async () => {
        (mockFetchData as any).mockResolvedValue({
            EPF_code: 200,
            data: { data: [], total: 0, current: 1, pageSize: 5, totalPages: 0 },
        });

        await listReplayRecords('EC_REPLAY', {
            startTime: '2026-07-24 00:00:00',
            endTime: '2026-07-30 23:59:59',
        });

        expect(mockFetchData).toHaveBeenCalledWith({
            url: '/ec/replays',
            method: 'GET',
            data: {
                ecid: 'EC_REPLAY',
                startTime: '2026-07-24 00:00:00',
                endTime: '2026-07-30 23:59:59',
                current: 1,
                pageSize: 5,
            },
            silentError: false,
        });
        expect((mockFetchData.mock.calls[0][0] as any).data).not.toHaveProperty('days');
    });
});
