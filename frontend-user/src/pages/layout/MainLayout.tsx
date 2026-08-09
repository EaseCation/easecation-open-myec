import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { gLang, languageConfig } from '@common/language';
import MainLayoutComponent from './components/MainLayoutComponent';
import { useAuth } from '@common/contexts/AuthContext';
import { App } from 'antd';
import { fetchData } from '@common/axiosConfig';
// set timezone to Shanghai
Intl.DateTimeFormat().resolvedOptions().timeZone = 'Asia/Shanghai';

const MainLayout = () => {
    const breadcrumbNameMap: { [key: string]: string } = languageConfig['pageTitle'] as {
        [key: string]: string;
    };
    const { user, setUser } = useAuth();
    const navigate = useNavigate();
    const { message: messageApi } = App.useApp();

    const location = useLocation();
    const pathSnippets = location.pathname.split('/').filter(i => i);

    // Check if user has authorize.normal permission
    const hasAdminPermission = user?.permission?.includes('authorize.normal');

    const shouldHideBreadcrumbItem = (url: string): boolean =>
        /^\/account\/[^/]+\/replay$/.test(url);

    // 获取面包屑显示名称的函数（仅移动端展示，PC 端页面自带标题）
    const getBreadcrumbDisplayName = (url: string, pathSegment: string, _index: number) => {
        // 首先尝试直接匹配
        if (breadcrumbNameMap[url]) {
            return breadcrumbNameMap[url];
        }

        // 尝试匹配动态路径模式（包含:ecid、:id等参数）
        const patterns = Object.keys(breadcrumbNameMap);
        for (const pattern of patterns) {
            // 检查是否匹配动态路径模式（包含:ecid、:id等参数）
            if (pattern.includes(':')) {
                const patternSegments = pattern.split('/').filter(i => i);
                const urlSegments = url.split('/').filter(i => i);

                if (patternSegments.length === urlSegments.length) {
                    let matches = true;
                    let ecidValue = '';
                    for (let i = 0; i < patternSegments.length; i++) {
                        if (patternSegments[i].startsWith(':')) {
                            // 提取动态参数值
                            if (patternSegments[i] === ':ecid') {
                                ecidValue = urlSegments[i];
                            }
                            continue;
                        }
                        if (patternSegments[i] !== urlSegments[i]) {
                            matches = false;
                            break;
                        }
                    }
                    if (matches) {
                        // 对于ECID相关的路径，显示具体的ECID值
                        if (pattern === '/account/:ecid' && ecidValue) {
                            return gLang('mainLayout.ecidDetail', { ecidValue });
                        }
                        return breadcrumbNameMap[pattern];
                    }
                }
            }
        }

        // 如果都不匹配，返回原始路径段
        return pathSegment;
    };

    const breadcrumbItems = [
        ...(pathSnippets.length > 0
            ? [
                  {
                      key: '/',
                      title: <Link to="/">{gLang('pageTitle./')}</Link>,
                  },
              ]
            : []),
        ...pathSnippets.map((_snippet, index) => {
            let url = `/${pathSnippets.slice(0, index + 1).join('/')}`;

            // For users without authorize.normal permission, replace /admin with /admin/utility-tools
            if (!hasAdminPermission && url === '/admin' && location.pathname.startsWith('/admin')) {
                url = '/admin/utility-tools';
            }

            const displayName = getBreadcrumbDisplayName(url, pathSnippets[index], index);
            return {
                key: url,
                title:
                    index === pathSnippets.length - 1 ? (
                        displayName
                    ) : (
                        <Link to={url}>{displayName}</Link>
                    ),
            };
        }),
    ].filter((item, index, array) => {
        if (shouldHideBreadcrumbItem(String(item.key))) {
            return false;
        }
        // Remove duplicate items: if the current URL is the same as the last item's URL, skip it
        const lastItem = array[array.length - 1];
        if (item.key === lastItem.key && index !== array.length - 1) {
            return false;
        }
        return true;
    });

    // 登出处理函数
    const handleLogout = async () => {
        try {
            const refreshToken = localStorage.getItem('jwt_refresh');
            if (refreshToken) {
                await fetchData({
                    url: '/user/logout',
                    method: 'POST',
                    data: { refresh_token: refreshToken },
                });
            }

            // 清除 JWT 令牌
            localStorage.removeItem('jwt');
            localStorage.removeItem('jwt_refresh');

            // 清除跨域切换相关的参数，防止登出后自动跳转
            localStorage.removeItem('AutoDo');
            localStorage.removeItem('admin_last_path');
            localStorage.removeItem('user_last_path');
            localStorage.removeItem('loginPageCache');
            localStorage.removeItem('iam_return_to');

            // 清空用户状态
            setUser(null);

            // 显示成功消息
            messageApi.success(gLang('mainLayout.logoutSuccess'));

            // 跳转到登录页面
            navigate('/login');
        } catch {
            messageApi.error(gLang('mainLayout.logoutFailedRetry'));
        }
    };

    return (
        <>
            <MainLayoutComponent breadcrumbItems={breadcrumbItems} onLogout={handleLogout} />
        </>
    );
};

export default MainLayout;
