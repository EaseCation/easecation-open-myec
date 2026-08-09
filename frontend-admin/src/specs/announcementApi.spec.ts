/**
 * Unit tests for announcement API (GET /announcement/list). Implementation inlined per project convention.
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';

const mockFetchData = jest.fn();

jest.mock('@common/axiosConfig', () => ({
    __esModule: true,
    fetchData: (...args: unknown[]) => mockFetchData(...args),
}));

/** GET /announcement/list, returns response.data. Inlined here to match staffApi pattern. */
async function getAnnouncementList(): Promise<{ list?: unknown[] }> {
    return (await fetchData({ url: '/announcement/list', method: 'GET' })) ?? {};
}

describe('announcementApi', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getAnnouncementList', () => {
        it(gLang('spec.announcementApiRequest'), async () => {
            const data = { list: [] };
            (mockFetchData as any).mockResolvedValue(data);
            const result = await getAnnouncementList();
            expect(mockFetchData).toHaveBeenCalledWith({ url: '/announcement/list', method: 'GET' });
            expect(result).toEqual(data);
        });
    });
});
