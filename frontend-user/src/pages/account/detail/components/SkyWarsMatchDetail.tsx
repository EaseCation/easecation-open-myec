import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { App, Drawer, Spin, Tooltip, Popover, Grid, Modal, theme } from 'antd';
import {
    QuestionCircleOutlined,
    ShareAltOutlined,
    DownloadOutlined,
    CopyOutlined,
} from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { fetchData } from '@common/axiosConfig';
import { formatGameName } from '../../../../utils/formatGameName';
import type {
    ApiResponse,
    MatchPlayerRecord,
    MatchInfo,
    MatchAnalysis,
} from '../../../../types/gameData';

type SwMatchFactors = any;
import { generateMatchShareImage, downloadShareImage } from '../../../../utils/matchShare';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import { getDisplayMapName } from '../../../../utils/formatMapName';

const { useBreakpoint } = Grid;

interface SkyWarsMatchDetailProps {
    sessionId: string;
    game?: string;
    open: boolean;
    onClose: () => void;
    initialData?: {
        match?: MatchInfo;
        playerRecords?: MatchPlayerRecord[];
        analysis?: MatchAnalysis;
    } | null;
    currentEcid?: string;
}

const FACTOR_META: Array<{ key: string; label: string; weight: string; icon: string }> = [
    {
        key: 'rankFactor',
        label: playerRecordLang('matchI18n.auto105'),
        weight: '25%',
        icon: '\ud83c\udfc6',
    },
    {
        key: 'combatFactor',
        label: playerRecordLang('matchI18n.auto2'),
        weight: '22%',
        icon: '\u2694\ufe0f',
    },
    {
        key: 'damageFactor',
        label: playerRecordLang('matchI18n.auto106'),
        weight: '18%',
        icon: '\ud83d\udca5',
    },
    {
        key: 'survivalFactor',
        label: playerRecordLang('matchI18n.auto107'),
        weight: '15%',
        icon: '\ud83d\udee1\ufe0f',
    },
    {
        key: 'resourceFactor',
        label: playerRecordLang('matchI18n.auto4'),
        weight: '10%',
        icon: '\ud83c\udf7b',
    },
    {
        key: 'specialFactor',
        label: playerRecordLang('matchI18n.auto108'),
        weight: '10%',
        icon: '\u2728',
    },
];

