import { describe, expect, it } from '@jest/globals';
import type { OpenidNote, PlayerNote } from '@ecuc/shared/types/player.types';
import { mergeTicketTopNotes } from '../utils/ticketTopNotes';

const openidNote: OpenidNote = {
    note_id: 2,
    openid: 'NexaId_1',
    note: 'OPENID note',
    create_time: '2026-07-23 12:00:00',
    note_scope: 'openid',
};

describe('mergeTicketTopNotes', () => {
    it('shows the ticket creator OpenID note when there are no ECID notes', () => {
        expect(mergeTicketTopNotes([], [openidNote])).toEqual([
            expect.objectContaining({ note_id: 2, note_scope: 'openid' }),
        ]);
    });

    it('merges ECID and OpenID notes in reverse chronological order', () => {
        const ecidNote: PlayerNote = {
            note_id: 1,
            ecid: 'EC10001',
            note: 'ECID note',
            create_time: '2026-07-22 12:00:00',
            note_scope: 'ecid',
        };

        expect(mergeTicketTopNotes([ecidNote], [openidNote]).map(note => note.note_scope)).toEqual([
            'openid',
            'ecid',
        ]);
    });

    it('deduplicates an OpenID note returned through ECID binding history', () => {
        const historicallyBoundNote: PlayerNote = {
            note_id: 2,
            ecid: 'NexaId_1',
            note: 'OPENID note',
            create_time: '2026-07-23 12:00:00',
            note_scope: 'openid',
            openid_binding_status: 'current',
        };

        expect(mergeTicketTopNotes([historicallyBoundNote], [openidNote])).toEqual([
            expect.objectContaining({
                note_id: 2,
                note_scope: 'openid',
                openid_binding_status: 'current',
            }),
        ]);
    });
});
