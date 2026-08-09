import type { BuildOptions } from 'vite';

// Vite 8 defaults to iOS 16.4+, but MyEC still supports iOS 15 WebViews.
export const myEcBrowserBuildTarget: BuildOptions['target'] = [
    'es2020',
    'safari15',
    'ios15',
];
