// Open-source builds default to the local mock backend unless explicitly overridden.
export const BACKEND_DOMAIN = (
    import.meta.env.VITE_BACKEND_DOMAIN || 'http://localhost:9000'
).replace(/\/+$/, '');

export const buildBackendUrl = (path: string): string =>
    `${BACKEND_DOMAIN}/${path.replace(/^\/+/, '')}`;
