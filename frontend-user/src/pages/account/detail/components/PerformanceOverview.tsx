import React, { useMemo, useState, useCallback } from 'react';
import { Tooltip, theme } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import DataCard from './DataCard';
import type { PerformancePayload, PerformanceStats } from '../../../../types/gameData';
import { formatGameName, getGameColor } from '../../../../utils/formatGameName';
import { playerRecordLang } from '../../../../utils/playerRecordLang';

interface PerformanceOverviewProps {
    performance: PerformancePayload | null;
    loading?: boolean;
    onGameChange?: (game: string | null) => void;
}

const formatWinRate = (value: number): string => (value * 100).toFixed(1) + '%';
const formatRating = (value: number): string => value.toFixed(2);

const PerformanceOverview: React.FC<PerformanceOverviewProps> = ({
    performance,
    loading,
    onGameChange,
}) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';
    const textMuted = isBO ? palette.textMuted : isDark ? '#6b7280' : '#8c8c8c';
    const borderColor = isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0';

    const [selectedGame, setSelectedGame] = useState<string | null>(null);
    const gameTypes = useMemo(() => performance?.games ?? [], [performance]);
    const stats: PerformanceStats | null = useMemo(() => {
        if (!performance) return null;
        return selectedGame ? (performance.byGame[selectedGame] ?? null) : performance.all;
    }, [performance, selectedGame]);

    const handleGameChange = useCallback(
        (val: string) => {
            const game = val === 'all' ? null : val;
            setSelectedGame(game);
            onGameChange?.(game);
        },
        [onGameChange]
    );

    if (loading || !stats || stats.matchCount === 0) return null;
    const notSupported = !stats.ratingSupported;
    const insufficient = stats.rating === null && stats.ratingSupported;
    const hasRating = stats.rating !== null;
    const ratingColor = stats.ratingColor || textMuted;
    const ratingLabel =
        stats.ratingLabel ||
        (notSupported
            ? playerRecordLang('matchI18n.auto79')
            : playerRecordLang('performance.insufficient'));
    const ratingText = hasRating ? formatRating(stats.rating as number) : '';
    const isBedWars = selectedGame?.startsWith('bedwars-remake') ?? false;

    return (
        <DataCard noPad>
            <div style={{ padding: '16px 20px 14px' }}>
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 16,
                        flexWrap: 'wrap',
                        gap: 8,
                    }}
                >
                    <span
                        style={{
                            fontSize: 'var(--ec-font-md)',
                            fontWeight: 600,
                            color: textPrimary,
                        }}
                    >
                        {playerRecordLang('performance.recentData')}
                        <span
                            style={{
                                marginLeft: 8,
                                fontSize: 'var(--ec-font-xs)',
                                fontWeight: 400,
                                color: textMuted,
                            }}
                        >
                            {playerRecordLang('performance.recentMatchesCount', {
                                count: stats.matchCount,
                            })}
                            {selectedGame && (
                                <span style={{ color: getGameColor(selectedGame), marginLeft: 4 }}>
                                    {formatGameName(selectedGame)}
                                </span>
                            )}
                        </span>
                    </span>
                    {gameTypes.length > 1 && (
                        <div
                            className="game-filter-scroll"
                            style={{
                                display: 'flex',
                                gap: 8,
                                overflowX: 'auto',
                                overflowY: 'hidden',
                                WebkitOverflowScrolling: 'touch',
                                scrollbarWidth: 'none',
                                maxWidth: '100%',
                                minWidth: 0,
                            }}
                        >
                            <button
                                type="button"
                                aria-pressed={selectedGame === null}
                                onClick={() => handleGameChange('all')}
                                style={{
                                    flex: '0 0 auto',
                                    padding: '4px 12px',
                                    borderRadius: 'var(--ec-radius-pill)',
                                    fontSize: 'var(--ec-font-xs)',
                                    font: 'inherit',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    transition:
                                        'background-color var(--motion-duration-fast), border-color var(--motion-duration-fast), color var(--motion-duration-fast)',
                                    ...(selectedGame === null
                                        ? {
                                              color: token.colorPrimary,
                                              background: `color-mix(in srgb, ${token.colorPrimary} 12%, transparent)`,
                                              border: `1px solid color-mix(in srgb, ${token.colorPrimary} 35%, transparent)`,
                                          }
                                        : {
                                              color: textMuted,
                                              background: isDark
                                                  ? 'rgba(255,255,255,0.06)'
                                                  : 'rgba(0,0,0,0.03)',
                                              border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0'}`,
                                          }),
                                }}
                            >
                                {playerRecordLang('performance.all')}
                            </button>
                            {gameTypes.map(game => (
                                <button
                                    type="button"
                                    aria-pressed={selectedGame === game}
                                    key={game}
                                    onClick={() => handleGameChange(game)}
                                    style={{
                                        flex: '0 0 auto',
                                        padding: '4px 12px',
                                        borderRadius: 'var(--ec-radius-pill)',
                                        fontSize: 'var(--ec-font-xs)',
                                        font: 'inherit',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        transition:
                                            'background-color var(--motion-duration-fast), border-color var(--motion-duration-fast), color var(--motion-duration-fast)',
                                        maxWidth: 120,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        ...(selectedGame === game
                                            ? {
                                                  color: getGameColor(game),
                                                  background: `${getGameColor(game)}18`,
                                                  border: `1px solid ${getGameColor(game)}40`,
                                              }
                                            : {
                                                  color: textMuted,
                                                  background: isDark
                                                      ? 'rgba(255,255,255,0.06)'
                                                      : 'rgba(0,0,0,0.03)',
                                                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0'}`,
                                              }),
                                    }}
                                >
                                    {formatGameName(game)}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <div style={{ display: 'flex', alignItems: 'stretch', gap: 0, flexWrap: 'wrap' }}>
                    <div
                        style={{
                            flex: '0 0 auto',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '8px 24px 8px 0',
                            marginRight: 20,
                            borderRight: `1px solid ${borderColor}`,
                        }}
                    >
                        <div
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                color: textMuted,
                                marginBottom: 4,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 3,
                            }}
                        >
                            {playerRecordLang('performance.ratingTitle')}
                            <Tooltip title={playerRecordLang('performance.ratingHelp')}>
                                <QuestionCircleOutlined style={{ fontSize: 9, cursor: 'help' }} />
                            </Tooltip>
                        </div>
                        {notSupported ? (
                            <span style={{ fontSize: 'var(--ec-font-md)', color: textMuted }}>
                                {ratingLabel}
                            </span>
                        ) : insufficient ? (
                            <span style={{ fontSize: 'var(--ec-font-sm)', color: textMuted }}>
                                {ratingLabel}
                            </span>
                        ) : (
                            <span
                                style={{
                                    fontSize: 'var(--ec-font-xl)',
                                    fontWeight: 700,
                                    fontVariantNumeric: 'tabular-nums',
                                    color: ratingColor,
                                    lineHeight: 1.1,
                                }}
                            >
                                {ratingText}
                            </span>
                        )}
                        {!insufficient && (
                            <div
                                style={{
                                    fontSize: 10,
                                    color: ratingColor,
                                    marginTop: 4,
                                    background: `${ratingColor}14`,
                                    padding: '1px 6px',
                                    borderRadius: 4,
                                }}
                            >
                                {ratingLabel}
                            </div>
                        )}
                        {isBedWars && (
                            <div style={{ fontSize: 9, color: textMuted, marginTop: 2 }}>
                                {playerRecordLang('matchI18n.auto82')}
                            </div>
                        )}
                    </div>
                    <div
                        style={{
                            flex: 1,
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
                            gap: 12,
                            minWidth: 0,
                        }}
                    >
                        <Tile
                            label={playerRecordLang('performance.winRate')}
                            value={formatWinRate(stats.winRate)}
                            sub={playerRecordLang('performance.winLoss', {
                                wins: stats.winCount,
                                losses: stats.lossCount,
                            })}
                            color={stats.winRate >= 0.5 ? '#52c41a' : '#fa8c16'}
                            subC={textSecondary}
                        />
                        <Tile
                            label={playerRecordLang('performance.avgKills')}
                            value={stats.avgKills.toFixed(1)}
                            sub={playerRecordLang('performance.totalKills', {
                                count: stats.totalKills,
                            })}
                            color="#f5222d"
                            subC={textSecondary}
                        />
                        <Tile
                            label={playerRecordLang('performance.avgAssists')}
                            value={stats.avgAssists.toFixed(1)}
                            sub={playerRecordLang('performance.totalKills', {
                                count: stats.totalAssists,
                            })}
                            color="#722ed1"
                            subC={textSecondary}
                        />
                    </div>
                </div>
                <div
                    style={{
                        marginTop: 10,
                        fontSize: 10,
                        color: textMuted,
                        textAlign: 'center',
                        lineHeight: 1.5,
                    }}
                >
                    {playerRecordLang('performance.ratingFootnote')}
                </div>
            </div>
        </DataCard>
    );
};

const Tile: React.FC<{
    label: string;
    value: string;
    sub: string;
    color: string;
    subC: string;
}> = ({ label, value, sub, color, subC }) => (
    <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 'var(--ec-font-xs)', color: subC, marginBottom: 2 }}>{label}</div>
        <div
            style={{
                fontSize: 'var(--ec-font-lg)',
                fontWeight: 700,
                color,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1.2,
            }}
        >
            {value}
        </div>
        <div style={{ fontSize: 10, color: subC, marginTop: 2 }}>{sub}</div>
    </div>
);

export default PerformanceOverview;
