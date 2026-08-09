// EC 小助手（QQ-RL-BOT）快捷绑定页面

import React, { useState } from 'react';
import { Button, Card } from 'antd';
import { KeyOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { gLang } from '@common/language';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { buildEnterMotionStyle } from '@common/utils/motion';
import EcHelperBindingModal from './EcHelperBindingModal';

// EC 小助手 QQ 机器人快捷使用链接
const EC_HELPER_BOT_URL =
    'https://qun.qq.com/qunpro/robot/qunshare?robot_appid=102835363&robot_uin=3889840158';

const EcHelper: React.FC = () => {
    const { getThemeColor, customTheme, isCustomThemeActive } = useTheme();
    const [isModalOpen, setIsModalOpen] = useState(false);

    const customPalette =
        isCustomThemeActive && customTheme ? CUSTOM_THEME_PALETTES[customTheme] : null;

    const cardStyle = {
        background: getThemeColor({
            light: '#FFFFFF',
            dark: '#171717',
            custom: customPalette
                ? { [customTheme as string]: customPalette.surfaceAlt }
                : undefined,
        }),
        border: `1px solid ${getThemeColor({
            light: '#E0E0E0',
            dark: '#303030',
            custom: customPalette ? { [customTheme as string]: customPalette.border } : undefined,
        })}`,
        borderRadius: '8px',
    };

    const mutedColor = getThemeColor({
        light: '#00000099',
        dark: '#FFFFFF99',
        custom: customPalette ? { [customTheme as string]: customPalette.textMuted } : undefined,
    });

    return (
        <PageShell variant="standard">
            <div style={buildEnterMotionStyle(0, { durationVar: 'var(--motion-duration-normal)' })}>
                <PageHeader
                    variant="section"
                    title={gLang('ecHelper.title')}
                    description={gLang('ecHelper.description')}
                />
            </div>

            <Card
                style={{
                    ...cardStyle,
                    marginBottom: 24,
                    ...buildEnterMotionStyle(1, {
                        durationVar: 'var(--motion-duration-normal)',
                        delayMs: 200,
                    }),
                }}
                bodyStyle={{ padding: '20px' }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                    <img
                        src="/image/bot/ec-helper-bot.png"
                        alt=""
                        width={40}
                        height={40}
                        style={{ flexShrink: 0, borderRadius: 8, objectFit: 'contain' }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 'var(--ec-font-md)', fontWeight: 600 }}>
                            {gLang('ecHelper.botGuideTitle')}
                        </div>
                        <div style={{ fontSize: 'var(--ec-font-sm)', color: mutedColor }}>
                            {gLang('ecHelper.botGuideDesc')}
                        </div>
                    </div>
                </div>
                <Button
                    type="default"
                    href={EC_HELPER_BOT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    block
                >
                    {gLang('ecHelper.openBot')}
                </Button>
            </Card>

            <div
                style={buildEnterMotionStyle(2, {
                    durationVar: 'var(--motion-duration-normal)',
                    delayMs: 300,
                })}
            >
                <Button
                    type="primary"
                    icon={<KeyOutlined />}
                    size="large"
                    block
                    onClick={() => setIsModalOpen(true)}
                    style={{ height: '48px', fontSize: 'var(--ec-font-md)' }}
                >
                    {gLang('ecHelper.getBindingCodeButton')}
                </Button>
            </div>

            <EcHelperBindingModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
        </PageShell>
    );
};

export default EcHelper;
