export const formatMapName = (value?: string | null, fallback?: string | null): string => {
    const raw = value || fallback || '';
    if (!raw) return '';
    return raw
        .replace(/\$\$/g, '')
        .replace(/^[\w.-]*map[._]/i, '')
        .replace(/_/g, ' ')
        .trim();
};

export const getDisplayMapName = (source?: {
    mapNameZh?: string | null;
    mapNameEn?: string | null;
    mapName?: string | null;
    map?: string | null;
} | null): string => {
    if (!source) return '';
    return formatMapName(
        source.mapNameZh || source.mapNameEn || source.mapName || source.map,
        source.mapName || source.map
    );
};
