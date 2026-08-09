export const ticketFeedbackMigrationSyncEvent = 'ticket-feedback-migration-sync';
const storageKeyPrefix = 'ticket-feedback-migration-sync:';

export type TicketFeedbackMigrationSyncDetail = {
    sourceTid: number | string;
    feedbackTid: number | string;
    excerptCount?: number | string;
    attachmentCount?: number | string;
    matchPercent?: number | string;
};

const latestBySourceTid = new Map<string, TicketFeedbackMigrationSyncDetail>();

export const getTicketFeedbackMigrationSync = (
    sourceTid: number | string
): TicketFeedbackMigrationSyncDetail | null => {
    const key = String(sourceTid);
    const cached = latestBySourceTid.get(key);
    if (cached) return cached;
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(`${storageKeyPrefix}${key}`);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as TicketFeedbackMigrationSyncDetail;
        if (parsed?.feedbackTid) {
            latestBySourceTid.set(key, parsed);
            return parsed;
        }
    } catch {
        window.sessionStorage.removeItem(`${storageKeyPrefix}${key}`);
    }
    return null;
};

export const dispatchTicketFeedbackMigrationSync = (
    detail: TicketFeedbackMigrationSyncDetail
) => {
    const key = String(detail.sourceTid);
    latestBySourceTid.set(key, detail);
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(`${storageKeyPrefix}${key}`, JSON.stringify(detail));
    window.dispatchEvent(
        new CustomEvent<TicketFeedbackMigrationSyncDetail>(ticketFeedbackMigrationSyncEvent, {
            detail,
        })
    );
};
