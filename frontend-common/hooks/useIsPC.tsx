import { useSyncExternalStore } from 'react';

export const PC_MIN_VIEWPORT_WIDTH = 1200;

export const isPcViewportWidth = (width: number) => width >= PC_MIN_VIEWPORT_WIDTH;

const subscribeToViewport = (onStoreChange: () => void) => {
    window.addEventListener('resize', onStoreChange);
    return () => window.removeEventListener('resize', onStoreChange);
};

const getViewportSnapshot = () => isPcViewportWidth(window.innerWidth);

const getServerSnapshot = () => false;

const useIsPC = () =>
    useSyncExternalStore(subscribeToViewport, getViewportSnapshot, getServerSnapshot);

export default useIsPC;
