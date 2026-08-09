import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { shouldShowRecruitmentInterviewToApplicant } from '@common/utils/recruitmentInterview';

const componentSource = readFileSync(
    resolve(process.cwd(), 'src/pages/ticket/components/RecruitmentInterviewStatusCard.tsx'),
    'utf8'
);

describe('recruitment interview applicant privacy', () => {
    it('does not render administrator-only result fields', () => {
        expect(componentSource).not.toMatch(
            /\bview\.(?:pass|score|breakdown|conclusion|wikiSources|reviewOpinion|reviewNote)\b/
        );
        expect(componentSource).toContain('RecruitmentInterviewPublicView');
    });

    it('hides the default-off feature until an interview exists', () => {
        expect(shouldShowRecruitmentInterviewToApplicant(false, 'not_started')).toBe(false);
        expect(shouldShowRecruitmentInterviewToApplicant(false, 'waiting_candidate')).toBe(true);
        expect(shouldShowRecruitmentInterviewToApplicant(true, 'not_started')).toBe(true);
    });
});
