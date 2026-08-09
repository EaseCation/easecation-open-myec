export interface EntrustPreset {
    uid: string;
    label: string;
    reason?: string;
}

export const QUICK_ENTRUST_LABEL = 'Demo quick transfer';

export const ENTRUST_PRESETS: readonly EntrustPreset[] = [
    {
        uid: '2015',
        label: 'Mock support specialist',
        reason: 'Synthetic demo transfer',
    },
];

const SPECIAL_ENTRUST_UID = 2015;

export const SPECIAL_ENTRUST_CONFIRMATION = {
    title: 'Confirm demo transfer',
    content: 'Confirm that the synthetic handoff note is complete.',
    okText: 'Confirm',
    cancelText: 'Review',
} as const;

export const requiresSpecialEntrustConfirmation = (targetUserId: number): boolean =>
    targetUserId === SPECIAL_ENTRUST_UID;
