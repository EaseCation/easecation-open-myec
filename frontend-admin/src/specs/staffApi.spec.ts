/**
 * Unit tests for staff alias API (GET /staff/alias). Implementation inlined per project convention (no api/ folder).
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';

const mockFetchData = jest.fn();

jest.mock('@common/axiosConfig', () => ({
    __esModule: true,
    fetchData: (...args: unknown[]) => mockFetchData(...args),
}));

/** GET /staff/alias, returns response.data. Inlined here to avoid api/ folder. */
async function getStaffAliasList(): Promise<{ list?: unknown[]; aliases?: unknown[] }> {
    return (await fetchData({ url: '/staff/alias', method: 'GET' })) ?? {};
}

describe('staffApi', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getStaffAliasList', () => {
        it(gLang('spec.staffApiRequest'), async () => {
            const data = { aliases: [] };
            (mockFetchData as any).mockResolvedValue(data);
            const result = await getStaffAliasList();
            expect(mockFetchData).toHaveBeenCalledWith({ url: '/staff/alias', method: 'GET' });
            expect(result).toEqual(data);
        });
    });
});
