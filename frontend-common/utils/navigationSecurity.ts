const AUTH_CALLBACK_QUERY_KEYS = [
    'token',
    'access_token',
    'id_token',
    'refresh_token',
    'code',
    'state',
    'return_to',
    'addLocalStorage',
] as const;

export const normalizeSameOriginReturnTo = (
    value: string | null | undefined,
    origin: string
): string => {
    if (!value) return '/';

    try {
        const base = new URL(origin);
        const target = new URL(value, base);
        if (!['http:', 'https:'].includes(target.protocol) || target.origin !== base.origin) {
            return '/';
        }
        if (target.pathname.startsWith('/login')) {
            return '/';
        }
        return `${target.pathname}${target.search}${target.hash}` || '/';
    } catch {
        return '/';
    }
};

export const stripAuthCallbackSecrets = (url: string): string => {
    const parsed = new URL(url);
    for (const key of AUTH_CALLBACK_QUERY_KEYS) {
        parsed.searchParams.delete(key);
    }
    parsed.hash = '';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
};
