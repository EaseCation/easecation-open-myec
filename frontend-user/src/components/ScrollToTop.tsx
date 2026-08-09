import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * SPA 切换路由时浏览器不会自动回到页面顶部，在 pathname 变化时滚回视口起点。
 */
const ScrollToTop = () => {
    const { pathname } = useLocation();

    useLayoutEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return null;
};

export default ScrollToTop;
