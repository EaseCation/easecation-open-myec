export const PLAYER_ACTION_CARD_COMPACT_WIDTH = 576;

export const isPlayerActionCardCompact = (width?: number): boolean =>
    width === undefined || width < PLAYER_ACTION_CARD_COMPACT_WIDTH;
