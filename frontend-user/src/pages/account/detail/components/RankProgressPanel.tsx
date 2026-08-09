import React from 'react';
import { Grid, Skeleton, Progress, theme } from 'antd';
import { BarChartOutlined, TrophyOutlined, StarOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import DataCard from './DataCard';

const { useBreakpoint } = Grid;

const RANK_LEVEL_NAMES: Record<string, string> = {
    stone: 'rank.levels.stone',
    coal: 'rank.levels.coal',
    iron: 'rank.levels.iron',
    gold: 'rank.levels.gold',
    diamond: 'rank.levels.diamond',
    bedrock: 'rank.levels.bedrock',
    crystal: 'rank.levels.crystal',
};

const RANK_LEVEL_ALIASES: Record<string, string> = {
    stone: 'stone',
    stoneOre: 'stone',
    stoneCharcoal: 'stone',
    coal: 'coal',
    iron: 'iron',
    gold: 'gold',
    goldHammer: 'gold',
    diamond: 'diamond',
    bedrock: 'bedrock',
    crystal: 'crystal',
    crystalAlt: 'crystal',
    // Chinese name aliases (API may return these directly)
    '\u4e0d\u5c48\u6728\u70ad': 'stone',
    '\u65e0\u754f\u7164\u70ad': 'coal',
    '\u82f1\u52c7\u94c1\u952d': 'iron',
    '\u67af\u6728\u9ec4\u91d1': 'gold',
    '\u9177\u70ab\u94bb\u77f3': 'diamond',
    '\u6df1\u6e0a\u57fa\u5ca9': 'bedrock',
    '\u7480\u74a8\u51dd\u6676': 'crystal',
    // Short Chinese names (API may return abbreviated forms)
    '\u77f3\u5934': 'stone',
    '\u6728\u70ad': 'stone',
    '\u7164\u70ad': 'coal',
    '\u94c1': 'iron',
    '\u94c1\u952d': 'iron',
    '\u91d1': 'gold',
    '\u9ec4\u91d1': 'gold',
    '\u91d1\u952d': 'gold',
    '\u94bb\u77f3': 'diamond',
    '\u57fa\u5ca9': 'bedrock',
    '\u8000\u6676': 'crystal',
    '\u6c34\u6676': 'crystal',
};

const RANK_LEVEL_COLORS: Record<string, string> = {
    stone: '#8c8c8c',
    coal: '#595959',
    iron: '#bfbfbf',
    gold: '#faad14',
    diamond: '#1890ff',
    bedrock: '#2f54eb',
    crystal: '#722ed1',
};

const S10_RANK_STRUCTURES: Record<
    string,
    Record<string, { subLevels: number | null; stars: number; starScore: number }>
> = {
    versus: {
        stone: { subLevels: 4, stars: 3, starScore: 100 },
        coal: { subLevels: 4, stars: 4, starScore: 100 },
        iron: { subLevels: 4, stars: 5, starScore: 100 },
        gold: { subLevels: 4, stars: 6, starScore: 100 },
        diamond: { subLevels: 4, stars: 8, starScore: 100 },
        bedrock: { subLevels: 4, stars: 10, starScore: 100 },
        crystal: { subLevels: null, stars: 1, starScore: 600 },
    },
    casual: {
        stone: { subLevels: 4, stars: 2, starScore: 100 },
        coal: { subLevels: 4, stars: 3, starScore: 100 },
        iron: { subLevels: 4, stars: 4, starScore: 100 },
        gold: { subLevels: 4, stars: 5, starScore: 100 },
        diamond: { subLevels: 4, stars: 6, starScore: 100 },
        bedrock: { subLevels: 4, stars: 7, starScore: 100 },
    },
};

const ROMAN_SUB_LEVELS = ['I', 'II', 'III', 'IV'];

const normalizeRankLevelName = (levelName?: string): string => {
    const raw = levelName || '';
    const key = raw.split('.').pop() || raw;
    return key
        .replace(/[（(].*?[）)]/g, '')
        .replace(/\s+\d+\s*星.*$/, '')
        .replace(/\d+\s*星.*$/, '')
        .replace(/\s+[IVX]+$/, '')
        .trim();
};

const rankStar = (level: { levelName?: string; star?: number }): number => {
    const star = Number(level.star) || 0;
    if (star) return star;
    const match = (level.levelName || '').match(/(\d+)\s*星/);
    return match ? Number(match[1]) || 0 : 0;
};

const rankKey = (levelName?: string): string => {
    const key = normalizeRankLevelName(levelName);
    if (RANK_LEVEL_ALIASES[key]) return RANK_LEVEL_ALIASES[key];
    for (const [aliasKey, rank] of Object.entries(RANK_LEVEL_ALIASES)) {
        if (playerRecordLang(`rank.aliases.${aliasKey}`) === key) return rank;
    }
    for (const [rank, langKey] of Object.entries(RANK_LEVEL_NAMES)) {
        if (playerRecordLang(langKey) === key) return rank;
    }
    return key;
};

const formatRankLevel = (
    game: string,
    level: { levelName?: string; subLevel?: number; star?: number } | null | undefined
): string => {
    if (!level) return playerRecordLang('rank.noRank');
    const key = rankKey(level.levelName);
    const structure = S10_RANK_STRUCTURES[game]?.[key];
    const subLevel = Number(level.subLevel) || 0;
    const star = rankStar(level);
    const subLevelText = structure?.subLevels
        ? (ROMAN_SUB_LEVELS[
              subLevel >= 0 && subLevel < structure.subLevels
                  ? structure.subLevels - subLevel - 1
                  : structure.subLevels - subLevel
          ] ?? String(subLevel))
        : '';
    return [
        RANK_LEVEL_NAMES[key]
            ? playerRecordLang(RANK_LEVEL_NAMES[key])
            : level.levelName || playerRecordLang('common.unknownRank'),
        subLevelText,
        star ? playerRecordLang('rank.star', { count: star }) : playerRecordLang('rank.zeroStar'),
    ]
        .filter(Boolean)
        .join(' ');
};

const MetricItem: React.FC<{
    label: string;
    value: number;
    color: string;
    tp: string;
    ts: string;
}> = ({ label, value, color, tp, ts }) => (
    <div
        style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 10px',
            borderRadius: 8,
            background: `${color}0a`,
            border: `1px solid ${color}18`,
            minWidth: 0,
        }}
    >
        <span
            style={{
                fontSize: 10,
                color: ts,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
            }}
        >
            {label}
        </span>
        <span
            style={{
                fontSize: 'var(--ec-font-sm)',
                fontWeight: 600,
                color: tp,
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
            }}
        >
            {Number(value).toLocaleString('zh-CN')}
        </span>
    </div>
);