const SkyWarsMatchDetail: React.FC<SkyWarsMatchDetailProps> = ({
    sessionId,
    game,
    open,
    onClose,
    initialData,
    currentEcid,
}) => {
    const { isDark } = useTheme();
    const { token } = theme.useToken();
    const { message: messageApi } = App.useApp();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const textPrimary = isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isDark ? '#9ca3af' : '#595959';
    const textMuted = isDark ? '#6b7280' : '#8c8c8c';
    const cardBg = isDark ? '#15191f' : '#fff';
    const borderColor = isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0';
    const subtleBg = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.01)';

    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<any>(initialData ?? null);
    const [shareImage, setShareImage] = useState<string>('');
    const [shareLoading, setShareLoading] = useState(false);
    const [shareModalOpen, setShareModalOpen] = useState(false);

    useEffect(() => {
        if (!open || !sessionId) return;
        // Reuse only backend-derived payloads; otherwise fetch from the backend.
        if (initialData?.analysis) {
            setData(initialData);
            return;
        }
        // Otherwise try fetching from API (may fail for SkyWars)
        setLoading(true);
        fetchData<ApiResponse<any>>({
            url: '/ec/gamedata/match-detail',
            method: 'GET',
            data: { ecid: currentEcid, sessionId, game: game || 'sw' },
        })
            .then(result => {
                if (result.EPF_code === 200 && result.data) {
                    setData(result.data);
                } else if (initialData) {
                    // API returned nothing, fall back to initialData
                    setData(initialData);
                }
            })
            .catch(() => {
                // API failed, fall back to initialData
                setData(initialData ?? null);
            })
            .finally(() => setLoading(false));
    }, [open, sessionId, game, currentEcid]);

    const myRecord = useMemo(() => {
        if (!data) return null;
        const records: MatchPlayerRecord[] = data.playerRecords ?? data.players ?? [];
        if (!currentEcid) return records[0] ?? null;
        return (
            records.find((r: MatchPlayerRecord) => (r.ecid ?? r.ecId) === currentEcid) ??
            records[0] ??
            null
        );
    }, [data, currentEcid]);

    const matchInfo: MatchInfo | null = data?.match ?? null;

    const analysis: MatchAnalysis | null =
        data?.analysis?.game === 'skywars' ? data.analysis : null;

    const factors = useMemo<SwMatchFactors | null>(() => analysis?.factors ?? null, [analysis]);

    const handleShare = useCallback(async () => {
        if (!factors) return;
        setShareLoading(true);
        try {
            const dataUrl = await generateMatchShareImage({
                game: 'skywars',
                factors,
                playerName: myRecord?.playerAlias || myRecord?.ecid,
                mapName: getDisplayMapName(matchInfo),
                gameMode: matchInfo?.gameMode,
                gameType: matchInfo?.gameType || game,
                ecid: currentEcid,
                sessionId,
                totalPlayers: matchInfo?.totalPlayers,
                startTime: matchInfo?.startTime,
            });
            setShareImage(dataUrl);
            setShareModalOpen(true);
        } catch {
            messageApi.error(playerRecordLang('matchI18n.auto7'));
        } finally {
            setShareLoading(false);
        }
    }, [factors, myRecord, matchInfo]);

    const handleDownload = useCallback(() => {
        if (!shareImage) return;
        downloadShareImage(shareImage, `skywars-match-${sessionId}.png`);
        messageApi.success(playerRecordLang('matchI18n.auto8'));
    }, [shareImage, sessionId]);

    const handleCopyImage = useCallback(async () => {
        if (!shareImage) return;
        try {
            const resp = await fetch(shareImage);
            const blob = await resp.blob();
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            messageApi.success(playerRecordLang('matchI18n.auto9'));
        } catch {
            messageApi.error(playerRecordLang('matchI18n.auto10'));
        }
    }, [shareImage]);

    const playStyle = useMemo(() => analysis?.playStyle ?? null, [analysis]);

    const ratingColor = factors?.ratingColor ?? textMuted;

    const STYLE_LABELS: Record<string, string> = {
        rusher: playerRecordLang('matchI18n.auto110'),
        fighter: playerRecordLang('matchI18n.auto111'),
        survivor: playerRecordLang('matchI18n.auto112'),
        camper: playerRecordLang('matchI18n.auto109'),
    };

    return (
        <>
            <Drawer
                title={
                    <span style={{ fontSize: 'var(--ec-font-md)', fontWeight: 600 }}>
                        {matchInfo
                            ? `${formatGameName(matchInfo.gameType || game || 'sw')} - ${factors?.modeLabel ?? matchInfo.gameMode ?? ''}`
                            : playerRecordLang('matchI18n.auto44')}
                    </span>
                }
                open={open}
                onClose={onClose}
                extra={
                    factors && (
                        <Tooltip title={playerRecordLang('matchI18n.auto45')}>
                            <ShareAltOutlined
                                style={{
                                    fontSize: 'var(--ec-font-lg)',
                                    cursor: 'pointer',
                                    color: '#6366f1',
                                }}
                                onClick={handleShare}
                                spin={shareLoading}
                            />
                        </Tooltip>
                    )
                }
                width={isMobile ? '100%' : 520}
                placement="right"
                styles={{
                    body: {
                        padding: isMobile ? '12px' : '16px 20px',
                        background: isDark ? '#0b0d10' : '#f5f5f5',
                    },
                }}
            >
                {loading ? (
                    <div style={{ textAlign: 'center', padding: 60 }}>
                        <Spin />
                    </div>
                ) : !data || !factors ? (
                    <div style={{ textAlign: 'center', padding: 60, color: textMuted }}>
                        {playerRecordLang('matchI18n.auto46')}
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {/* Match header */}
                        <div
                            style={{
                                background: cardBg,
                                borderRadius: 10,
                                padding: '14px 16px',
                                border: `1px solid ${borderColor}`,
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: 8,
                                }}
                            >
                                {getDisplayMapName(matchInfo) && (
                                    <span
                                        style={{
                                            fontSize: 'var(--ec-font-xs)',
                                            color: textSecondary,
                                        }}
                                    >
                                        {playerRecordLang('matchI18n.auto47')}:{' '}
                                        {getDisplayMapName(matchInfo)}
                                    </span>
                                )}
                                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                                    {factors.totalPlayers + playerRecordLang('matchI18n.auto113')} |{' '}
                                    {factors.modeLabel}
                                </span>
                            </div>
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    {factors.isWin ? (
                                        <span
                                            style={{
                                                fontSize: 'var(--ec-font-sm)',
                                                fontWeight: 700,
                                                color: '#52c41a',
                                                background: 'rgba(82,196,26,0.12)',
                                                padding: '3px 14px',
                                                borderRadius: 6,
                                            }}
                                        >
                                            {playerRecordLang('matchI18n.auto49')}
                                        </span>
                                    ) : (
                                        <span
                                            style={{
                                                fontSize: 'var(--ec-font-sm)',
                                                fontWeight: 600,
                                                color: textMuted,
                                                background: subtleBg,
                                                padding: '3px 14px',
                                                borderRadius: 6,
                                                border: `1px solid ${borderColor}`,
                                            }}
                                        >
                                            {playerRecordLang('matchI18n.auto50')}
                                        </span>
                                    )}
                                    {factors.rank > 0 && (
                                        <span
                                            style={{
                                                fontSize: 'var(--ec-font-sm)',
                                                fontWeight: 600,
                                                color: textPrimary,
                                            }}
                                        >
                                            {playerRecordLang('matchI18n.auto114')} {factors.rank}{' '}
                                            {playerRecordLang('matchI18n.auto115')}
                                        </span>
                                    )}
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div
                                        style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}
                                    >
                                        {matchInfo?.startTime
                                            ? new Date(matchInfo.startTime).toLocaleString(
                                                  'zh-CN',
                                                  {
                                                      month: '2-digit',
                                                      day: '2-digit',
                                                      hour: '2-digit',
                                                      minute: '2-digit',
                                                  }
                                              )
                                            : ''}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Rating card */}
                        <div
                            style={{
                                background: cardBg,
                                borderRadius: 10,
                                padding: '20px 16px',
                                border: `1px solid ${borderColor}`,
                                textAlign: 'center',
                            }}
                        >
                            <div
                                style={{
                                    fontSize: 'var(--ec-font-xs)',
                                    color: textMuted,
                                    marginBottom: 4,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 4,
                                }}
                            >
                                {playerRecordLang('matchI18n.auto51')}
                                <Popover
                                    content={
                                        <div
                                            style={{
                                                maxWidth: 260,
                                                fontSize: 'var(--ec-font-xs)',
                                                lineHeight: 1.6,
                                                color: textMuted,
                                            }}
                                        >
                                            {playerRecordLang('matchI18n.auto116')}
                                        </div>
                                    }
                                    trigger="click"
                                    placement="bottom"
                                    overlayStyle={{ zIndex: 'var(--ec-z-popover)' }}
                                >
                                    <QuestionCircleOutlined
                                        style={{ fontSize: 10, cursor: 'help' }}
                                    />
                                </Popover>
                            </div>
                            <div
                                style={{
                                    fontSize: 36,
                                    fontWeight: 800,
                                    fontVariantNumeric: 'tabular-nums',
                                    color: ratingColor,
                                    lineHeight: 1.1,
                                }}
                            >
                                {factors.rating.toFixed(2)}
                            </div>
                            <div style={{ fontSize: 10, color: textMuted, marginTop: 6 }}>
                                {factors.ratingLabel}
                            </div>
                            {factors.penaltyFactor < 1.0 && (
                                <div style={{ fontSize: 10, color: '#ff4d4f', marginTop: 4 }}>
                                    {factors.afk
                                        ? playerRecordLang('matchI18n.auto119')
                                        : factors.escaped
                                          ? playerRecordLang('matchI18n.auto118')
                                          : playerRecordLang('matchI18n.auto117')}
                                </div>
                            )}
                        </div>

                        {/* Factor breakdown grid */}
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
                                gap: 10,
                            }}
                        >
                            {FACTOR_META.map(({ key, label, weight, icon }) => {
                                const val = factors[key] as number;
                                const color = factors.factorColors?.[key] ?? ratingColor;
                                return (
                                    <div
                                        key={key}
                                        style={{
                                            background: cardBg,
                                            borderRadius: 8,
                                            padding: '12px 10px',
                                            border: `1px solid ${borderColor}`,
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: 4,
                                        }}
                                    >
                                        <span style={{ fontSize: 'var(--ec-font-md)' }}>
                                            {icon}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: 'var(--ec-font-xs)',
                                                color: textMuted,
                                            }}
                                        >
                                            {label}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: 'var(--ec-font-lg)',
                                                fontWeight: 700,
                                                fontVariantNumeric: 'tabular-nums',
                                                color,
                                            }}
                                        >
                                            {val.toFixed(2)}
                                        </span>
                                        <span style={{ fontSize: 9, color: textMuted }}>
                                            {weight}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: 9,
                                                color,
                                                background: `${color}14`,
                                                padding: '1px 6px',
                                                borderRadius: 3,
                                            }}
                                        >
                                            {factors.factorLabels?.[key] ?? ''}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Key stats row */}
                        <div
                            style={{
                                background: cardBg,
                                borderRadius: 10,
                                padding: '14px 16px',
                                border: `1px solid ${borderColor}`,
                            }}
                        >
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(4, 1fr)',
                                    gap: 12,
                                    textAlign: 'center',
                                }}
                            >
                                <div>
                                    <div
                                        style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}
                                    >
                                        {playerRecordLang('matchI18n.auto53')}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 'var(--ec-font-lg)',
                                            fontWeight: 700,
                                            color: '#f5222d',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.kills}
                                    </div>
                                </div>
                                <div>
                                    <div
                                        style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}
                                    >
                                        {playerRecordLang('matchI18n.auto54')}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 'var(--ec-font-lg)',
                                            fontWeight: 700,
                                            color: textSecondary,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.deaths}
                                    </div>
                                </div>
                                <div>
                                    <div
                                        style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}
                                    >
                                        KDA
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 'var(--ec-font-lg)',
                                            fontWeight: 700,
                                            color: '#1890ff',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.kda.toFixed(2)}
                                    </div>
                                </div>
                                <div>
                                    <div
                                        style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}
                                    >
                                        {playerRecordLang('matchI18n.auto120')}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: 'var(--ec-font-lg)',
                                            fontWeight: 700,
                                            color: '#fa8c16',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.damageDealt}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Data summary */}
                        <div
                            style={{
                                background: cardBg,
                                borderRadius: 10,
                                padding: '14px 16px',
                                border: `1px solid ${borderColor}`,
                            }}
                        >
                            <div
                                style={{
                                    fontSize: 'var(--ec-font-sm)',
                                    fontWeight: 600,
                                    color: textPrimary,
                                    marginBottom: 10,
                                }}
                            >
                                {playerRecordLang('matchI18n.auto56')}
                            </div>
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, 1fr)',
                                    gap: '6px 16px',
                                    fontSize: 'var(--ec-font-xs)',
                                }}
                            >
                                <div>
                                    <span style={{ color: textMuted }}>
                                        {playerRecordLang('matchI18n.auto121')}
                                    </span>
                                    <span
                                        style={{
                                            color: textPrimary,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.damageTaken}
                                    </span>
                                </div>
                                <div>
                                    <span style={{ color: textMuted }}>
                                        {playerRecordLang('matchI18n.auto58')}
                                    </span>
                                    <span
                                        style={{
                                            color: textPrimary,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.liveMinutes}
                                        {playerRecordLang('matchI18n.auto59')}
                                    </span>
                                </div>
                                <div>
                                    <span style={{ color: textMuted }}>
                                        {playerRecordLang('matchI18n.auto122')}
                                    </span>
                                    <span
                                        style={{
                                            color: textPrimary,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.chestsOpened}
                                    </span>
                                </div>
                                <div>
                                    <span style={{ color: textMuted }}>
                                        {playerRecordLang('matchI18n.auto123')}
                                    </span>
                                    <span
                                        style={{
                                            color: textPrimary,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {factors.maxStreak}
                                    </span>
                                </div>
                                {factors.firstBlood && (
                                    <div style={{ color: '#f5222d' }}>
                                        {playerRecordLang('matchI18n.auto124')}
                                    </div>
                                )}
                                {factors.survivalRatio !== null && (
                                    <div>
                                        <span style={{ color: textMuted }}>
                                            {playerRecordLang('matchI18n.auto125')}
                                        </span>
                                        <span
                                            style={{
                                                color: textPrimary,
                                                fontVariantNumeric: 'tabular-nums',
                                            }}
                                        >
                                            {(factors.survivalRatio * 100).toFixed(0)}%
                                        </span>
                                    </div>
                                )}
                                {factors.usedGoldenAxe && (
                                    <div style={{ color: '#faad14' }}>
                                        {playerRecordLang('matchI18n.auto126')}
                                    </div>
                                )}
                                {factors.usedTotem && (
                                    <div style={{ color: '#52c41a' }}>
                                        {playerRecordLang('matchI18n.auto127')}
                                    </div>
                                )}
                                {factors.ateGoldenApple && (
                                    <div style={{ color: '#faad14' }}>
                                        {playerRecordLang('matchI18n.auto128')}
                                    </div>
                                )}
                                {factors.killedByVoid && (
                                    <div style={{ color: '#ff4d4f' }}>
                                        {playerRecordLang('matchI18n.auto129')}
                                    </div>
                                )}
                                {factors.selfIntoVoid && (
                                    <div style={{ color: '#ff4d4f' }}>
                                        {playerRecordLang('matchI18n.auto130')}
                                    </div>
                                )}
                                {factors.placedInvisibleBlock && (
                                    <div style={{ color: '#722ed1' }}>
                                        {playerRecordLang('matchI18n.auto131')}
                                    </div>
                                )}
                                {factors.escaped && (
                                    <div style={{ color: '#ff4d4f' }}>
                                        {playerRecordLang('matchI18n.auto118')}
                                    </div>
                                )}
                                {factors.afk && (
                                    <div style={{ color: '#ff4d4f' }}>
                                        {playerRecordLang('matchI18n.auto119')}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Playstyle */}
                        {playStyle && (
                            <div
                                style={{
                                    background: cardBg,
                                    borderRadius: 10,
                                    padding: '14px 16px',
                                    border: `1px solid ${borderColor}`,
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: 'var(--ec-font-sm)',
                                        fontWeight: 600,
                                        color: textPrimary,
                                        marginBottom: 10,
                                    }}
                                >
                                    {playerRecordLang('matchI18n.auto66')}
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 10,
                                        marginBottom: 10,
                                    }}
                                >
                                    <span
                                        style={{
                                            fontSize: 'var(--ec-font-sm)',
                                            fontWeight: 600,
                                            color: token.colorPrimary,
                                            background: `color-mix(in srgb, ${token.colorPrimary} 12%, transparent)`,
                                            padding: '4px 12px',
                                            borderRadius: 6,
                                            border: `1px solid color-mix(in srgb, ${token.colorPrimary} 30%, transparent)`,
                                        }}
                                    >
                                        {playStyle.mainStyle}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                    {Object.entries(playStyle.styleScores)
                                        .filter(([, v]) => v > 0)
                                        .sort((a, b) => b[1] - a[1])
                                        .map(([style, score]) => (
                                            <span
                                                key={style}
                                                style={{
                                                    fontSize: 'var(--ec-font-xs)',
                                                    color: textSecondary,
                                                    background: subtleBg,
                                                    padding: '3px 10px',
                                                    borderRadius: 999,
                                                    border: `1px solid ${borderColor}`,
                                                }}
                                            >
                                                {STYLE_LABELS[style] ?? style}: {Math.round(score)}
                                            </span>
                                        ))}
                                </div>
                            </div>
                        )}

                        {/* Rating footnote */}
                        <div
                            style={{
                                fontSize: 10,
                                color: textMuted,
                                textAlign: 'center',
                                padding: '8px 0',
                                lineHeight: 1.5,
                            }}
                        >
                            {playerRecordLang('matchI18n.auto69')}
                        </div>
                    </div>
                )}
                {/* Share Preview Modal */}
                <Modal
                    open={shareModalOpen}
                    title={playerRecordLang('matchI18n.auto70')}
                    onCancel={() => setShareModalOpen(false)}
                    footer={null}
                    width={800}
                    centered
                    styles={{
                        body: { maxHeight: '80vh', overflowY: 'auto', padding: '16px 24px 24px' },
                    }}
                >
                    {shareImage && (
                        <div style={{ textAlign: 'center' }}>
                            <img
                                src={shareImage}
                                alt="share"
                                style={{
                                    width: '100%',
                                    maxWidth: 780,
                                    borderRadius: 12,
                                    marginBottom: 20,
                                    boxShadow: '0 4px 24px rgba(0,0,0,0.18)',
                                }}
                            />
                            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                                <button
                                    onClick={handleDownload}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        padding: '8px 20px',
                                        borderRadius: 8,
                                        border: isDark
                                            ? '1px solid rgba(255,255,255,0.12)'
                                            : '1px solid #e2e8f0',
                                        background: isDark ? 'rgba(255,255,255,0.06)' : '#fff',
                                        color: isDark ? '#e2e8f0' : undefined,
                                        cursor: 'pointer',
                                        fontSize: 'var(--ec-font-sm)',
                                    }}
                                >
                                    <DownloadOutlined /> {playerRecordLang('matchI18n.saveImg')}
                                </button>
                                <button
                                    onClick={handleCopyImage}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        padding: '8px 20px',
                                        borderRadius: 8,
                                        border: 'none',
                                        background: '#6366f1',
                                        color: '#fff',
                                        cursor: 'pointer',
                                        fontSize: 'var(--ec-font-sm)',
                                    }}
                                >
                                    <CopyOutlined /> {playerRecordLang('matchI18n.copyImg')}
                                </button>
                            </div>
                        </div>
                    )}
                </Modal>{' '}
            </Drawer>
        </>
    );
};

export default SkyWarsMatchDetail;
