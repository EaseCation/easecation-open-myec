import { describe, expect, it, jest } from '@jest/globals';

jest.mock('../utils/playerRecordLang', () => ({
    playerRecordLang: jest.fn((key: string) => key),
}));

import { formatGameName } from '../utils/formatGameName';

describe('formatGameName', () => {
    it('maps the BedWars Cutoff room type to its localized label', () => {
        expect(formatGameName('bedwars-cutoff')).toBe('gameNames.bedwarsCutoff');
    });
});
