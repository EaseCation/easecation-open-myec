import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockFetchData = jest.fn();

jest.mock('@common/axiosConfig', () => ({
    __esModule: true,
    fetchData: (...args: unknown[]) => mockFetchData(...args),
}));

import { querySharedReplayRecords } from '../pages/admin/utility-tools/replay-shared-query.service';

describe('replay-shared-query.service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('sends the exact UTC+8 time range without legacy date fields', async () => {
        const expectedResult = {
            startTime: '2026-07-24 12:34:56',
            endTime: '2026-07-30 20:00:00',
            game: 'bedwars',
            ecids: ['EC_A'],
            count: 0,
            replayIds: [],
            records: [],
            perEcid: [{ ecid: 'EC_A', count: 0 }],
        };
        (mockFetchData as any).mockResolvedValue({ EPF_code: 200, data: expectedResult });

        await expect(
            querySharedReplayRecords({
                ecids: ['EC_A'],
                startTime: '2026-07-24 12:34:56',
                endTime: '2026-07-30 20:00:00',
                game: 'bedwars',
            })
        ).resolves.toEqual(expectedResult);

        expect(mockFetchData).toHaveBeenCalledWith({
            url: '/ec/replays/shared-query',
            method: 'POST',
            data: {
                ecids: ['EC_A'],
                startTime: '2026-07-24 12:34:56',
                endTime: '2026-07-30 20:00:00',
                game: 'bedwars',
            },
        });
        const requestData = (mockFetchData.mock.calls[0][0] as { data: Record<string, unknown> })
            .data;
        expect(requestData).not.toHaveProperty('date');
        expect(requestData).not.toHaveProperty('startDate');
        expect(requestData).not.toHaveProperty('endDate');
    });
});
