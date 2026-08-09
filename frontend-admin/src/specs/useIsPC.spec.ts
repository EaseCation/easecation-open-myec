import { describe, expect, it } from '@jest/globals';
import { isPcViewportWidth, PC_MIN_VIEWPORT_WIDTH } from '@common/hooks/useIsPC';

describe('useIsPC breakpoint', () => {
    it('uses one 1200px boundary for initial render and resize updates', () => {
        expect(PC_MIN_VIEWPORT_WIDTH).toBe(1200);
        expect(isPcViewportWidth(767)).toBe(false);
        expect(isPcViewportWidth(768)).toBe(false);
        expect(isPcViewportWidth(1199)).toBe(false);
        expect(isPcViewportWidth(1200)).toBe(true);
    });
});
