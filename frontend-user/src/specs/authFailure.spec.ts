import { describe, expect, it } from '@jest/globals';
import { isSessionAuthFailure } from '@common/utils/authFailure';

describe('isSessionAuthFailure', () => {
    it.each([
        [401, 8002],
        [401, 8003],
        [403, 8003],
    ])('recognizes user-center session failures (%i/%i)', (status, code) => {
        expect(isSessionAuthFailure(status, code)).toBe(true);
    });

    it.each([
        [401, undefined],
        [401, 8001],
        [401, 'UPSTREAM_UNAUTHORIZED'],
        [403, 8004],
        [500, 8003],
    ])('does not treat downstream or unrelated failures as session expiry (%s/%s)', (status, code) => {
        expect(isSessionAuthFailure(status, code)).toBe(false);
    });
});
