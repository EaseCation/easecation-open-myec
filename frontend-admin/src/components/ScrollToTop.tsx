import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';

/** 管理端实际承载页面滚动的视口（window 本身通常不滚动） */
const PAGE_SCROLL_SELECTORS = ['.admin-page-viewport', '.mobile-admin-content'] as const;

function resetScrollPosition(target: Window | HTMLElement) {
    if (target instanceof Window) {
        target.scrollTo(0, 0);
        return;
    }
    target.scrollTop = 0;
    target.scrollLeft = 0;
}

/**
 * SPA 切换路由时浏览器不会自动回到页面顶部。
 * 管理端滚动发生在内部视口，需同时重置 window 与页面滚动容器。
 */
const ScrollToTop = () => {
    const { pathname } = useLocation();

    useLayoutEffect(() => {
        if ('scrollRestoration' in window.history) {
            window.history.scrollRestoration = 'manual';
        }

        resetScrollPosition(window);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;

        for (const selector of PAGE_SCROLL_SELECTORS) {
            document.querySelectorAll(selector).forEach(node => {
                if (node instanceof HTMLElement) {
                    resetScrollPosition(node);
                }
            });
        }
    }, [pathname]);

    return null;
};

export default ScrollToTop;
