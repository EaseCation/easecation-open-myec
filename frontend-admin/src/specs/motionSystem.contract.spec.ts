/// <reference types="node" />

import { describe, expect, it } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('shared motion system contract', () => {
    const routeHook = readSource('../frontend-common/hooks/useRouteTransition.ts');
    const enterHook = readSource('../frontend-common/hooks/useEnterAnimation.ts');
    const motionUtility = readSource('../frontend-common/utils/motion.ts');
    const globalStyles = readSource('../frontend-common/styles/index.css');

    it('replays route entry without forcing layout', () => {
        expect(routeHook).toContain('dataset.routeMotion');
        expect(routeHook).toContain("useRef<'a' | 'b'>");
        expect(routeHook).not.toContain('offsetWidth');
        expect(routeHook).not.toContain('getBoundingClientRect');
    });

    it('keeps route motion aligned across the user and admin shells', () => {
        const userLayout = readSource(
            '../frontend-user/src/pages/layout/components/MainLayoutComponent.tsx'
        );
        const adminLayout = readSource('src/pages/layout/components/MainLayoutComponent.tsx');

        expect(userLayout).toContain('useRouteTransition');
        expect(userLayout).toContain('className="route-motion-content"');
        expect(adminLayout).toContain('useRouteTransition');
        expect(adminLayout).toContain('className="admin-route-motion-content"');
    });

    it('resets admin internal page viewports on route change', () => {
        const scrollToTop = readSource('src/components/ScrollToTop.tsx');
        expect(scrollToTop).toContain('.admin-page-viewport');
        expect(scrollToTop).toContain('.mobile-admin-content');
        expect(scrollToTop).toContain("scrollRestoration = 'manual'");
    });

    it('caps grouped entry motion and avoids permanent compositor hints', () => {
        expect(enterHook).toContain('maxSteps: 6');
        expect(enterHook).toContain("'accountDetail'");
        expect(enterHook).not.toContain("'accountDetailAnimationShown'");
        expect(motionUtility).toContain('const DEFAULT_MAX_STEPS = 6');
        expect(motionUtility).not.toContain('willChange');
    });

    it('uses one interruptible splash close path and a global reduced-motion fallback', () => {
        const splash = readSource('../frontend-user/src/pages/home/HomeSplash.tsx');

        expect(splash).toContain("type SplashPhase = 'open' | 'closing' | 'closed'");
        expect(splash).toContain('createPortal');
        expect(splash).toContain('document.body');
        expect(splash).toContain('onAnimationEnd');
        expect(splash).toContain('fetchPriority="high"');
        expect(splash).toContain('width={1672}');
        expect(globalStyles).toContain("[data-route-motion='a']");
        expect(globalStyles).toContain("[data-route-motion='b']");
        expect(globalStyles).toContain('@media (prefers-reduced-motion: reduce)');
        expect(globalStyles).toContain('animation-iteration-count: 1 !important');
        // 结束态必须为 none，避免 translateY(0) 永久创建 containing block 劫持 fixed 层
        expect(globalStyles).toMatch(
            /@keyframes ec-route-enter-a[\s\S]*?to\s*\{[\s\S]*?transform:\s*none;/
        );
        expect(globalStyles).toMatch(
            /@keyframes ec-fade-in-up[\s\S]*?to\s*\{[\s\S]*?transform:\s*none;/
        );
        expect(globalStyles).not.toMatch(
            /@keyframes ec-route-enter-a[\s\S]*?to\s*\{[\s\S]*?transform:\s*translateY\(0\)/
        );
    });

    it('keeps feedback floating reply composer outside transformed route shells', () => {
        const feedbackReply = readSource('../frontend-common/components/Feedback/FeedbackReply.tsx');
        expect(feedbackReply).toContain('createPortal');
        expect(feedbackReply).toContain('document.body');
        expect(feedbackReply).toContain('ec-feedback-reply-composer-anchor');
    });

    it('rejects quoted transition-all and other forbidden motion patterns', () => {
        const result = spawnSync(
            process.execPath,
            [resolve(process.cwd(), '../scripts/check-design-language.mjs'), '--motion-self-test'],
            { encoding: 'utf8' }
        );

        expect(result.status).toBe(0);
        expect(result.stdout).toContain('motion self-test: OK');
    });
});
