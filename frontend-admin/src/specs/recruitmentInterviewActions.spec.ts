import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    getRecruitmentInterviewAdminActions,
    RECRUITMENT_INTERVIEW_STATUS_META,
    shouldStartRecruitmentInterviewFromEntry,
} from '@common/utils/recruitmentInterview';

const controlSource = readFileSync(
    resolve(
        process.cwd(),
        'src/pages/admin/ticket/ticket-operate/components/RecruitmentInterviewControl.tsx'
    ),
    'utf8'
);

describe('recruitment interview admin actions', () => {
    it('only exposes transitions accepted by the backend state machine', () => {
        expect(getRecruitmentInterviewAdminActions('not_started')).toEqual(['start']);
        expect(getRecruitmentInterviewAdminActions('generating')).toEqual([]);
        expect(getRecruitmentInterviewAdminActions('waiting_candidate')).toEqual([
            'pause',
            'cancel',
        ]);
        expect(getRecruitmentInterviewAdminActions('paused')).toEqual(['resume', 'cancel']);
        expect(getRecruitmentInterviewAdminActions('failed')).toEqual(['retry', 'cancel']);
        expect(getRecruitmentInterviewAdminActions('concluded')).toEqual(['start']);
    });

    it('uses the shared semantic status colors', () => {
        expect(RECRUITMENT_INTERVIEW_STATUS_META.generating.color).toBe('processing');
        expect(RECRUITMENT_INTERVIEW_STATUS_META.waiting_candidate.color).toBe('warning');
        expect(RECRUITMENT_INTERVIEW_STATUS_META.concluded.color).toBe('success');
        expect(RECRUITMENT_INTERVIEW_STATUS_META.failed.color).toBe('error');
        expect(RECRUITMENT_INTERVIEW_STATUS_META.cancelled.color).toBe('default');
    });

    it('starts from the compact entry only before an active interview exists', () => {
        expect(shouldStartRecruitmentInterviewFromEntry('not_started')).toBe(true);
        expect(shouldStartRecruitmentInterviewFromEntry('cancelled')).toBe(true);
        expect(shouldStartRecruitmentInterviewFromEntry('generating')).toBe(false);
        expect(shouldStartRecruitmentInterviewFromEntry('waiting_candidate')).toBe(false);
        expect(shouldStartRecruitmentInterviewFromEntry('concluded')).toBe(false);
    });

    it('renders a button entry without a position selector or position override', () => {
        expect(controlSource).toContain('<Button');
        expect(controlSource).toContain('<ResponsiveDrawer');
        expect(controlSource).not.toContain('<Card');
        expect(controlSource).not.toContain('<Select');
        expect(controlSource).not.toMatch(/\bposition,\s*confirmInsufficientMaterials\b/);
    });
});
