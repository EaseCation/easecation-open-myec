import { useCallback, useEffect, useState } from 'react';
import { OpenidNote } from '@ecuc/shared/types/player.types';
import { fetchData } from '../axiosConfig';

const OPENID_NOTES_CHANGED_EVENT = 'openid-notes-changed';

export const notifyOpenidNotesChanged = (openids: string[]): void => {
    const normalizedOpenids = [...new Set(openids.filter(Boolean))];
    if (normalizedOpenids.length === 0) return;

    window.dispatchEvent(
        new CustomEvent(OPENID_NOTES_CHANGED_EVENT, {
            detail: { openids: normalizedOpenids },
        })
    );
};

export const useOpenidNotes = (openid?: string) => {
    const [notes, setNotes] = useState<OpenidNote[]>([]);
    const fetchNotes = useCallback(async () => {
        setNotes([]);
        if (!openid) return;

        try {
            await fetchData<{ notes?: OpenidNote[] }>({
                url: '/user/openid-notes',
                method: 'GET',
                data: { openid },
                setData: value => setNotes(value.notes ?? []),
            });
        } catch {
            // fetchData 负责展示请求错误；备注区域保持为空。
        }
    }, [openid]);

    useEffect(() => {
        void fetchNotes();
    }, [fetchNotes]);

    useEffect(() => {
        const handleNotesChanged = (event: Event) => {
            const changedOpenids = (event as CustomEvent<{ openids?: string[] }>).detail?.openids;
            if (openid && changedOpenids?.includes(openid)) {
                void fetchNotes();
            }
        };

        window.addEventListener(OPENID_NOTES_CHANGED_EVENT, handleNotesChanged);
        return () => window.removeEventListener(OPENID_NOTES_CHANGED_EVENT, handleNotesChanged);
    }, [fetchNotes, openid]);

    return { notes, fetchNotes };
};
