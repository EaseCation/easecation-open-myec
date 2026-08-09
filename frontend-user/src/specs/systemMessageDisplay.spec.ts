import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    getMessageStyleConfig,
    SystemMessageDisplayType,
} from '@ecuc/shared/constants/system-message.constants';
import { gLang } from '@common/language';

const componentSource = readFileSync(
    resolve(
        process.cwd(),
        '../frontend-common/components/SystemMessageDisplay/SystemMessageDisplay.tsx'
    ),
    'utf8'
);

describe('SystemMessageDisplay', () => {
    it('renders AI recruitment interview replies as plain timeline content', () => {
        expect(getMessageStyleConfig(gLang('recruitmentInterview.applicantTitle'))?.type).toBe(
            SystemMessageDisplayType.NORMAL
        );
        expect(componentSource).toMatch(
            /styleConfig\.type === SystemMessageDisplayType\.NORMAL[\s\S]*?return contentParagraph;/
        );
    });
});
