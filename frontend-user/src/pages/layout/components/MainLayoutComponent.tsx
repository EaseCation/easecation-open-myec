import { Breadcrumb, Layout, Button, Tooltip, Dropdown, Spin } from 'antd';
import type { MenuProps } from 'antd';

import { Content, Footer, Header } from 'antd/es/layout/layout';
import { gLang } from '@common/language';
import React from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import './MainLayoutComponent.css';
import { useTheme } from '@common/contexts/ThemeContext';
import ErrorBoundary from '../../../components/ErrorBoundary';
import { LogoutOutlined, SwapOutlined, BgColorsOutlined, UserOutlined } from '@ant-design/icons';
import { convertUTCToFormat } from '@common/components/TimeConverter';
import ThemeSettingsButton from '../../../components/ThemeSettingsButton';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { useAuth } from '@common/contexts/AuthContext';
import { switchDomain } from '@common/utils/crossDomainSwitch';
import MyEcBrand from '@common/components/Brand/MyEcBrand';
import { useRouteTransition } from '@common/hooks/useRouteTransition';

interface Props {
    breadcrumbItems: {
        key: React.Key;
        title: React.ReactNode;
    }[];
    onLogout?: () => void;
}

// 首次深链加载使用稳定的内容画布；路由内懒加载由 React transition 保留旧内容。
const ContentFallback = () => (
    <div className="content-fallback">
        <Spin size="large" />
    </div>
);

/**
 * 页面布局类型（唯一 Flag，布局的所有分支都由它派生）：
 * - surface：标准页。主内容区全宽平铺原卡片底色（亮白/暗 #141414），路径区保持页面灰底
 * - immersive：沉浸页（媒体中心、排行榜）。无路径栏、无视口容器、页面全宽出血，
 *   顶栏透明叠加在页面之上，页脚与深色页面融为一体
 * - plain：自定义页（登录、商城、原石商城等）。灰底 + 常规内边距，保持原状
 */
type PageLayoutKind = 'surface' | 'immersive' | 'plain';

const resolvePageLayoutKind = (pathname: string): PageLayoutKind => {
    if (pathname === '/media' || pathname.startsWith('/scoretop')) return 'immersive';
    if (
        pathname.startsWith('/sgmatch') || // 赛事数据：自定义舞台
        pathname.startsWith('/tlgift') || // 原石商城：自定义商品卡与主题面
        pathname.startsWith('/login') || // 登录/回调：灰底居中
        pathname.startsWith('/verify') || // 验证页：灰底居中
        /^\/account\/[^/]+\/replay\/[^/]+$/.test(pathname) // 回放：自带页面背景
    ) {
        return 'plain';
    }
    return 'surface';
};

