type StorageKind = 'local' | 'session';

const resolveStorage = (kind: StorageKind): Storage | null => {
    if (typeof window === 'undefined') return null;

    try {
        return kind === 'local' ? window.localStorage : window.sessionStorage;
    } catch {
        return null;
    }
};

export const safeStorageGet = (key: string, kind: StorageKind = 'local'): string | null => {
    try {
        return resolveStorage(kind)?.getItem(key) ?? null;
    } catch {
        return null;
    }
};

export const safeStorageSet = (
    key: string,
    value: string,
    kind: StorageKind = 'local'
): boolean => {
    try {
        const storage = resolveStorage(kind);
        if (!storage) return false;
        storage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
};

export const safeStorageRemove = (key: string, kind: StorageKind = 'local'): boolean => {
    try {
        const storage = resolveStorage(kind);
        if (!storage) return false;
        storage.removeItem(key);
        return true;
    } catch {
        return false;
    }
};
