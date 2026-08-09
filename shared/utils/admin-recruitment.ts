export const ADMIN_RECRUITMENT_MINIMUM_AGE = 16;
export const ADMIN_RECRUITMENT_TIME_ZONE = 'Asia/Shanghai';

type DateParts = {
    year: number;
    month: number;
    day: number;
};

const parseDateOnly = (value: unknown): DateParts | null => {
    if (typeof value !== 'string') {
        return null;
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() + 1 !== month ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return { year, month, day };
};

const getDatePartsInTimeZone = (instant: Date, timeZone: string): DateParts | null => {
    if (Number.isNaN(instant.getTime())) {
        return null;
    }

    const parts = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(instant);
    const readPart = (type: Intl.DateTimeFormatPartTypes): number =>
        Number(parts.find(part => part.type === type)?.value);
    const result = {
        year: readPart('year'),
        month: readPart('month'),
        day: readPart('day'),
    };

    return Object.values(result).every(Number.isInteger) ? result : null;
};

export const isAdminRecruitmentAgeEligible = (
    birthDate: unknown,
    referenceInstant: Date = new Date()
): boolean => {
    const birth = parseDateOnly(birthDate);
    const reference = getDatePartsInTimeZone(referenceInstant, ADMIN_RECRUITMENT_TIME_ZONE);
    if (!birth || !reference) {
        return false;
    }

    const latestEligibleBirthDate = {
        year: reference.year - ADMIN_RECRUITMENT_MINIMUM_AGE,
        month: reference.month,
        day: reference.day,
    };
    const birthKey = birth.year * 10000 + birth.month * 100 + birth.day;
    const cutoffKey =
        latestEligibleBirthDate.year * 10000 +
        latestEligibleBirthDate.month * 100 +
        latestEligibleBirthDate.day;
    return birthKey <= cutoffKey;
};
