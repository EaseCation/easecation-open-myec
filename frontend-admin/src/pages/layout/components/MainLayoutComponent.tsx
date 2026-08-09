import { Breadcrumb, Flex, Layout, Button, Space, Tooltip, Dropdown, Grid } from 'antd';
import type { MenuProps } from 'antd';

import { Content, Footer, Header } from 'antd/es/layout/layout';
import { gLang } from '@common/language';
import React from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import './MainLayoutComponent.css';
import useIsPC from '@common/hooks/useIsPC';
import { useTheme } from '@common/contexts/ThemeContext';
import ErrorBoundary from '../../../components/ErrorBoundary';
import { useRouteTransition } from '@common/hooks/useRouteTransition';

import { LogoutOutlined, SwapOutlined, BgColorsOutlined, CrownOutlined } from '@ant-design/icons';
import { convertUTCToFormat } from '@common/components/TimeConverter';
import ThemeSettingsButton from '../../../components/ThemeSettingsButton';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { useAuth } from '@common/contexts/AuthContext';
import { switchDomain } from '@common/utils/crossDomainSwitch';
import MyEcBrand from '@common/components/Brand/MyEcBrand';

interface Props {
    breadcrumbItems: {
        key: React.Key;
        title: React.ReactNode;
    }[];
    onLogout?: () => void;
    sidebar?: React.ReactNode;
}