interface ModeCardProps {
    mode: 'casual' | 'versus';
    data: any;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    isDark: boolean;
    subtleBg: string;
    border: string;
}

const ModeCard: React.FC<ModeCardProps> = ({
    mode,
    data,
    textPrimary,
    textSecondary,
    textMuted,
    isDark,
    subtleBg,
    border,
}) => {
    const screens = useBreakpoint();
    const isCompact = !screens.sm;
    const modeColor = mode === 'versus' ? '#722ed1' : '#1677ff';
    const modeLabel =
        mode === 'versus' ? playerRecordLang('rank.versus') : playerRecordLang('rank.casual');
    const level = data?.currentLevel;
    const score = data?.currentScore;
    const progress = data?.progress;
    const rankMsg = data?.rankMessage;
    const levelKey = rankKey(level?.levelName);
    const levelColor = RANK_LEVEL_COLORS[levelKey] || modeColor;

    const starProgress = (() => {
        if (!level || !progress) return null;
        const current = Number(level.scoreInStar ?? 0);
        const needed = Number(progress.toNextStar ?? 0);
        const total = current + needed;
        if (total <= 0) return null;
        return { current, total, percent: Math.round((current / total) * 100) };
    })();

    return (
        <div
            style={{
                flex: 1,
                padding: isCompact ? '16px 14px' : '20px 22px',
                borderRadius: 'var(--ec-radius-md)',
                background: subtleBg,
                border: `1px solid ${border}`,
                borderLeft: `3px solid ${modeColor}`,
                minWidth: 0,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 16,
                    minWidth: 0,
                    flexWrap: 'wrap',
                }}
            >
                <div
                    style={{
                        padding: '3px 10px',
                        borderRadius: 6,
                        fontSize: 'var(--ec-font-xs)',
                        fontWeight: 600,
                        color: '#fff',
                        background: modeColor,
                    }}
                >
                    {modeLabel}
                </div>
                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                    {playerRecordLang('rank.recentSeason')}
                </span>
            </div>

            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: 12,
                    minWidth: 0,
                }}
            >
                <div
                    style={{
                        width: 44,
                        height: 44,
                        borderRadius: 'var(--ec-radius-md)',
                        background: `${levelColor}18`,
                        border: `1px solid ${levelColor}30`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 'var(--ec-font-lg)',
                    }}
                >
                    <TrophyOutlined style={{ color: levelColor }} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                        style={{
                            fontSize: isCompact ? 16 : 18,
                            fontWeight: 700,
                            color: textPrimary,
                            lineHeight: 1.2,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {formatRankLevel(mode, level)}
                    </div>
                    {score != null && (
                        <div
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                color: textMuted,
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {playerRecordLang('rank.scoreUnit', {
                                score: Number(score).toLocaleString('zh-CN'),
                            })}
                        </div>
                    )}
                </div>
            </div>

            {starProgress && (
                <div style={{ marginBottom: 12 }}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            marginBottom: 4,
                        }}
                    >
                        <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                            <StarOutlined style={{ marginRight: 4, color: '#faad14' }} />
                            {playerRecordLang('rank.starProgress')}
                        </span>
                        <span
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                color: textSecondary,
                                fontVariantNumeric: 'tabular-nums',
                            }}
                        >
                            {starProgress.current} / {starProgress.total}
                        </span>
                    </div>
                    <Progress
                        percent={starProgress.percent}
                        showInfo={false}
                        strokeColor={levelColor}
                        trailColor={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}
                        size="small"
                    />
                </div>
            )}

            {progress && (
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: isCompact
                            ? 'minmax(0, 1fr)'
                            : 'repeat(2, minmax(0, 1fr))',
                        gap: '8px 16px',
                    }}
                >
                    {progress.toNextStar != null && (
                        <MetricItem
                            label={playerRecordLang('rank.toNextStar')}
                            value={progress.toNextStar}
                            color={modeColor}
                            tp={textPrimary}
                            ts={textMuted}
                        />
                    )}
                    {progress.toNextSubLevel != null && (
                        <MetricItem
                            label={playerRecordLang('rank.toNextSubLevel')}
                            value={progress.toNextSubLevel}
                            color={modeColor}
                            tp={textPrimary}
                            ts={textMuted}
                        />
                    )}
                    {progress.toNextLevel != null && (
                        <MetricItem
                            label={playerRecordLang('rank.toNextLevel')}
                            value={progress.toNextLevel}
                            color={modeColor}
                            tp={textPrimary}
                            ts={textMuted}
                        />
                    )}
                </div>
            )}

            {rankMsg && (
                <div
                    style={{
                        marginTop: 12,
                        fontSize: 'var(--ec-font-xs)',
                        color: textMuted,
                        fontStyle: 'italic',
                    }}
                >
                    {rankMsg}
                </div>
            )}
        </div>
    );
};

