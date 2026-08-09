const UTC8_TIME_ZONE = 'Asia/Shanghai';

const utc8DateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: UTC8_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});

const getUtc8Parts = (value: Date) =>
    Object.fromEntries(
        utc8DateTimeFormatter
            .formatToParts(value)
            .filter(part => part.type !== 'literal')
            .map(part => [part.type, part.value])
    );

export const formatUtc8DateTime = (value?: string | null): string => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';

    const parts = getUtc8Parts(date);
    return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
};

export const getUtc8DayRange = (now = new Date()) => {
    const parts = getUtc8Parts(now);
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    return {
        startTime: `${date}T00:00:00`,
        endTime: `${date}T23:59:59`,
    };
};

export const normalizeUtc8DateTimeInput = (value?: string): string | null => {
    const match = value?.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
    );
    if (!match) return null;

    const [, yearText, monthText, dayText, hourText, minuteText, secondText = '00'] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const hour = Number(hourText);
    const minute = Number(minuteText);
    const second = Number(secondText);
    const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    const isValid =
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day &&
        date.getUTCHours() === hour &&
        date.getUTCMinutes() === minute &&
        date.getUTCSeconds() === second;

    return isValid
        ? `${yearText}-${monthText}-${dayText} ${hourText}:${minuteText}:${secondText}`
        : null;
};
