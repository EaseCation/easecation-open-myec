import { gLang } from '@common/language';

export const playerRecordLang = (
    key: string,
    params?: { [key: string]: string | number }
): string => gLang(`playerRecord.${key}`, params);
