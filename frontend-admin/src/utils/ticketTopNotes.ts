import type { OpenidNote, PlayerNote } from '@ecuc/shared/types/player.types';

export type TicketTopNote = Pick<PlayerNote, 'note_id' | 'note' | 'create_time'> & {
    note_scope: 'ecid' | 'openid';
    openid_binding_status?: 'current' | 'unbound';
};

export const mergeTicketTopNotes = (
    playerNotes: PlayerNote[],
    creatorOpenidNotes: OpenidNote[]
): TicketTopNote[] => {
    const notesById = new Map<number, TicketTopNote>();

    playerNotes.forEach(note => {
        notesById.set(note.note_id, {
            note_id: note.note_id,
            note: note.note,
            create_time: note.create_time,
            note_scope: note.note_scope ?? (note.openid_binding_status ? 'openid' : 'ecid'),
            openid_binding_status: note.openid_binding_status,
        });
    });
    creatorOpenidNotes.forEach(note => {
        if (notesById.has(note.note_id)) return;
        notesById.set(note.note_id, {
            note_id: note.note_id,
            note: note.note,
            create_time: note.create_time,
            note_scope: 'openid',
        });
    });
    return [...notesById.values()].sort(
        (left, right) =>
            new Date(right.create_time).getTime() - new Date(left.create_time).getTime()
    );
};
