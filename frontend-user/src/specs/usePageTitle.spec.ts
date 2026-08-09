import { describe, expect, it } from '@jest/globals';
import { gLang } from '@common/language';
import { resolvePageTitle } from '@common/utils/pageTitle.utils';

describe('resolvePageTitle', () => {
    it(gLang('spec.pageTitleHome'), () => {
        expect(resolvePageTitle('/')).toBe(gLang('pageTitle.userCenter'));
    });

    it(gLang('spec.pageTitleFeature'), () => {
        expect(resolvePageTitle('/account')).toBe(
            gLang('pageTitle.userCenterSuffix', {
                pageTitle: gLang('pageTitle./account'),
            })
        );
    });

    it('resolves dynamic account report routes to their feature titles', () => {
        expect(resolvePageTitle('/account/123/weekly-report')).toBe(
            gLang('pageTitle.userCenterSuffix', {
                pageTitle: gLang('pageTitle./account/:ecid/weekly-report'),
            })
        );
        expect(resolvePageTitle('/account/123/annual-report')).toBe(
            gLang('pageTitle.userCenterSuffix', {
                pageTitle: gLang('pageTitle./account/:ecid/annual-report'),
            })
        );
    });

    it(gLang('spec.pageTitleCustom'), () => {
        expect(resolvePageTitle('/judgement/123', gLang('spec.pageTitleCustomValue'))).toBe(
            gLang('pageTitle.userCenterSuffix', {
                pageTitle: gLang('spec.pageTitleCustomValue'),
            })
        );
    });

    it(gLang('spec.pageTitleFallback'), () => {
        expect(resolvePageTitle('/not-registered')).toBe(gLang('pageTitle.userCenter'));
    });
});
