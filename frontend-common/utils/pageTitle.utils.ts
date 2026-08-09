import { gLang } from '../language';

const dynamicPageTitlePatterns: ReadonlyArray<readonly [RegExp, string]> = [
    [/^\/account\/[^/]+\/annual-report$/, 'pageTitle./account/:ecid/annual-report'],
    [/^\/account\/[^/]+\/weekly-report$/, 'pageTitle./account/:ecid/weekly-report'],
    [/^\/account\/[^/]+\/manage$/, 'pageTitle./account/:ecid/manage'],
    [/^\/account\/[^/]+$/, 'pageTitle./account/:ecid'],
];

export const resolvePageTitle = (pathname: string, customTitle?: string): string => {
    const brandTitle = gLang('pageTitle.userCenter');

    if (customTitle) {
        return customTitle === brandTitle
            ? brandTitle
            : gLang('pageTitle.userCenterSuffix', { pageTitle: customTitle });
    }

    if (pathname === '/') {
        return brandTitle;
    }

    const dynamicTitleKey = dynamicPageTitlePatterns.find(([pattern]) => pattern.test(pathname))?.[1];
    const pageTitle = gLang(dynamicTitleKey ?? `pageTitle.${pathname}`);
    if (pageTitle && pageTitle !== `pageTitle.${pathname}`) {
        return gLang('pageTitle.userCenterSuffix', { pageTitle });
    }

    return brandTitle;
};
