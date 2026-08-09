/**
 * Image previews are rendered in a portal which temporarily locks document scrolling.
 * Closing without a leave animation guarantees the portal and its lock are released in
 * the same update, including when a preview is rendered inside a feedback card.
 */
export const instantImagePreviewConfig = {
    motionName: '',
} as const;
