import React, { useEffect, useMemo } from 'react';
import { App, ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import type { ReactNode } from 'react';
import { setGlobalMessageApi } from '../utils/messageApiHolder';
import { useTheme } from './ThemeContext';
import { greyDark } from '@ant-design/colors';
import { getCustomThemePalette } from '../themes/customPalettes';

interface Props {
    children: ReactNode;
}

const MessageBridge: React.FC<Props> = ({ children }) => {
    const { message: messageApi } = App.useApp();

    useEffect(() => {
        setGlobalMessageApi(messageApi);
    }, [messageApi]);

    return children;
};

// ConfigProvider 和 App 是所有命令式反馈的唯一上下文来源。
const MessageProvider: React.FC<Props> = ({ children }) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();

    const themeConfig = useMemo(() => {
        const palette = getCustomThemePalette(isCustomThemeActive ? customTheme : null);
        const isCustomPaletteActive = Boolean(palette && isCustomThemeActive);
        const accent = palette?.accent ?? '';
        const accentHover = palette ? '#ffa64d' : undefined;
        const accentActive = palette ? '#cc6d00' : undefined;

        const baseConfig = {
            algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
            token: {
                borderRadius: 8,
                borderRadiusLG: 12,
                borderRadiusSM: 4,
                // 与 --ec-font-sans 对齐，避免中文回落到宋体
                fontFamily:
                    "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans SC', 'Source Han Sans SC', 'HarmonyOS Sans SC', 'MiSans', 'Helvetica Neue', Arial, sans-serif",
            },
            components: {
                Layout: {
                    headerPadding: '0 17px',
                    headerBg: isDark ? greyDark[0] : '#ffffff',
                },
                Modal: {
                    titleFontSize: 16,
                    titleLineHeight: 1.5,
                },
            },
        } as const;

        if (!isCustomPaletteActive || !palette) {
            return baseConfig;
        }

        return {
            ...baseConfig,
            token: {
                ...baseConfig.token,
                colorPrimary: accent,
                colorPrimaryBg: accent,
                colorPrimaryHover: accentHover,
                colorPrimaryActive: accentActive,
                colorPrimaryBorder: accent,
                colorLink: accent,
                colorLinkHover: accentHover,
                colorLinkActive: accentActive,
                colorPrimaryText: palette.textPrimary,
            },
            components: {
                ...baseConfig.components,
                Button: {
                    colorPrimary: accent,
                    colorPrimaryHover: accentHover,
                    colorPrimaryActive: accentActive,
                    defaultBg: palette.surface,
                    defaultColor: palette.textPrimary,
                    defaultBorderColor: palette.border,
                    primaryShadow: 'none',
                },
            },
        };
    }, [customTheme, isCustomThemeActive, isDark]);

    return (
        <ConfigProvider theme={themeConfig} locale={zhCN}>
            <App>
                <MessageBridge>{children}</MessageBridge>
            </App>
        </ConfigProvider>
    );
};

export default MessageProvider;
