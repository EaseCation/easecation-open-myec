// noinspection SpellCheckingInspection

import { App, Alert, Button, Flex, Input, Space, Spin, Typography } from 'antd';
import { gLang } from '@common/language';
import React, { useEffect, useState } from 'react';
import { QqOutlined, WechatOutlined } from '@ant-design/icons';
import { TinyColor } from '@ctrl/tinycolor';
import { BACKEND_DOMAIN } from '@common/global';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { fetchData } from '@common/axiosConfig';
import QRCode from 'qrcode';
import { ResponsiveModal } from '@common/components/Overlay';
import MyEcBrand from '@common/components/Brand/MyEcBrand';

type WeChatQrStartResponse = {
    sessionId: string;
    scanUrl: string;
    expiresInSeconds: number;
};

type WeChatQrPollResponse =
    | { status: 'pending' }
    | { status: 'expired' }
    | { status: 'completed'; token: string; refresh_token: string; return_to?: string };

const Login = () => {
    usePageTitle(); // 使用页面标题管理Hook

    const { Title, Paragraph, Text } = Typography;
    const { getThemeColor, customTheme, isCustomThemeActive } = useTheme();

    const wx_appid = import.meta.env.VITE_WECHAT_APP_ID;
    const qq_appid = import.meta.env.VITE_QQ_APP_ID;
    const qq_state = import.meta.env.VITE_QQ_STATE;

    // 获取并规范化 return_to，统一为站内相对路径，避免协议不一致导致循环跳转
    const getReturnTo = (): string => {
        const params = new URLSearchParams(window.location.search);
        const raw =
            params.get('return_to') ||
            params.get('redirect') ||
            params.get('from') ||
            window.location.origin + '/';

        const u = new URL(raw, window.location.origin);
        if (u.pathname.startsWith('/login')) return '/';
        if (u.hostname !== window.location.hostname) return '/';
        return `${u.pathname}${u.search}${u.hash}` || '/';
    };

    // 构建回调URL，通过 query 透传 return_to 到登录回调页
    const returnTo = getReturnTo();
    const wx_redirect_uri = encodeURIComponent(
        BACKEND_DOMAIN + '/callback/wechat/login?return_to=' + encodeURIComponent(returnTo)
    );
    const qq_redirect_uri = encodeURIComponent(
        BACKEND_DOMAIN + '/callback/qq/login?return_to=' + encodeURIComponent(returnTo)
    );

    const wx_full_link =
        'https://open.weixin.qq.com/connect/oauth2/authorize?appid=' +
        wx_appid +
        '&redirect_uri=' +
        wx_redirect_uri +
        '&response_type=code&scope=snsapi_base#wechat_redirect';

    const [isJwtModalOpen, setIsJwtModalOpen] = useState(false);
    const [jwtValue, setJwtValue] = useState('');
    const { message: messageApi } = App.useApp();

    const [useDefaultPage, setUseDefaultPage] = useState(false);
    const [isWeChatQrModalOpen, setIsWeChatQrModalOpen] = useState(false);
    const [wechatQrSession, setWeChatQrSession] = useState<WeChatQrStartResponse | null>(null);
    const [wechatQrDataUrl, setWeChatQrDataUrl] = useState('');
    const [wechatQrLoading, setWeChatQrLoading] = useState(false);
    const [wechatQrError, setWeChatQrError] = useState('');

    useEffect(() => {
        const fetchLoginPage = async () => {
            // 从 localStorage 获取 loginPageCache（如果不存在则发送空值）
            const loginPageCache = localStorage.getItem('loginPageCache') || '';

            try {
                const responseData = await fetchData<{
                    EPF_code?: number;
                    redirectUrl?: string;
                }>({
                    url: '/user/login-page?json=true',
                    method: 'GET',
                    data: {
                        loginPageCache: loginPageCache || undefined,
                    },
                });

                // 如果返回了 redirectUrl，说明需要跳转到管理端
                if (responseData.EPF_code === 200 && responseData.redirectUrl) {
                    window.location.href = responseData.redirectUrl;
                    return;
                }

                // 如果没有 redirectUrl，使用默认页面（React 组件）
                setUseDefaultPage(true);
            } catch {
                // 出错时使用默认页面
                setUseDefaultPage(true);
            }
        };

        fetchLoginPage();
    }, []);

    // 检测是否在微信环境
    const isWeChatBrowser = (): boolean => {
        const userAgent = window.navigator.userAgent.toLowerCase();
        return userAgent.includes('micromessenger');
    };

    useEffect(() => {
        // 如果在微信环境，自动跳转到微信登录
        if (isWeChatBrowser()) {
            window.location.href = wx_full_link;
        }
    }, []);

    useEffect(() => {
        if (!isWeChatQrModalOpen || !wechatQrSession) {
            return;
        }

        let stopped = false;
        let inFlight = false;

        const pollWeChatQrLogin = async () => {
            if (inFlight) return;
            inFlight = true;

            try {
                const response = await fetchData<WeChatQrPollResponse>({
                    url: '/callback/wechat/qr/poll',
                    method: 'POST',
                    data: {
                        sessionId: wechatQrSession.sessionId,
                    },
                    config: {
                        skipAuthRedirect: true,
                    },
                });

                if (stopped || response.status === 'pending') return;

                if (response.status === 'expired') {
                    setWeChatQrSession(null);
                    setWeChatQrDataUrl('');
                    setWeChatQrError(gLang('login.wechatQr.expired'));
                    return;
                }

                setWeChatQrLoading(true);
                const callbackUrl = new URL('/login/callback', window.location.origin);
                callbackUrl.searchParams.set('token', response.token);
                callbackUrl.searchParams.set('refresh_token', response.refresh_token);
                if (response.return_to) {
                    callbackUrl.searchParams.set('return_to', response.return_to);
                }
                window.location.href = callbackUrl.toString();
            } catch {
                if (!stopped) {
                    setWeChatQrError(gLang('login.wechatQr.pollFailed'));
                }
            } finally {
                inFlight = false;
            }
        };

        void pollWeChatQrLogin();
        const intervalId = window.setInterval(pollWeChatQrLogin, 1800);

        return () => {
            stopped = true;
            window.clearInterval(intervalId);
        };
    }, [isWeChatQrModalOpen, wechatQrSession]);

    const colors1 = ['#346bf4', '#538ce1'];
    const colors3 = ['#57BE6A', '#79CB88'];
    const getHoverColors = (colors: string[]) =>
        colors.map(color => new TinyColor(color).lighten(5).toString());
    const getActiveColors = (colors: string[]) =>
        colors.map(color => new TinyColor(color).darken(5).toString());

    // 主题适配颜色
    const titleColor = getThemeColor({
        light: '#1f1f1f',
        dark: '#f5f5f5',
        custom: customTheme
            ? { [customTheme]: CUSTOM_THEME_PALETTES[customTheme].textPrimary }
            : undefined,
    });

    const descriptionColor = getThemeColor({
        light: '#666666',
        dark: '#8c8c8c',
        custom: customTheme
            ? { [customTheme]: CUSTOM_THEME_PALETTES[customTheme].textMuted }
            : undefined,
    });

    const jwtTextColor = getThemeColor({
        light: '#8c8c8c',
        dark: '#595959',
        custom: customTheme
            ? { [customTheme]: CUSTOM_THEME_PALETTES[customTheme].textMuted }
            : undefined,
    });

    // 主题适配的按钮颜色
    const getThemeAdaptedColors = (originalColors: string[]) => {
        if (isCustomThemeActive && customTheme) {
            const palette = CUSTOM_THEME_PALETTES[customTheme];
            // 在黑橙主题下，使用主题的强调色
            if (customTheme === 'blackOrange') {
                return [palette.accent, palette.accent];
            }
            // 在白极简主题下，使用主题的强调色
            if (customTheme === 'whiteMinimal') {
                return [palette.accent, palette.accent];
            }
        }
        return originalColors;
    };

    const adaptedColors1 = getThemeAdaptedColors(colors1);
    const adaptedColors3 = getThemeAdaptedColors(colors3);

    const hoverColors1 = getHoverColors(adaptedColors1);
    const activeColors1 = getActiveColors(adaptedColors1);
    const hoverColors3 = getHoverColors(adaptedColors3);
    const activeColors3 = getActiveColors(adaptedColors3);

    const showJwtModal = () => {
        setIsJwtModalOpen(true);
    };

    const handleJwtCancel = () => {
        setIsJwtModalOpen(false);
        setJwtValue('');
    };

    const handleJwtSubmit = () => {
        if (!jwtValue.trim()) {
            messageApi.error(gLang('login.jwt.empty'));
            return;
        }

        try {
            localStorage.setItem('jwt', jwtValue.trim());
            localStorage.removeItem('jwt_refresh');
            messageApi.success(gLang('login.jwt.saved'));
            setIsJwtModalOpen(false);

            // 跳转到主页
            window.location.href = '/';
        } catch {
            messageApi.error(gLang('login.jwt.saveFailed'));
        }
    };

    const closeWeChatQrModal = () => {
        if (wechatQrLoading) return;
        setIsWeChatQrModalOpen(false);
        setWeChatQrSession(null);
        setWeChatQrDataUrl('');
        setWeChatQrError('');
    };

    const startWeChatQrLogin = async () => {
        setIsWeChatQrModalOpen(true);
        setWeChatQrLoading(true);
        setWeChatQrError('');
        setWeChatQrSession(null);
        setWeChatQrDataUrl('');

        try {
            const response = await fetchData<WeChatQrStartResponse>({
                url: '/callback/wechat/qr/start',
                method: 'POST',
                data: {
                    return_to: returnTo,
                },
                config: {
                    skipAuthRedirect: true,
                },
            });
            const dataUrl = await QRCode.toDataURL(response.scanUrl, {
                width: 220,
                margin: 1,
                errorCorrectionLevel: 'M',
            });
            setWeChatQrSession(response);
            setWeChatQrDataUrl(dataUrl);
        } catch {
            setWeChatQrError(gLang('login.wechatQr.startFailed'));
        } finally {
            setWeChatQrLoading(false);
        }
    };

    // 处理微信登录按钮点击
    const handleWeChatLogin = (e: React.MouseEvent) => {
        if (!isWeChatBrowser()) {
            e.preventDefault();
            void startWeChatQrLogin();
        }
        // 如果在微信环境，href会自动跳转
    };

    // 如果使用默认页面，渲染原来的 React 组件
    if (useDefaultPage) {
        return (
            <Space
                direction="vertical"
                size={'middle'}
                style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    paddingBottom: 80,
                    flex: 1,
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <MyEcBrand size="login" />
                    <Title
                        level={1}
                        style={{
                            color: titleColor,
                            fontSize: 'var(--ec-font-xl)',
                            margin: 'var(--ec-space-5) 0 var(--ec-space-2)',
                            textAlign: 'center',
                        }}
                    >
                        {gLang('login.title')}
                    </Title>
                    <Paragraph style={{ maxWidth: 420, textAlign: 'center' }}>
                        <Text style={{ color: descriptionColor, lineHeight: 1.7 }}>
                            {gLang('login.intro')}
                        </Text>
                    </Paragraph>
                </div>
                <Flex
                    wrap
                    gap="small"
                    style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        maxWidth: 400,
                    }}
                >
                    <Button
                        type="primary"
                        size="large"
                        icon={<QqOutlined />}
                        href={
                            'https://graph.qq.com/oauth2.0/authorize?client_id=' +
                            qq_appid +
                            '&redirect_uri=' +
                            qq_redirect_uri +
                            '&response_type=code&state=' +
                            qq_state
                        }
                        style={{
                            background: `linear-gradient(135deg, ${adaptedColors1.join(', ')})`,
                            border: 'none',
                            boxShadow: 'none',
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${hoverColors1.join(', ')})`;
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${adaptedColors1.join(', ')})`;
                        }}
                        onMouseDown={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${activeColors1.join(', ')})`;
                        }}
                        onMouseUp={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${hoverColors1.join(', ')})`;
                        }}
                    >
                        {gLang('login.qq')}
                    </Button>

                    <Button
                        type="primary"
                        size="large"
                        icon={<WechatOutlined />}
                        href={wx_full_link}
                        onClick={handleWeChatLogin}
                        style={{
                            background: `linear-gradient(135deg, ${adaptedColors3.join(', ')})`,
                            border: 'none',
                            boxShadow: 'none',
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${hoverColors3.join(', ')})`;
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${adaptedColors3.join(', ')})`;
                        }}
                        onMouseDown={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${activeColors3.join(', ')})`;
                        }}
                        onMouseUp={e => {
                            e.currentTarget.style.background = `linear-gradient(135deg, ${hoverColors3.join(', ')})`;
                        }}
                    >
                        {gLang('login.wechat')}
                    </Button>
                </Flex>

                {/* JWT登录入口 */}
                <div
                    style={{
                        position: 'fixed',
                        right: 20,
                        bottom: 20,
                        opacity: 0.3,
                        zIndex: 'var(--ec-z-sticky)',
                    }}
                >
                    <Text
                        style={{
                            fontSize: 'var(--ec-font-xs)',
                            cursor: 'pointer',
                            userSelect: 'none',
                            color: jwtTextColor,
                        }}
                        onClick={showJwtModal}
                    >
                        {gLang('login.jwt.login')}
                    </Text>
                </div>

                <ResponsiveModal
                    size="compact"
                    title={gLang('login.jwt.login')}
                    open={isJwtModalOpen}
                    onCancel={handleJwtCancel}
                    onOk={handleJwtSubmit}
                    okText={gLang('login.jwt.confirm')}
                    cancelText={gLang('login.jwt.cancel')}
                >
                    <Input.TextArea
                        placeholder={gLang('login.jwt.placeholder')}
                        value={jwtValue}
                        onChange={e => setJwtValue(e.target.value)}
                        rows={4}
                    />
                </ResponsiveModal>

                <ResponsiveModal
                    size="standard"
                    title={gLang('login.wechatQr.title')}
                    open={isWeChatQrModalOpen}
                    onCancel={closeWeChatQrModal}
                    footer={[
                        <Button
                            key="cancel"
                            onClick={closeWeChatQrModal}
                            disabled={wechatQrLoading}
                        >
                            {gLang('login.jwt.cancel')}
                        </Button>,
                        wechatQrError ? (
                            <Button
                                key="retry"
                                type="primary"
                                onClick={startWeChatQrLogin}
                                loading={wechatQrLoading}
                            >
                                {gLang('login.wechatQr.retry')}
                            </Button>
                        ) : null,
                    ]}
                >
                    <Space
                        direction="vertical"
                        size="middle"
                        style={{ width: '100%', alignItems: 'center' }}
                    >
                        {wechatQrError ? (
                            <Alert
                                type="error"
                                showIcon
                                message={wechatQrError}
                                style={{ width: '100%' }}
                            />
                        ) : null}
                        {wechatQrDataUrl ? (
                            <div
                                style={{
                                    width: 244,
                                    height: 244,
                                    display: 'grid',
                                    placeItems: 'center',
                                    background: '#ffffff',
                                    border: '1px solid rgba(0, 0, 0, 0.08)',
                                    borderRadius: 8,
                                }}
                            >
                                <img
                                    src={wechatQrDataUrl}
                                    alt={gLang('login.wechatQr.title')}
                                    width={220}
                                    height={220}
                                />
                            </div>
                        ) : !wechatQrError ? (
                            <div
                                style={{
                                    width: 244,
                                    height: 244,
                                    display: 'grid',
                                    placeItems: 'center',
                                }}
                            >
                                <Spin />
                            </div>
                        ) : null}
                        <Text style={{ color: descriptionColor, textAlign: 'center' }}>
                            {wechatQrLoading
                                ? gLang('login.wechatQr.completing')
                                : gLang('login.wechatQr.desc')}
                        </Text>
                    </Space>
                </ResponsiveModal>
            </Space>
        );
    }

    // 加载中状态
    return null;
};

export default Login;
