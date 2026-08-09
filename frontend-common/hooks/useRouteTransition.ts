import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * 路由切换过渡 Hook。
 *
 * 在传入的内容元素上监听 pathname 变化，并交替 data-route-motion 的值来
 * 切换 animation-name。这样可以重播统一入场动画，同时不重挂载子树、
 * 不丢失页面状态，也不需要同步读取布局强制 reflow。
 *
 * 动画定义在 @common/styles/index.css，
 * 动画令牌与 keyframes 同源，prefers-reduced-motion 下自动降级。
 */
export function useRouteTransition<T extends HTMLElement = HTMLDivElement>() {
    const location = useLocation();
    const ref = useRef<T>(null);
    const phaseRef = useRef<'a' | 'b'>('b');

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        phaseRef.current = phaseRef.current === 'a' ? 'b' : 'a';
        el.dataset.routeMotion = phaseRef.current;
    }, [location.pathname]);

    return ref;
}
