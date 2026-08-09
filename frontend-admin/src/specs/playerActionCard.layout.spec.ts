import { describe, expect, it } from '@jest/globals';
import {
    PLAYER_ACTION_CARD_COMPACT_WIDTH,
    isPlayerActionCardCompact,
} from '../pages/admin/ticket/ticket-operate/components/player-action-card/PlayerActionCard.layout';

describe('PlayerActionCard layout', () => {
    it('uses the compact layout until the container width is known', () => {
        expect(isPlayerActionCardCompact()).toBe(true);
    });

    it('switches layout at the standard component breakpoint', () => {
        expect(isPlayerActionCardCompact(PLAYER_ACTION_CARD_COMPACT_WIDTH - 1)).toBe(true);
        expect(isPlayerActionCardCompact(PLAYER_ACTION_CARD_COMPACT_WIDTH)).toBe(false);
    });
});
