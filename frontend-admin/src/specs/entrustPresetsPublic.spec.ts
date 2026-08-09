import { describe, expect, it } from '@jest/globals';
import {
    ENTRUST_PRESETS,
    requiresSpecialEntrustConfirmation,
} from '../pages/admin/ticket/ticket-operate/components/entrustPresets.public';

describe('public entrust presets', () => {
    it('contains only the synthetic mock target', () => {
        expect(ENTRUST_PRESETS).toEqual([
            {
                uid: '2015',
                label: 'Mock support specialist',
                reason: 'Synthetic demo transfer',
            },
        ]);
        expect(requiresSpecialEntrustConfirmation(2015)).toBe(true);
        expect(requiresSpecialEntrustConfirmation(1)).toBe(false);
    });
});
