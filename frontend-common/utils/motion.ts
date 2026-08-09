import React from 'react';

export interface EnterMotionOptions {
    staggerVar?: string;
    durationVar?: string;
    distanceVar?: string;
    maxSteps?: number;
    delayMs?: number;
    fillMode?: React.CSSProperties['animationFillMode'];
}

const DEFAULT_MAX_STEPS = 6;

export const buildEnterMotionStyle = (
    order: number,
    options: EnterMotionOptions = {}
): React.CSSProperties => {
    const {
        staggerVar = 'var(--motion-stagger-tight)',
        durationVar = 'var(--motion-duration-emphasis)',
        distanceVar = 'var(--motion-distance-sm)',
        maxSteps = DEFAULT_MAX_STEPS,
        delayMs,
        fillMode = 'both',
    } = options;

    const safeOrder = Math.max(0, Math.min(order, maxSteps));
    const animationDelay =
        typeof delayMs === 'number'
            ? `${Math.max(0, delayMs)}ms`
            : `calc(${staggerVar} * ${safeOrder})`;

    return {
        ['--motion-enter-distance' as string]: distanceVar,
        animationName: 'ec-fade-in-up',
        animationDuration: durationVar,
        animationTimingFunction: 'var(--motion-ease-standard)',
        animationDelay,
        animationFillMode: fillMode,
    };
};
