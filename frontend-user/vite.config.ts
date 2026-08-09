import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { javascriptConfuserPlugin } from '../scripts/vite/javascript-confuser-plugin';
import { myEcBrowserBuildTarget } from '../scripts/vite/browser-targets';

// https://vitejs.dev/config/
export default defineConfig(() => ({
    envDir: path.resolve(__dirname, '..', 'frontend-common'),
    plugins: [
        react(),
        javascriptConfuserPlugin(),
    ],
    resolve: {
        alias: {
            '@ecuc/shared': path.resolve(__dirname, '..', 'shared'),
            '@common': path.resolve(__dirname, '..', 'frontend-common'),
        },
    },
    optimizeDeps: {
        exclude: ['@ecuc/shared', '@common'],
    },
    server: {
        port: 9101,
        fs: {
            // 允许访问上级目录下的 shared 包
            allow: [path.resolve(__dirname, '..')],
        },
    },
    define: {
        'import.meta.env.DEV': process.env.NODE_ENV !== 'production',
    },
    build: {
        target: myEcBrowserBuildTarget,
        // 启用 CSS 代码分割
        cssCodeSplit: true,
        reportCompressedSize: false,
        rollupOptions: {
            output: {
                // 将第三方库拆分到 vendor chunk，便于混淆时排除
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        return 'vendor';
                    }
                },
            },
        },
    },
}));
