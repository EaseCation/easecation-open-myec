// 页面标题管理Hook
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { gLang } from '../language';
import { resolvePageTitle } from '../utils/pageTitle.utils';

/**
 * 页面标题管理Hook
 * 用于非工单页面的标题设置
 * 工单页面使用PageMeta组件进行动态标题管理
 */
export const usePageTitle = (customTitle?: string) => {
    const location = useLocation();

    useEffect(() => {
        document.title = resolvePageTitle(location.pathname, customTitle);

        return () => {
            document.title = gLang('pageTitle.userCenter');
        };
    }, [location.pathname, customTitle]);
};

export default usePageTitle;