const MainLayoutComponent = ({ breadcrumbItems, onLogout }: Props) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isLoginPage = location.pathname === '/login' || location.pathname.startsWith('/login/');
    const pageKind = resolvePageLayoutKind(location.pathname);
    // 路径导航（面包屑）：除沉浸式/全宽出血页与登录页外均展示，
    // 为没有侧边栏的页面提供层级寻路
    const shouldShowBreadcrumb =
        location.pathname !== '/' &&
        breadcrumbItems.length > 0 &&
        (pageKind === 'surface' || pageKind === 'plain') &&
        !isLoginPage;
    const [themeModalOpen, setThemeModalOpen] = React.useState(false);
    const pageRouteMotionRef = useRouteTransition();

    // 在组件加载时检查是否有管理端传来的路径参数
    React.useEffect(() => {
        const params = new URLSearchParams(location.search);
        const adminReturnPath = params.get('admin_return_path');
        if (adminReturnPath) {
            localStorage.setItem('admin_last_path', adminReturnPath);

            // 清理 URL 参数
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete('admin_return_path');
            window.history.replaceState({}, '', newUrl.toString());
        }
    }, [location.search]);

    // 跨子域切换到管理端（记住用户端位置，恢复之前保存的管理端位置）
    const handleSwitchToAdminDomain = async () => {
        // 清理跨域参数，防止参数嵌套
        const searchParams = new URLSearchParams(location.search);
        searchParams.delete('user_return_path'); // 移除跨域参数
        searchParams.delete('admin_return_path'); // 移除跨域参数
        const cleanSearch = searchParams.toString();
        const currentPath = location.pathname + (cleanSearch ? '?' + cleanSearch : '');

        // 尝试恢复之前保存的管理端路径
        let targetPath = '/'; // 默认跳转到管理端首页
        const savedAdminPath = localStorage.getItem('admin_last_path');

        if (savedAdminPath) {
            targetPath = savedAdminPath;
            // 清除已使用的路径记录
            localStorage.removeItem('admin_last_path');
        }

        // 将用户端路径作为 URL 参数传递给管理端
        const adminPathWithParam = `${targetPath}${targetPath.includes('?') ? '&' : '?'}user_return_path=${encodeURIComponent(currentPath)}`;

        await switchDomain({
            type: 'admin',
            path: adminPathWithParam, // 跳转到管理端路径，并带上用户端路径参数
        });
    };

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

    // 沉浸页（媒体中心、排行榜）：顶栏透明叠加在页面之上，页面内容透入顶栏区域
    const isBleedHeader = pageKind === 'immersive';
    const headerSurfaceBackground = isBleedHeader ? 'rgba(8, 8, 8, 0.35)' : headerBackground;
    const headerSurfaceText = isBleedHeader ? '#f5f5f5' : headerTextColor;

    // 设置菜单项
    const handleLogin = () => {
        const currentUrl = window.location.href;
        navigate('/login?return_to=' + encodeURIComponent(currentUrl));
    };

    const settingsMenuItems: MenuProps['items'] = user
        ? [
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
          ]
        : [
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
                  key: 'login',
                  label: gLang('pageTitle./login'),
                  icon: <UserOutlined />,
                  onClick: handleLogin,
              },
          ];

    return (
        <>
            <Layout
                style={{
                    height: 'auto',
                    overflow: 'visible',
                    background: 'var(--ec-app-canvas)',
                }}
            >
                <Header
                    style={{
                        height: 56,
                        lineHeight: 'normal',
                        padding: 0,
                        background: headerSurfaceBackground,
                        borderBottom: isBleedHeader ? 'none' : `1px solid ${headerBorder}`,
                        // 全宽沉浸页：顶栏透明叠加在页面之上，页面内容透入顶栏区域
                        ...(isBleedHeader
                            ? {
                                  position: 'fixed' as const,
                                  top: 0,
                                  left: 0,
                                  right: 0,
                                  zIndex: 'var(--ec-z-sticky)',
                                  background: 'rgba(8, 8, 8, 0.35)',
                                  backdropFilter: 'blur(12px)',
                                  WebkitBackdropFilter: 'blur(12px)',
                              }
                            : {}),
                    }}
                >
                    <div className="header-inner">
                        {isLoginPage ? (
                            <div className="header-logo">
                                <MyEcBrand
                                    showEaseCationLogo
                                    slogan={gLang('brand.headerSlogan')}
                                />
                            </div>
                        ) : (
                            <Link
                                to={'/'}
                                className="header-logo"
                                aria-label={gLang('brand.homeAriaLabel')}
                            >
                                <MyEcBrand
                                    inverse={isBleedHeader}
                                    showEaseCationLogo
                                    slogan={gLang('brand.headerSlogan')}
                                />
                            </Link>
                        )}
                        <div className="header-actions">
                            {/* 切换到管理端按钮 - 仅对有管理员身份的用户显示 */}
                            {user && user.userid && (
                                <Tooltip title={gLang('mainLayout.switchToAdminCenter')}>
                                    <Button
                                        type="text"
                                        icon={<SwapOutlined />}
                                        onClick={handleSwitchToAdminDomain}
                                        className="header-action-btn"
                                        style={{ color: headerSurfaceText }}
                                    />
                                </Tooltip>
                            )}
                            {/* 设置菜单 - 使用用户图标表示用户端 */}
                            <Dropdown
                                menu={{ items: settingsMenuItems }}
                                trigger={['click']}
                                placement="bottomRight"
                            >
                                <Button
                                    type="text"
                                    icon={<UserOutlined />}
                                    className="header-action-btn"
                                    style={{ color: headerSurfaceText }}
                                />
                            </Dropdown>
                            {/* 主题设置弹窗（受控模式） */}
                            <ThemeSettingsButton
                                open={themeModalOpen}
                                onOpenChange={setThemeModalOpen}
                                hideButton={true}
                            />
                        </div>
                    </div>
                </Header>
                <Content
                    className={['main-content', `main-content--${pageKind}`]
                        .filter(Boolean)
                        .join(' ')}
                    style={
                        pageKind === 'immersive'
                            ? undefined
                            : { background: 'var(--ec-app-canvas)' }
                    }
                >
                    {shouldShowBreadcrumb && pageKind === 'plain' && (
                        <Breadcrumb className="main-breadcrumb" items={breadcrumbItems} />
                    )}
                    {pageKind === 'immersive' ? (
                        <ErrorBoundary>
                            <React.Suspense fallback={<ContentFallback />}>
                                <Outlet />
                            </React.Suspense>
                        </ErrorBoundary>
                    ) : (
                        <div
                            className={[
                                'page-viewport',
                                `page-viewport--${pageKind}`,
                                shouldShowBreadcrumb ? 'page-viewport--with-breadcrumb' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                            style={
                                pageKind === 'surface'
                                    ? { background: headerBackground }
                                    : undefined
                            }
                        >
                            <div ref={pageRouteMotionRef} className="route-motion-content">
                                {shouldShowBreadcrumb && pageKind === 'surface' && (
                                    <Breadcrumb
                                        className="main-breadcrumb"
                                        items={breadcrumbItems}
                                    />
                                )}
                                <ErrorBoundary>
                                    <React.Suspense fallback={<ContentFallback />}>
                                        <Outlet />
                                    </React.Suspense>
                                </ErrorBoundary>
                            </div>
                        </div>
                    )}
                </Content>
                {
                    <Footer
                        className={
                            pageKind === 'immersive' ? 'layout-footer--immersive' : undefined
                        }
                        style={{
                            textAlign: 'center',
                            width: '100%',
                            background:
                                pageKind === 'immersive' ? '#080808' : 'var(--ec-app-canvas)',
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
                }
            </Layout>
        </>
    );
};

export default MainLayoutComponent;
