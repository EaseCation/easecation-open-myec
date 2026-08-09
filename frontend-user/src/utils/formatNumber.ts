/**
 * Format numbers for display with proper separators and abbreviations
 */

import { playerRecordLang } from './playerRecordLang';

export function formatNumber(value: number | string | undefined | null): string {
    if (value === undefined || value === null) return '0';
    const num = typeof value === 'string' ? Number(value) : value;
    if (!Number.isFinite(num)) return String(value);
    return num.toLocaleString('zh-CN');
}

export function formatCompactNumber(value: number | undefined | null): string {
    if (value === undefined || value === null) return '0';
    if (value >= 100000000) return (value / 100000000).toFixed(1) + playerRecordLang('number.hundredMillion');
    if (value >= 10000) return (value / 10000).toFixed(1) + playerRecordLang('number.tenThousand');
    return value.toLocaleString('zh-CN');
}
