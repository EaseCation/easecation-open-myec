import React from 'react';
import { Skeleton, theme } from 'antd';
import { ThunderboltOutlined, AimOutlined, CrownOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';
import { formatNumber } from '../../../../utils/formatNumber';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type { GameStats } from '../../../../types/gameData';

interface GameStatsSectionProps {
    stats: GameStats | null;
    loading?: boolean;
}

const GameStatsSection: React.FC<GameStatsSectionProps> = ({ stats, loading }) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';
    const accent = isBO ? palette.accent : token.colorPrimary;

    if (loading) {
        return (
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
                    gap: 16,
                }}
            >
                {[1, 2, 3].map(i => (
                    <DataCard key={i}>
                        <Skeleton active paragraph={{ rows: 2 }} />
                    </DataCard>
                ))}
            </div>
        );
    }
    if (!stats) return <EmptyDataState message={playerRecordLang('stats.noGameStats')} />;

    return (
        <div
            style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
                gap: 16,
                minWidth: 0,
            }}
        >
            <DataCard
                title={
                    <>
                        <ThunderboltOutlined style={{ color: '#1890ff', marginRight: 6 }} />
                        {playerRecordLang('stats.bedwars')}
                    </>
                }
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: 12,
                    }}
                >
                    <MiniStat
                        label={playerRecordLang('stats.coin')}
                        value={stats.bedwars.coin}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.fragment')}
                        value={stats.bedwars.fragment}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.key')}
                        value={stats.bedwars.key}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.totalWin')}
                        value={stats.bedwars.totalWin}
                        color="#52c41a"
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.totalKill')}
                        value={stats.bedwars.totalKill}
                        color="#f5222d"
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.destroyBed')}
                        value={stats.bedwars.destroyBed}
                        color={accent}
                        sub={textSecondary}
                    />
                </div>
            </DataCard>
            <DataCard
                title={
                    <>
                        <AimOutlined style={{ color: '#52c41a', marginRight: 6 }} />
                        {playerRecordLang('stats.skywars')}
                    </>
                }
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: 12,
                    }}
                >
                    <MiniStat
                        label={playerRecordLang('stats.coin')}
                        value={stats.skywars.coin}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.fragment')}
                        value={stats.skywars.fragment}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.key')}
                        value={stats.skywars.key}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                </div>
            </DataCard>
            <DataCard
                title={
                    <>
                        <CrownOutlined style={{ color: '#f5222d', marginRight: 6 }} />
                        {playerRecordLang('stats.murdermystery')}
                    </>
                }
            >
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: 12,
                    }}
                >
                    <MiniStat
                        label={playerRecordLang('stats.coin')}
                        value={stats.murdermystery.coin}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                    <MiniStat
                        label={playerRecordLang('stats.key')}
                        value={stats.murdermystery.key}
                        color={textPrimary}
                        sub={textSecondary}
                    />
                </div>
                {stats.murdermystery.recentGame && (
                    <div
                        style={{
                            marginTop: 12,
                            fontSize: 'var(--ec-font-xs)',
                            color: textSecondary,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {playerRecordLang('stats.recentPlayed')}{' '}
                        {new Date(stats.murdermystery.recentGame).toLocaleString('zh-CN')}
                    </div>
                )}
            </DataCard>
        </div>
    );
};

const MiniStat: React.FC<{ label: string; value: number; color: string; sub: string }> = ({
    label,
    value,
    color,
    sub,
}) => (
    <div style={{ minWidth: 0 }}>
        <div
            style={{
                fontSize: 'var(--ec-font-xs)',
                color: sub,
                marginBottom: 2,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
            }}
        >
            {label}
        </div>
        <div
            style={{
                fontSize: 'var(--ec-font-md)',
                fontWeight: 600,
                color,
                fontVariantNumeric: 'tabular-nums',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
            }}
        >
            {formatNumber(value)}
        </div>
    </div>
);

export default GameStatsSection;
