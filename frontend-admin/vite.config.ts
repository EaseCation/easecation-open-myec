import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { myEcBrowserBuildTarget } from '../scripts/vite/browser-targets';

const backgroundImagesPlugin = () => {
    const virtualModuleId = 'virtual:background-images';
    const resolvedVirtualModuleId = `\0${virtualModuleId}`;
    const backgroundDir = path.resolve(__dirname, 'public', 'background');

    return {
        name: 'background-images',
        resolveId(id: string) {
            return id === virtualModuleId ? resolvedVirtualModuleId : null;
        },
        load(id: string) {
            if (id !== resolvedVirtualModuleId) return null;
            const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
            const files = fs.existsSync(backgroundDir)
                ? fs
                      .readdirSync(backgroundDir)
                      .filter(file => imageExtensions.has(path.extname(file).toLowerCase()))
                      .sort((a, b) => a.localeCompare(b))
                : [];
            return `export default ${JSON.stringify(
                files.map(file => `/background/${encodeURIComponent(file)}`)
            )};`;
        },
    };
};

export default defineConfig({
    envDir: path.resolve(__dirname, '..', 'frontend-common'),
    plugins: [react(), backgroundImagesPlugin()],
    resolve: {
        alias: {
            '@ecuc/shared': path.resolve(__dirname, '..', 'shared'),
            '@common/language': path.resolve(__dirname, 'src', 'language', 'index.ts'),
            '@common': path.resolve(__dirname, '..', 'frontend-common'),
        },
    },
    optimizeDeps: {
        exclude: ['@ecuc/shared', '@common'],
    },
    server: {
        port: 9102,
        fs: {
            allow: [path.resolve(__dirname, '..')],
        },
    },
    define: {
        'import.meta.env.DEV': process.env.NODE_ENV !== 'production',
    },
    build: {
        target: myEcBrowserBuildTarget,
        cssCodeSplit: true,
        reportCompressedSize: false,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    return id.includes('node_modules') ? 'vendor' : undefined;
                },
            },
        },
    },
});
