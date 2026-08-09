import React from 'react';
import { Tag, Skeleton, Space } from 'antd';
import { TagsOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import DataCard from './DataCard';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type { GamingTag, NeteaseAccount } from '../../../../types/gameData';

interface GamingTagsPanelProps {
    tags: GamingTag[];
    neteaseAccounts: NeteaseAccount[];
    loading?: boolean;
}

const GamingTagsPanel: React.FC<GamingTagsPanelProps> = ({ tags, neteaseAccounts, loading }) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';

    const textSecondary = isBO ? palette.textSecondary : isDark ? 'rgba(255,255,255,0.65)' : '#595959';
    const textMuted = isBO ? palette.textMuted : isDark ? 'rgba(255,255,255,0.4)' : '#8c8c8c';
    const accent = isBO ? palette.accent : '#1890ff';

    if (loading) {
        return <DataCard title={playerRecordLang('social.title')}><Skeleton active paragraph={{ rows: 2 }} /></DataCard>;
    }

    return (
        <DataCard title={playerRecordLang('social.title')}>
            {/* Gaming Tags */}
            <div style={{ marginBottom: tags.length > 0 && neteaseAccounts.length > 0 ? 16 : 0 }}>
                <div style={{ fontSize: 'var(--ec-font-xs)', color: textMuted, marginBottom: 8 }}>
                    <TagsOutlined style={{ marginRight: 4 }} />GamingTag
                </div>
                {tags.length > 0 ? (
                    <Space size={[8, 8]} wrap>
                        {tags.map((t, i) => (
                            <Tag key={i} color={accent} style={{ borderRadius: 6, border: 'none', fontSize: 'var(--ec-font-xs)' }}>
                                {t.tag}{t.count > 1 ? ` x${t.count}` : ''}
                            </Tag>
                        ))}
                    </Space>
                ) : (
                    <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>{playerRecordLang('social.noGamingTag')}</span>
                )}
            </div>

            {/* Netease Bindings */}
            {neteaseAccounts.length > 0 && (
                <div>
                    <div style={{ fontSize: 'var(--ec-font-xs)', color: textMuted, marginBottom: 8 }}>{playerRecordLang('social.neteaseBindings')}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {neteaseAccounts.map((acc, i) => (
                            <div key={i} style={{
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                padding: '6px 10px', borderRadius: 6,
                                background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
                            }}>
                                <span style={{ fontSize: 'var(--ec-font-sm)', color: textSecondary }}>{acc.name || '-'}</span>
                                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted, fontFamily: 'monospace' }}>
                                    ID: {acc.neteaseId}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </DataCard>
    );
};

export default GamingTagsPanel;
