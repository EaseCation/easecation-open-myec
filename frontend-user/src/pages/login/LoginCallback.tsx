// 登录回调页面

import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Result } from 'antd';
import { useAuth } from '@common/contexts/AuthContext';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import useDarkMode from '@common/hooks/useDarkMode';
import { clearAllAnimationFlags } from '@common/hooks/useEnterAnimation';
import {
    normalizeSameOriginReturnTo,
    stripAuthCallbackSecrets,
} from '@common/utils/navigationSecurity';

const LoginCallback: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { setUser } = useAuth();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const isDark = useDarkMode();

    useEffect(() => {
        const handleLogin = async () => {
            try {
                const params = new URLSearchParams(location.search);
                const token = params.get('token');
                const refreshToken = params.get('refresh_token');
                const state = params.get('state');
                const returnToParam = params.get('return_to');
                window.history.replaceState({}, '', stripAuthCallbackSecrets(window.location.href));

                if (!token) {
                    navigate('/login');
                    return;
                }

                localStorage.setItem('jwt', token);
                if (refreshToken) {
                    localStorage.setItem('jwt_refresh', refreshToken);
                } else {
                    localStorage.removeItem('jwt_refresh');
                }
                const response = await fetchData({ url: '/user/info', method: 'GET' });
                setUser(response);

                // 优先从 URL 参数获取 return_to
                let returnTo: string | null = returnToParam;

                // 其次从 state 中恢复 return_to
                if (!returnTo && state) {
                    const b64 = state.replace(/-/g, '+').replace(/_/g, '/');
                    const binary = atob(b64);
                    const bytes = new Uint8Array(binary.length);
                    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                    const jsonStr = new TextDecoder().decode(bytes);
                    const json = JSON.parse(jsonStr);
                    if (json && typeof json.return_to === 'string') {
                        returnTo = json.return_to;
                    }
                }

                // 兼容从 localStorage 恢复
                if (!returnTo) {
                    returnTo = localStorage.getItem('iam_return_to');
                }

                const finalUrl = normalizeSameOriginReturnTo(returnTo, window.location.origin);
                localStorage.removeItem('iam_return_to');

                // Clear all page animation flags for new login session
                clearAllAnimationFlags();
                window.location.href = finalUrl;
            } catch {
                setError(gLang('login.callback.error'));
                setTimeout(() => navigate('/login'), 2000);
            } finally {
                setLoading(false);
            }
        };

        handleLogin();
    }, [location, navigate, setUser]);

    if (loading) {
        return null;
    }

    if (error) {
        return (
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '100vh',
                    background: 'var(--ec-app-canvas)',
                    color: 'var(--ec-text-primary)',
                    colorScheme: isDark ? 'dark' : 'light',
                    padding: 24,
                }}
            >
                <Result
                    status="error"
                    title={error}
                    subTitle={gLang('login.callback.loading')}
                    style={{
                        maxWidth: 400,
                        textAlign: 'center',
                    }}
                />
            </div>
        );
    }

    return null;
};

export default LoginCallback;
