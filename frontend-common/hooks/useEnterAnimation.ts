import type { CSSProperties } from 'react';
import { buildEnterMotionStyle, type EnterMotionOptions } from '@common/utils/motion';

const ENTER_STAGGER = 'var(--motion-stagger-normal)';
const ENTER_DURATION = 'var(--motion-duration-emphasis)';

const ANIMATION_KEYS = [
    'home',
    'account',
    'accountDetail',
    'accountManagement',
    'ticketList',
    'feedback',
    'feedbackSubscriptions',
    'pollCenter',
] as const;

export type PageAnimationKey = (typeof ANIMATION_KEYS)[number];

export function useEnterAnimation(_pageKey: PageAnimationKey) {
    const style = (order: number, overrides?: EnterMotionOptions): CSSProperties =>
        buildEnterMotionStyle(order, {
            staggerVar: ENTER_STAGGER,
            durationVar: ENTER_DURATION,
            maxSteps: 6,
            ...overrides,
        });

    return { isFirstVisit: true, style, delay: 0.05 };
}

export function clearAllAnimationFlags() {
    ANIMATION_KEYS.forEach(key => {
        sessionStorage.removeItem(`${key}AnimationShown`);
        sessionStorage.removeItem(`${key}AnimationShownAnimationShown`);
    });
}