const MainLayoutComponent = ({ breadcrumbItems, onLogout, sidebar }: Props) => {
    const isPC = useIsPC();
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const location = useLocation();
    const { user } = useAuth();
    const isLoginPage = location.pathname === '/login' || location.pathname.startsWith('/login/');
    const isShopAdminRoute = location.pathname.startsWith('/media/shop');
    const isFeedbackTableRoute = location.pathname.startsWith('/feedback/table');
    const isAiCenterRoute = location.pathname.startsWith('/ai-center');
    const [themeModalOpen, setThemeModalOpen] = React.useState(false);
    // 只动画内容层，不移动滚动视口、滚动条和侧栏。
    const adminRouteMotionRef = useRouteTransition();
    const pageRouteMotionRef = useRouteTransition();

    // 在组件加载时检查是否有用户端传来的路径参数
    React.useEffect(() => {
        const params = new URLSearchParams(location.search);
        const userReturnPath = params.get('user_return_path');
        if (userReturnPath) {
            localStorage.setItem('user_last_path', userReturnPath);

            // 清理 URL 参数
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete('user_return_path');
            window.history.replaceState({}, '', newUrl.toString());
        }
    }, [location.search]);

    // 跨子域切换到用户端（记住管理端位置，恢复之前保存的用户端位置）
    const handleSwitchToUserDomain = async () => {
        // 清理跨域参数，防止参数嵌套
        const searchParams = new URLSearchParams(location.search);
        searchParams.delete('user_return_path'); // 移除跨域参数
        searchParams.delete('admin_return_path'); // 移除跨域参数
        const cleanSearch = searchParams.toString();
        const currentPath = location.pathname + (cleanSearch ? '?' + cleanSearch : '');

        // 尝试恢复之前保存的用户端路径
        let targetPath = '/'; // 默认跳转到用户端首页
        try {
            const savedUserPath = localStorage.getItem('user_last_path');

            if (savedUserPath) {
                targetPath = savedUserPath;
                // 清除已使用的路径记录
                localStorage.removeItem('user_last_path');
            }
        } catch {
            // 忽略读取失败的情况
        }

        // 将管理端路径作为 URL 参数传递给用户端
        const userPathWithParam = `${targetPath}${targetPath.includes('?') ? '&' : '?'}admin_return_path=${encodeURIComponent(currentPath)}`;

        await switchDomain({
            type: 'user',
            path: userPathWithParam, // 跳转到用户端路径，并带上管理端路径参数
        });
    };

    // 管理端主路由（显示侧边栏的页面）：主页、工单、媒体（非商城）等
    // 原来是 /admin 开头，现在是根路径 / 或 /ticket 或 /media（非shop）等
    const isAdminRoute =
        location.pathname === '/' ||
        location.pathname.startsWith('/ticket') ||
        (location.pathname.startsWith('/media') && !isShopAdminRoute) ||
        location.pathname.startsWith('/panel') ||
        location.pathname.startsWith('/shortcut') ||
        location.pathname.startsWith('/risk-approval') ||
        location.pathname.startsWith('/staff-alias') ||
        location.pathname.startsWith('/wiki-bindings') ||
        location.pathname.startsWith('/utility-tools') ||
        isAiCenterRoute ||
        location.pathname.startsWith('/reputation') ||
        location.pathname.startsWith('/replay-shared-query') ||
        location.pathname.startsWith('/feedback');

    // 反馈中心来源标记：进入 /feedback 时写入 sessionStorage，
    // 这样从反馈列表点击进入工单页后，左侧仍然保持 FeedbackPCSidebar
    const FEEDBACK_SIDEBAR_SOURCE_KEY = 'admin_sidebar_source';
    React.useEffect(() => {
        if (location.pathname.startsWith('/feedback')) {
            sessionStorage.setItem(FEEDBACK_SIDEBAR_SOURCE_KEY, 'feedback');
        } else if (
            !location.pathname.startsWith('/ticket/operate') &&
            !location.pathname.startsWith('/ticket/assign')
        ) {
            // 导航到其他非工单页时清除标记，回到普通工单 sidebar
            sessionStorage.removeItem(FEEDBACK_SIDEBAR_SOURCE_KEY);
        }
    }, [location.pathname]);

    const isFeedbackSidebarActive =
        location.pathname.startsWith('/feedback') ||
        (location.pathname.startsWith('/ticket') &&
            sessionStorage.getItem(FEEDBACK_SIDEBAR_SOURCE_KEY) === 'feedback');

    // Check if user has authorize.normal permission to show sidebar
    const hasAdminPermission = user?.permission?.includes('authorize.normal');
    const hasAiCenterPermission = isAiCenterRoute && user?.permission?.includes('authorize.super');
    // For feedback center, allow sidebar for any logged-in user (no authorize.normal required)
    const shouldShowSidebar =
        !isFeedbackTableRoute &&
        isAdminRoute &&
        isPC &&
        !!user &&
        (hasAdminPermission || hasAiCenterPermission || isFeedbackSidebarActive);

    // 路径导航（面包屑）：没有侧边栏时展示（移动端始终无侧边栏；
    // PC 端仅无侧边栏的页面），为页面提供层级寻路。
    // 主页与媒体管理中心主页是顶级入口，不需要路径导航
    const shouldShowBreadcrumb =
        !!user &&
        !shouldShowSidebar &&
        !isLoginPage &&
        location.pathname !== '/' &&
        location.pathname !== '/media' &&
        breadcrumbItems.length > 0;

    const { getThemeColor } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const headerBackground = getThemeColor({
        light: '#ffffff',
        dark: '#141414',
        custom: { blackOrange: palette.surface },
    });
    const headerBorder = getThemeColor({
        light: '#f0f0f0',
        dark: '#303030',
        custom: { blackOrange: palette.border },
    });
    const headerTextColor = getThemeColor({
        light: '#1f1f1f',
        dark: '#f5f5f5',
        custom: { blackOrange: palette.textPrimary },
    });

    // 设置菜单项
    const settingsMenuItems: MenuProps['items'] = [
        {
            key: 'theme',
            label: gLang('themeSettings'),
            icon: <BgColorsOutlined />,
            onClick: () => setThemeModalOpen(true),
        },
        {
            type: 'divider',
        },
        {
            key: 'logout',
            label: gLang('dashboard.logout'),
            icon: <LogoutOutlined />,
            onClick: onLogout,
            danger: true,
        },
    ];

    return (
        <>
            <Layout
                style={{
                    height: shouldShowSidebar ? '100vh' : 'auto',
                    overflow: shouldShowSidebar ? 'hidden' : 'visible',
                    background: 'var(--ec-app-canvas)',
                }}
            >
                <Header
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        height: 56,
                        lineHeight: 'normal',
                        padding: isMobile ? '0 16px' : '0 32px',
                        justifyContent: 'space-between',
                        background: headerBackground,
                        borderBottom: `1px solid ${headerBorder}`,
                    }}
                >
                    {isLoginPage ? (
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            <MyEcBrand showEaseCationLogo slogan={gLang('brand.headerSlogan')} />
                        </div>
                    ) : (
                        <Link
                            to="/"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                textDecoration: 'none',
                            }}
                            aria-label={gLang('brand.adminHomeAriaLabel')}
                        >
                            <MyEcBrand showEaseCationLogo slogan={gLang('brand.headerSlogan')} />
                        </Link>
                    )}
                    <Space size={8} align="center">
                        {/* 切换到用户端按钮 - 仅对有管理员身份的用户显示 */}
                        {user && user.userid && (
                            <Tooltip title={gLang('admin.switchToUserCenter')}>
                                <Button
                                    type="text"
                                    icon={<SwapOutlined />}
                                    onClick={handleSwitchToUserDomain}
                                    style={{ color: headerTextColor }}
                                />
                            </Tooltip>
                        )}
                        {/* 设置菜单 - 使用皇冠图标表示管理端 */}
                        <Dropdown
                            menu={{ items: settingsMenuItems }}
                            trigger={['click']}
                            placement="bottomRight"
                        >
                            <Button
                                type="text"
                                icon={<CrownOutlined />}
                                style={{ color: headerTextColor }}
                            />
                        </Dropdown>
                        {/* 主题设置弹窗（受控模式） */}
                        <ThemeSettingsButton
                            open={themeModalOpen}
                            onOpenChange={setThemeModalOpen}
                            hideButton={true}
                        />
                    </Space>
                </Header>
                {isAdminRoute ? (
                    <Content
                        className={
                            shouldShowSidebar
                                ? 'main-content admin-content'
                                : 'main-content mobile-admin-content'
                        }
                    >
                        <Flex
                            gap={0}
                            vertical={false}
                            style={{
                                minHeight: 'calc(100vh - 56px)',
                                height: shouldShowSidebar ? 'calc(100vh - 56px)' : undefined,
                            }}
                        >
                            {shouldShowSidebar && (
                                <aside
                                    className="admin-sidebar-viewport"
                                    style={{ background: headerBackground }}
                                >
                                    {sidebar}
                                </aside>
                            )}
                            <div
                                className={[
                                    'admin-page-viewport',
                                    shouldShowBreadcrumb
                                        ? 'admin-page-viewport--with-breadcrumb'
                                        : '',
                                ]
                                    .filter(Boolean)
                                    .join(' ')}
                                style={{ background: headerBackground }}
                            >
                                <div
                                    ref={adminRouteMotionRef}
                                    className="admin-route-motion-content"
                                >
                                    {shouldShowBreadcrumb && (
                                        <Breadcrumb
                                            className="admin-page-breadcrumb"
                                            items={breadcrumbItems}
                                        />
                                    )}
                                    <ErrorBoundary>
                                        <Outlet />
                                    </ErrorBoundary>
                                </div>
                            </div>
                        </Flex>
                    </Content>
                ) : (
                    <Content
                        className={'main-content main-content--surface'}
                        style={{ background: 'var(--ec-app-canvas)' }}
                    >
                        <div
                            className={[
                                'page-viewport',
                                shouldShowBreadcrumb ? 'page-viewport--with-breadcrumb' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                            style={{ background: headerBackground }}
                        >
                            <div ref={pageRouteMotionRef} className="admin-route-motion-content">
                                {shouldShowBreadcrumb && (
                                    <Breadcrumb
                                        className="main-breadcrumb"
                                        items={breadcrumbItems}
                                    />
                                )}
                                <ErrorBoundary>
                                    <Outlet />
                                </ErrorBoundary>
                            </div>
                        </div>
                    </Content>
                )}
                {!isAdminRoute && (
                    <Footer
                        style={{
                            textAlign: 'center',
                            width: '100%',
                            background: 'var(--ec-app-canvas)',
                        }}
                    >
                        <p style={{ opacity: 0.8 }}>
                            {gLang('footer.copyright', {
                                year: convertUTCToFormat(new Date(), 'YYYY'),
                            })}
                        </p>
                        <p>
                            <a href="https://beian.miit.gov.cn/" style={{ opacity: 0.8 }}>
                                {gLang('footer.icp')}
                            </a>
                        </p>
                    </Footer>
                )}
            </Layout>
        </>
    );
};

export default MainLayoutComponent;