interface RankProgressPanelProps {
    casualData: any | null;
    versusData: any | null;
    loading: boolean;
}

const RankProgressPanel: React.FC<RankProgressPanelProps> = ({
    casualData,
    versusData,
    loading,
}) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';

    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';
    const textMuted = isBO ? palette.textMuted : isDark ? '#6b7280' : '#8c8c8c';
    const accent = isBO ? palette.accent : token.colorPrimary;
    const border = isBO ? palette.border : isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0';
    const subtleBg = isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)';

    if (loading) {
        return (
            <DataCard
                title={
                    <>
                        <BarChartOutlined style={{ marginRight: 8, color: accent }} />
                        {playerRecordLang('rank.rankScore')}
                    </>
                }
                style={{ padding: 24 }}
            >
                <Skeleton active paragraph={{ rows: 3 }} />
            </DataCard>
        );
    }

    const hasData = casualData || versusData;
    if (!hasData) {
        return (
            <DataCard
                title={
                    <>
                        <BarChartOutlined style={{ marginRight: 8, color: accent }} />
                        {playerRecordLang('rank.rankScore')}
                    </>
                }
                style={{ padding: 24 }}
            >
                <div style={{ textAlign: 'center', padding: '24px 0', color: textMuted }}>
                    {playerRecordLang('rank.noRankData')}
                </div>
            </DataCard>
        );
    }

    return (
        <DataCard
            title={
                <>
                    <BarChartOutlined style={{ marginRight: 8, color: accent }} />
                    {playerRecordLang('rank.rankScore')}
                </>
            }
            style={{ padding: 24 }}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {versusData && (
                    <ModeCard
                        mode="versus"
                        data={versusData}
                        textPrimary={textPrimary}
                        textSecondary={textSecondary}
                        textMuted={textMuted}
                        isDark={isDark}
                        subtleBg={subtleBg}
                        border={border}
                    />
                )}
                {casualData && (
                    <ModeCard
                        mode="casual"
                        data={casualData}
                        textPrimary={textPrimary}
                        textSecondary={textSecondary}
                        textMuted={textMuted}
                        isDark={isDark}
                        subtleBg={subtleBg}
                        border={border}
                    />
                )}
            </div>
        </DataCard>
    );
};

export default RankProgressPanel;
