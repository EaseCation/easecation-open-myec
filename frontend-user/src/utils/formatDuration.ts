/**
 * Format durations (minutes, seconds) into human-readable strings
 */

import { playerRecordLang } from './playerRecordLang';

export function formatMinutes(minutes: number | undefined | null): string {
    if (!minutes || minutes <= 0) return playerRecordLang('duration.zeroMinutes');
    if (minutes < 60) return playerRecordLang('duration.minutes', { minutes });
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours < 24) {
        return mins > 0
            ? playerRecordLang('duration.hoursMinutes', { hours, minutes: mins })
            : playerRecordLang('duration.hours', { hours });
    }
    const days = Math.floor(hours / 24);
    const remainHours = hours % 24;
    return remainHours > 0
        ? playerRecordLang('duration.daysHours', { days, hours: remainHours })
        : playerRecordLang('duration.days', { days });
}

export function formatSeconds(seconds: number | undefined | null): string {
    if (!seconds || seconds <= 0) return playerRecordLang('duration.zeroSeconds');
    if (seconds < 60) return playerRecordLang('duration.seconds', { seconds });
    return formatMinutes(Math.floor(seconds / 60));
}

export function formatDuration(start: string, end?: string): string {
    if (!start) return '-';
    const startTime = new Date(start).getTime();
    const endTime = end ? new Date(end).getTime() : Date.now();
    const diffMs = endTime - startTime;
    if (diffMs < 0) return '-';
    const minutes = Math.floor(diffMs / 60000);
    return formatMinutes(minutes);
}
