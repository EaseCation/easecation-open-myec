import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { fetchData } from '../axiosConfig';
import { useNavigate, useLocation, matchPath } from 'react-router';
import { publicRoutes } from '../config/publicRoutes';
import { AppLoadError, AppLoading } from '../components/ApplicationState';
import { safeStorageGet, safeStorageRemove } from '../utils/safeStorage';
import { gLang } from '../language';
import { isSessionAuthFailure } from '../utils/authFailure';

interface User {
    openid?: string;
    permission?: string[];
    userid?: number;
}

interface AuthContextType {
    user: User | null;
    setUser: React.Dispatch<React.SetStateAction<User | null>>;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const AUTH_REQUEST_TIMEOUT_MS = 15_000;

const isFrontendMaintenanceMode =
    import.meta.env.VITE_MAINTENANCE_MODE === 'true' ||
    import.meta.env.VITE_MAINTENANCE_MODE === '1';

const isOptionalAuthRoutePath = (pathname: string): boolean =>
    pathname === '/feedback' ||
    pathname === '/feedback/poll' ||
    /^\/feedback\/\d+$/.test(pathname) ||
    pathname === '/judgement' ||
    /^\/judgement\/\d+$/.test(pathname);

const clearStoredAuth = (): void => {
    safeStorageRemove('jwt');
    safeStorageRemove('jwt_refresh');
};

const fetchUserSilently = async (): Promise<User | null> => {
    const token = safeStorageGet('jwt');
    if (!token) {
        return null;
    }

    try {
        return await fetchData<User>({
            url: '/user/info',
            method: 'GET',
            config: { skipAuthRedirect: true, timeout: AUTH_REQUEST_TIMEOUT_MS },
        });
    } catch (error: any) {
        const status = Number(error?.response?.status || 0);
        const epfCode = Number(error?.response?.data?.EPF_code || 0);

        if (isSessionAuthFailure(status, epfCode)) {
            clearStoredAuth();
            return null;
        }

        throw error;
    }
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [authLoading, setAuthLoading] = useState<boolean>(true);
    const [authError, setAuthError] = useState<unknown>(null);
    const [authRetry, setAuthRetry] = useState(0);
    const navigate = useNavigate();
    const location = useLocation();
    // 主题在布局层处理，这里不再使用

    // 计算是否为公开路由
    const isMaintenanceHomeRoute = isFrontendMaintenanceMode && location.pathname === '/';
    const isMaintenanceRedirectRoute =
        isFrontendMaintenanceMode &&
        !isMaintenanceHomeRoute &&
        !location.pathname.startsWith('/login');
    const isPublicRoute =
        publicRoutes.some(route => matchPath({ path: route }, location.pathname)) ||
        isMaintenanceRedirectRoute;
    const isOptionalAuthRoute =
        isOptionalAuthRoutePath(location.pathname) || isMaintenanceHomeRoute;

    // 检查是否是带 token 的 risk-approval 详情页
    const isRiskApprovalWithToken =
        location.pathname.match(/^\/admin\/risk-approval\/\d+$/) &&
        new URLSearchParams(location.search).has('token');

    // 检查是否是带 token 的年度报告分享页
    const isAnnualReportShareWithToken =
        location.pathname === '/annual-report/share' &&
        new URLSearchParams(location.search).has('token');

    // 首次加载时获取用户信息（只在非公开路由时执行）
    useEffect(() => {
        // 公开路由不需要获取用户信息
        if (isPublicRoute) {
            setAuthError(null);
            setAuthLoading(false);
            return;
        }

        setAuthError(null);
        setAuthLoading(true);

        if (isOptionalAuthRoute) {
            let isMounted = true;
            const fetchOptionalUser = async () => {
                try {
                    const optionalUser = await fetchUserSilently();
                    if (!isMounted) return;
                    setUser(optionalUser);
                } catch {
                    if (!isMounted) return;
                    setUser(null);
                } finally {
                    if (isMounted) {
                        setAuthLoading(false);
                    }
                }
            };

            fetchOptionalUser();
            return () => {
                isMounted = false;
            };
        }

        // 带 token 的分享页面：尝试获取用户信息（如果用户已登录），但失败时不阻止访问
        if (isAnnualReportShareWithToken) {
            let isMounted = true;
            const fetchUser = async () => {
                try {
                    const response = await fetchUserSilently();
                    if (!isMounted) return;
                    // 如果用户已登录，保存用户信息，这样跳转到主页时不会触发重定向
                    setUser(response);
                } catch {
                    if (isMounted) {
                        setUser(null);
                    }
                } finally {
                    if (isMounted) {
                        setAuthLoading(false);
                    }
                }
            };
            fetchUser();
            return () => {
                isMounted = false;
            };
        }

        let isMounted = true;
        const fetchUser = async () => {
            try {
                const response = await fetchUserSilently();
                if (!isMounted) return;
                setUser(response);
            } catch (error) {
                if (!isMounted) return;
                setUser(null);
                setAuthError(error);
            } finally {
                if (isMounted) {
                    setAuthLoading(false);
                }
            }
        };
        fetchUser();
        return () => {
            isMounted = false;
        };
    }, [
        isPublicRoute,
        isOptionalAuthRoute,
        isRiskApprovalWithToken,
        isAnnualReportShareWithToken,
        authRetry,
    ]);

    // 鉴权与重定向：不在公开路由，且已完成首次加载后再判断
    useEffect(() => {
        if (isPublicRoute) return;
        if (isRiskApprovalWithToken) {
            return;
        }
        if (isAnnualReportShareWithToken) {
            return;
        }
        if (isOptionalAuthRoute) {
            return;
        }

        if (authLoading) return;
        if (authError) return;
        if (!user) {
            const currentUrl = window.location.href;
            const loginUrl = '/login?return_to=' + encodeURIComponent(currentUrl);
            navigate(loginUrl);
            return;
        }
        if (location.pathname.includes('/admin') && !user.userid) {
            const currentUrl = window.location.href;
            const loginUrl = '/login?return_to=' + encodeURIComponent(currentUrl);
            navigate(loginUrl);
        }
    }, [
        isPublicRoute,
        isOptionalAuthRoute,
        isRiskApprovalWithToken,
        isAnnualReportShareWithToken,
        authLoading,
        authError,
        user,
        location.pathname,
        navigate,
    ]);

    return (
        <AuthContext.Provider value={{ user, setUser, isLoading: authLoading }}>
            {isPublicRoute ? (
                children
            ) : isOptionalAuthRoute ? (
                authLoading && Boolean(safeStorageGet('jwt')) ? (
                    <AppLoading />
                ) : (
                    children
                )
            ) : authLoading ? (
                <AppLoading />
            ) : authError ? (
                <AppLoadError
                    description={gLang('applicationState.authenticationFailedDescription')}
                    onRetry={() => setAuthRetry(value => value + 1)}
                    error={authError}
                    source="authentication"
                />
            ) : (
                children
            )}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
