import { describe, expect, it } from '@jest/globals';
import {
    formatUtc8DateTime,
    getUtc8DayRange,
    normalizeUtc8DateTimeInput,
} from '../pages/admin/utility-tools/replay-shared-query.utils';

describe('replay shared query UTC+8 helpers', () => {
    it('formats UTC ISO timestamps as UTC+8 wall time', () => {
        expect(formatUtc8DateTime('2026-08-01T11:35:51.000Z')).toBe('2026-08-01 19:35:51');
    });

    it('builds UTC+8 day boundaries independently of the host timezone', () => {
        expect(getUtc8DayRange(new Date('2026-08-03T16:30:00.000Z'))).toEqual({
            startTime: '2026-08-04T00:00:00',
            endTime: '2026-08-04T23:59:59',
        });
    });

    it('normalizes native mobile datetime values and rejects invalid calendar times', () => {
        expect(normalizeUtc8DateTimeInput('2026-08-04T09:08')).toBe('2026-08-04 09:08:00');
        expect(normalizeUtc8DateTimeInput('2026-02-30T09:08:07')).toBeNull();
    });
});
