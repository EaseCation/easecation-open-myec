import React from 'react';
import { InboxOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { playerRecordLang } from '../../../../utils/playerRecordLang';

interface EmptyDataStateProps {
    message?: string;
    icon?: React.ReactNode;
    height?: number;
}

const EmptyDataState: React.FC<EmptyDataStateProps> = ({
    message = playerRecordLang('common.noData'),
    icon,
    height = 120,
}) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBlackOrange = isCustomThemeActive && customTheme === 'blackOrange';

    const textColor = isBlackOrange
        ? palette.textMuted
        : isDark ? 'rgba(255,255,255,0.35)' : '#bfbfbf';
    const iconColor = isBlackOrange
        ? palette.textMuted
        : isDark ? 'rgba(255,255,255,0.2)' : '#d9d9d9';

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height,
            color: textColor,
        }}>
            <div style={{ fontSize: 32, marginBottom: 8, color: iconColor }}>
                {icon || <InboxOutlined />}
            </div>
            <span style={{ fontSize: 'var(--ec-font-sm)' }}>{message}</span>
        </div>
    );
};

export default EmptyDataState;
