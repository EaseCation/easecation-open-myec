import { App, Breadcrumb, Button, Empty, Segmented, Spin } from 'antd';
import type { MessageInstance } from 'antd/es/message/interface';
import {
    DownloadOutlined,
    PictureOutlined,
    ReloadOutlined,
    ShareAltOutlined,
} from '@ant-design/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties, WheelEvent } from 'react';
import { Link } from 'react-router';
import { PublicScoreTopEntry, PublicScoreTopFullData } from '@ecuc/shared/types/player.types';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { BACKEND_DOMAIN } from '@common/global';
import ErrorDisplay from '../../components/ErrorDisplay';
import {
    getScoreTopDeadlineLabel,
    getScoreTopGameLabel,
    getScoreTopTypeLabel,
} from '../../utils/scoreTopLabels';
import './PublicScoreTop.css';

type ApiResponse<T> = { EPF_code?: number; data?: T };

const EMPTY_SCORE_TOP_ENTRIES: PublicScoreTopEntry[] = [];

const getAvatarUrl = (ecid: string, size = 64) =>
    `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=${size}`;

const fetchDisplayNameEcids = async (names: string[]): Promise<Record<string, string>> => {
    const uniqueNames = Array.from(new Set(names.map(name => name.trim()).filter(Boolean)));
    const result: Record<string, string> = {};
    for (let index = 0; index < uniqueNames.length; index += 40) {
        const batch = uniqueNames.slice(index, index + 40);
        const response = await fetchData<ApiResponse<Record<string, string>>>({
            url: '/ec/gamedata/display-name-ecids',
            method: 'GET',
            data: { names: batch.join(',') },
        });
        if (response.EPF_code === 200) Object.assign(result, response.data ?? {});
    }
    return result;
};

type RankingCardData = {
    key: string;
    game: string;
    gameKey: string;
    type: string;
    typeKey: string;
    deadlineType: string;
    pc: boolean;
    data: PublicScoreTopEntry[];
};

type TabOption = {
    key: string;
    label: string;
    meta?: string;
};

const normalizeGameKey = (game: string): string => game.replace(/-/g, '_');

const normalizeTypeKey = (type: string): string => type.replace(/^PC-/, '');

const formatToken = (value: string): string =>
    value
        .replace(/^PC-/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, char => char.toUpperCase());

const formatScore = (score: number): string => Number(score).toLocaleString('zh-CN');

const getTrustedEntryEcid = (entry: PublicScoreTopEntry): string => {
    const extended = entry as PublicScoreTopEntry & {
        ecid?: string;
        ecId?: string;
        internationalEcid?: string;
        targetEcid?: string;
        sourceEcid?: string;
    };
    return (
        extended.ecid ||
        extended.ecId ||
        extended.internationalEcid ||
        extended.targetEcid ||
        extended.sourceEcid ||
        ''
    );
};

const loadCanvasImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const drawText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number
) => {
    let value = text;
    while (ctx.measureText(value).width > maxWidth && value.length > 1) {
        value = value.slice(0, -2) + '...';
    }
    ctx.fillText(value, x, y);
};

const drawSnapshotPanel = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius = 16
) => {
    const safeRadius = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + safeRadius, y);
    ctx.lineTo(x + width - safeRadius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius);
    ctx.lineTo(x + width, y + height - safeRadius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height);
    ctx.lineTo(x + safeRadius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius);
    ctx.lineTo(x, y + safeRadius);
    ctx.quadraticCurveTo(x, y, x + safeRadius, y);
    ctx.closePath();
};

const handleHorizontalWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    event.currentTarget.scrollLeft += event.deltaY;
};

const RankingHero = ({
    loading,
    lastUpdated,
    totalCards,
    onRefresh,
}: {
    loading: boolean;
    lastUpdated: Date | null;
    totalCards: number;
    onRefresh: () => void;
}) => (
    <section className="ranking-hero">
        <div className="ranking-hero__copy">
            <h1>{gLang('scoreTop.title')}</h1>
            <div className="ranking-hero__stats" aria-label="ranking stats">
                <span>{totalCards} BOARDS ONLINE</span>
                <span>LIVE RANKING</span>
            </div>
        </div>

        <div className="ranking-hero__actions">
            <div className="ranking-update-card">
                <span>{gLang('scoreTop.latestUpdate')}</span>
                <strong>
                    {lastUpdated
                        ? lastUpdated.toLocaleTimeString('zh-CN', {
                              hour: '2-digit',
                              minute: '2-digit',
                          })
                        : '--:--'}
                </strong>
            </div>
            <Button
                icon={<ReloadOutlined />}
                loading={loading}
                onClick={onRefresh}
                className="ranking-refresh-button"
            >
                {gLang('scoreTop.refresh')}
            </Button>
        </div>
    </section>
);

const RankingTabs = ({
    gameOptions,
    typeOptions,
    activeGame,
    activeType,
    pc,
    onGameChange,
    onTypeChange,
    onPlatformChange,
}: {
    gameOptions: TabOption[];
    typeOptions: TabOption[];
    activeGame: string;
    activeType: string;
    pc: boolean;
    onGameChange: (key: string) => void;
    onTypeChange: (key: string) => void;
    onPlatformChange: (pc: boolean) => void;
}) => (
    <section className="ranking-filter-panel">
        <div className="ranking-filter-panel__header">
            <div>
                <span className="ranking-filter-panel__label">FILTER MATRIX</span>
                <strong>{gLang('scoreTop.filterTitle')}</strong>
            </div>
            <Segmented<string>
                options={[
                    { value: 'PE', label: gLang('scoreTop.platform.pe') },
                    { value: 'PC', label: gLang('scoreTop.platform.pc') },
                ]}
                value={pc ? 'PC' : 'PE'}
                onChange={value => onPlatformChange(value === 'PC')}
                className="ranking-platform-switch"
            />
        </div>

        <div
            className="ranking-tab-rail"
            role="tablist"
            aria-label="main ranking games"
            onWheel={handleHorizontalWheel}
        >
            {gameOptions.map(option => (
                <button
                    key={option.key}
                    className={`ranking-tab ${activeGame === option.key ? 'is-active' : ''}`}
                    onClick={() => onGameChange(option.key)}
                    type="button"
                    title={option.label}
                >
                    <span>{option.label}</span>
                    {option.meta && <em>{option.meta}</em>}
                </button>
            ))}
        </div>

        <div
            className="ranking-tab-rail ranking-tab-rail--sub"
            role="tablist"
            aria-label="ranking modes"
            onWheel={handleHorizontalWheel}
        >
            {typeOptions.map(option => (
                <button
                    key={option.key}
                    className={`ranking-tab ranking-tab--sub ${activeType === option.key ? 'is-active' : ''}`}
                    onClick={() => onTypeChange(option.key)}
                    type="button"
                    title={option.label}
                >
                    <span>{option.label}</span>
                </button>
            ))}
        </div>
    </section>
);

const RankingBadge = ({ deadlineType }: { deadlineType: string }) => {
    const normalized = deadlineType.toLowerCase();
    const badgeClass = normalized.includes('week')
        ? 'weekly'
        : normalized.includes('month')
          ? 'monthly'
          : normalized.includes('year')
            ? 'yearly'
            : normalized.includes('forever') || normalized.includes('total')
              ? 'total'
              : 'daily';

    return (
        <span className={`ranking-badge ranking-badge--${badgeClass}`}>
            {getScoreTopDeadlineLabel(deadlineType)}
        </span>
    );
};

const PlayerAvatar = ({
    entry,
    resolvedEcids,
    featured = false,
}: {
    entry: PublicScoreTopEntry;
    resolvedEcids: Record<string, string>;
    featured?: boolean;
}) => {
    const [failed, setFailed] = useState(false);
    const identity = getTrustedEntryEcid(entry) || resolvedEcids[entry.name] || '';
    const initial = entry.name.trim().charAt(0).toUpperCase() || '#';

    useEffect(() => {
        setFailed(false);
    }, [identity]);

    if (failed || !identity) {
        return (
            <span className={`ranking-avatar ${featured ? 'ranking-avatar--featured' : ''}`}>
                {initial}
            </span>
        );
    }

    return (
        <span className={`ranking-avatar ${featured ? 'ranking-avatar--featured' : ''}`}>
            <img
                src={getAvatarUrl(identity, featured ? 96 : 64)}
                alt={entry.name}
                loading="lazy"
                onError={() => setFailed(true)}
            />
        </span>
    );
};

const RankingRow = ({
    entry,
    resolvedEcids,
}: {
    entry: PublicScoreTopEntry;
    resolvedEcids: Record<string, string>;
}) => {
    const rankClass = entry.rank <= 3 ? `ranking-row--top-${entry.rank}` : '';

    return (
        <li className={`ranking-row ${rankClass}`}>
            <span className="ranking-row__rank">#{entry.rank}</span>
            <PlayerAvatar entry={entry} resolvedEcids={resolvedEcids} />
            <span className="ranking-row__player" title={entry.name}>
                {entry.name}
            </span>
            <strong className="ranking-row__score">{formatScore(entry.score)}</strong>
        </li>
    );
};

const RankingCard = ({
    card,
    resolvedEcids,
    messageApi,
}: {
    card: RankingCardData;
    resolvedEcids: Record<string, string>;
    messageApi: MessageInstance;
}) => {
    const [shareImage, setShareImage] = useState('');
    const [isGeneratingShare, setIsGeneratingShare] = useState(false);
    const entries = card.data ?? EMPTY_SCORE_TOP_ENTRIES;
    const topPlayer = entries[0];
    const listEntries = entries.slice(1);
    const visibleEntries = listEntries;
    const gameLabel = getScoreTopGameLabel(card.gameKey);
    const typeLabel = getScoreTopTypeLabel(card.gameKey, card.typeKey);
    const title = typeLabel ? `${gameLabel} · ${typeLabel}` : gameLabel;
    const subtitle = `${formatToken(card.game)}${card.pc ? ' PC' : ''}${card.typeKey ? ` / ${formatToken(card.typeKey)}` : ''}`;
    const generatedAt = () =>
        new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });

    const generateShareSnapshot = useCallback(async () => {
        if (isGeneratingShare) return;
        setIsGeneratingShare(true);
        try {
            const snapshotEntries = entries.slice(0, 20);
            const missingNames = snapshotEntries
                .filter(entry => !getTrustedEntryEcid(entry) && !resolvedEcids[entry.name])
                .map(entry => entry.name.trim())
                .filter(Boolean);
            const snapshotResolvedEcids =
                missingNames.length > 0 ? await fetchDisplayNameEcids(missingNames) : {};
            const getSnapshotEcid = (entry: PublicScoreTopEntry) =>
                getTrustedEntryEcid(entry) ||
                resolvedEcids[entry.name] ||
                snapshotResolvedEcids[entry.name] ||
                '';

            const width = 1080;
            const height = 1920;
            const scale = 2;
            const canvas = document.createElement('canvas');
            canvas.width = width * scale;
            canvas.height = height * scale;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas unavailable');
            ctx.scale(scale, scale);

            const bg = ctx.createLinearGradient(0, 0, width, height);
            bg.addColorStop(0, '#09090b');
            bg.addColorStop(0.45, '#161014');
            bg.addColorStop(1, '#240d08');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, width, height);

            ctx.strokeStyle = 'rgba(255,255,255,0.03)';
            ctx.lineWidth = 1;
            for (let x = 0; x <= width; x += 56) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();
            }
            for (let y = 0; y <= height; y += 56) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
                ctx.stroke();
            }

            const glow = ctx.createLinearGradient(0, 0, width, 0);
            glow.addColorStop(0, 'rgba(255,70,85,0.22)');
            glow.addColorStop(0.62, 'rgba(255,138,0,0.08)');
            glow.addColorStop(1, 'rgba(255,138,0,0.02)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, width, 230);

            drawSnapshotPanel(ctx, 64, 72, 952, 1776, 24);
            ctx.fillStyle = 'rgba(16,16,18,0.94)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,70,85,0.3)';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 48px sans-serif';
            drawText(ctx, title, 104, 158, 650);
            ctx.fillStyle = 'rgba(255,255,255,0.58)';
            ctx.font = '800 20px sans-serif';
            drawText(ctx, subtitle.toUpperCase(), 104, 196, 620);

            ctx.fillStyle = 'rgba(255,70,85,0.12)';
            drawSnapshotPanel(ctx, 756, 112, 206, 88, 12);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,70,85,0.46)';
            ctx.stroke();
            ctx.fillStyle = '#ff4655';
            ctx.font = '900 22px sans-serif';
            ctx.fillText(getScoreTopDeadlineLabel(card.deadlineType), 792, 150);
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.font = '800 18px sans-serif';
            ctx.fillText(generatedAt(), 792, 180);

            if (topPlayer) {
                drawSnapshotPanel(ctx, 104, 286, 872, 132, 16);
                ctx.fillStyle = 'rgba(255,200,87,0.1)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,200,87,0.32)';
                ctx.stroke();
                ctx.fillStyle = '#ffc857';
                ctx.font = '950 34px sans-serif';
                ctx.fillText('#1', 134, 366);

                const topEcid = getSnapshotEcid(topPlayer);
                if (topEcid) {
                    try {
                        const avatar = await loadCanvasImage(getAvatarUrl(topEcid, 96));
                        ctx.drawImage(avatar, 214, 318, 68, 68);
                    } catch {
                        ctx.fillStyle = 'rgba(255,138,0,0.18)';
                        ctx.fillRect(214, 318, 68, 68);
                    }
                }
                if (!topEcid) {
                    ctx.fillStyle = 'rgba(255,138,0,0.18)';
                    ctx.fillRect(214, 318, 68, 68);
                    ctx.fillStyle = '#fff5cf';
                    ctx.font = '900 28px sans-serif';
                    ctx.fillText(topPlayer.name.trim().charAt(0).toUpperCase() || '#', 238, 362);
                }

                ctx.fillStyle = '#fff5cf';
                ctx.font = '900 34px sans-serif';
                drawText(ctx, topPlayer.name, 320, 350, 390);
                ctx.fillStyle = 'rgba(255,245,207,0.56)';
                ctx.font = '800 18px sans-serif';
                ctx.fillText(gLang('scoreTop.leaderLabel'), 320, 380);
                ctx.fillStyle = '#ffc857';
                ctx.font = '950 42px sans-serif';
                ctx.textAlign = 'right';
                ctx.fillText(formatScore(topPlayer.score), 930, 366);
                ctx.textAlign = 'left';
            }

            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.font = '900 18px sans-serif';
            ctx.fillText(gLang('scoreTop.snapshotRankLabel'), 122, 474);
            ctx.fillText(gLang('scoreTop.snapshotPlayerLabel'), 248, 474);
            ctx.textAlign = 'right';
            ctx.fillText(gLang('scoreTop.snapshotScoreLabel'), 934, 474);
            ctx.textAlign = 'left';

            const rows = snapshotEntries;
            for (const [index, entry] of rows.entries()) {
                const y = 518 + index * 58;
                ctx.fillStyle =
                    index % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.022)';
                drawSnapshotPanel(ctx, 104, y - 34, 872, 46, 8);
                ctx.fill();
                ctx.fillStyle =
                    entry.rank === 1
                        ? '#ffc857'
                        : entry.rank === 2
                          ? '#e7c988'
                          : entry.rank === 3
                            ? '#7c8cff'
                            : 'rgba(255,255,255,0.46)';
                ctx.font = '900 20px sans-serif';
                ctx.fillText(`#${entry.rank}`, 122, y);

                const rowEcid = getSnapshotEcid(entry);
                ctx.fillStyle = 'rgba(255,138,0,0.16)';
                ctx.fillRect(204, y - 27, 34, 34);
                if (rowEcid) {
                    try {
                        const avatar = await loadCanvasImage(getAvatarUrl(rowEcid, 64));
                        ctx.drawImage(avatar, 204, y - 27, 34, 34);
                    } catch {
                        ctx.fillStyle = '#fff5cf';
                        ctx.font = '900 15px sans-serif';
                        ctx.fillText(entry.name.trim().charAt(0).toUpperCase() || '#', 216, y - 5);
                    }
                } else {
                    ctx.fillStyle = '#fff5cf';
                    ctx.font = '900 15px sans-serif';
                    ctx.fillText(entry.name.trim().charAt(0).toUpperCase() || '#', 216, y - 5);
                }

                ctx.fillStyle = '#f5f5f5';
                ctx.font = '850 23px sans-serif';
                drawText(ctx, entry.name, 258, y, 500);
                ctx.fillStyle = '#ffffff';
                ctx.font = '900 23px sans-serif';
                ctx.textAlign = 'right';
                ctx.fillText(formatScore(entry.score), 934, y);
                ctx.textAlign = 'left';
            }

            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '800 20px sans-serif';
            ctx.fillText(gLang('scoreTop.snapshotFooter'), 104, 1788);
            ctx.fillStyle = '#ff4655';
            ctx.fillRect(104, 1810, 320, 5);
            ctx.fillStyle = '#ff8a00';
            ctx.fillRect(424, 1810, 160, 5);

            const image = canvas.toDataURL('image/png');
            setShareImage(image);
            messageApi.success(gLang('scoreTop.snapshotGenerated'));
        } catch (error) {
            console.error('Failed to generate ranking snapshot:', error);
            messageApi.error(gLang('scoreTop.snapshotFailed'));
        } finally {
            setIsGeneratingShare(false);
        }
    }, [
        card.deadlineType,
        entries,
        isGeneratingShare,
        messageApi,
        resolvedEcids,
        subtitle,
        title,
        topPlayer,
    ]);

    const downloadShareSnapshot = useCallback(() => {
        if (!shareImage) {
            messageApi.info(gLang('scoreTop.snapshotFirst'));
            return;
        }
        const link = document.createElement('a');
        link.href = shareImage;
        link.download = `EaseCation-ranking-${card.gameKey}-${card.typeKey}-${card.deadlineType}.png`;
        link.click();
    }, [card.deadlineType, card.gameKey, card.typeKey, messageApi, shareImage]);

    const shareSnapshot = useCallback(async () => {
        if (!shareImage) {
            messageApi.info(gLang('scoreTop.snapshotFirst'));
            return;
        }
        try {
            const blob = await (await fetch(shareImage)).blob();
            const file = new File(
                [blob],
                `EaseCation-ranking-${card.gameKey}-${card.typeKey}.png`,
                { type: 'image/png' }
            );
            if (navigator.share && navigator.canShare?.({ files: [file] })) {
                await navigator.share({
                    title: `${title} ${gLang('scoreTop.snapshotTitleSuffix')}`,
                    files: [file],
                });
            } else {
                downloadShareSnapshot();
            }
        } catch {
            downloadShareSnapshot();
        }
    }, [card.gameKey, card.typeKey, downloadShareSnapshot, messageApi, shareImage, title]);

    return (
        <article className="ranking-card">
            <header className="ranking-card__header">
                <div>
                    <h3 title={title}>{title}</h3>
                    <p>{subtitle}</p>
                </div>
                <RankingBadge deadlineType={card.deadlineType} />
            </header>

            {topPlayer ? (
                <div className="ranking-top-player">
                    <span className="ranking-top-player__rank">#1</span>
                    <PlayerAvatar entry={topPlayer} resolvedEcids={resolvedEcids} featured />
                    <div className="ranking-top-player__identity">
                        <strong title={topPlayer.name}>{topPlayer.name}</strong>
                        <span>{gLang('scoreTop.leaderLabel')}</span>
                    </div>
                    <em>{formatScore(topPlayer.score)}</em>
                </div>
            ) : (
                <div className="ranking-card__empty">NO SIGNAL</div>
            )}

            {visibleEntries.length > 0 && (
                <ol className="ranking-list">
                    {visibleEntries.map(entry => (
                        <RankingRow
                            key={`${entry.rank}-${entry.name}`}
                            entry={entry}
                            resolvedEcids={resolvedEcids}
                        />
                    ))}
                </ol>
            )}

            <div className="ranking-share-panel">
                {shareImage && (
                    <img
                        className="ranking-share-preview"
                        src={shareImage}
                        alt={`${title} ${gLang('scoreTop.snapshotTitleSuffix')}`}
                    />
                )}
                <div className="ranking-share-actions">
                    <button
                        type="button"
                        onClick={generateShareSnapshot}
                        disabled={isGeneratingShare}
                    >
                        <PictureOutlined />{' '}
                        {isGeneratingShare
                            ? gLang('scoreTop.snapshotGenerating')
                            : shareImage
                              ? gLang('scoreTop.snapshotRegenerate')
                              : gLang('scoreTop.snapshotGenerate')}
                    </button>
                    <button type="button" onClick={downloadShareSnapshot} disabled={!shareImage}>
                        <DownloadOutlined /> {gLang('scoreTop.snapshotSave')}
                    </button>
                    <button type="button" onClick={shareSnapshot} disabled={!shareImage}>
                        <ShareAltOutlined /> {gLang('scoreTop.snapshotShare')}
                    </button>
                </div>
            </div>
        </article>
    );
};

const PublicScoreTop = () => {
    const { message: messageApi } = App.useApp();
    const [data, setData] = useState<PublicScoreTopFullData>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<boolean>(false);
    const [pc, setPC] = useState(false);
    const [activeGame, setActiveGame] = useState('all');
    const [activeType, setActiveType] = useState('all');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [resolvedEcids, setResolvedEcids] = useState<Record<string, string>>({});

    const onRefresh = () => {
        setLoading(true);
        setError(false);
        fetchData({
            url: '/ec/scoretop',
            method: 'GET',
            data: {},
            setData: response => {
                setData(response.data);
                setLastUpdated(new Date());
                setLoading(false);
            },
            setSpin: setLoading,
        }).catch(e => {
            console.error('Failed to fetch score top data:', e);
            setError(true);
            setLoading(false);
        });
    };

    useEffect(() => {
        onRefresh();
    }, []);

    const allCards = useMemo<RankingCardData[]>(() => {
        if (!data) return [];
        return Object.entries(data).flatMap(([game, gameData]) => {
            const gameKey = normalizeGameKey(game);
            return Object.entries(gameData).flatMap(([type, typeData]) => {
                const isPcType = type.startsWith('PC-');
                const typeKey = normalizeTypeKey(type);
                return Object.entries(typeData).map(([deadlineType, deadlineData]) => ({
                    key: `${game}-${type}-${deadlineType}`,
                    game,
                    gameKey,
                    type,
                    typeKey,
                    deadlineType,
                    pc: isPcType,
                    data: deadlineData,
                }));
            });
        });
    }, [data]);

    const platformCards = useMemo(() => allCards.filter(card => card.pc === pc), [allCards, pc]);

    const gameOptions = useMemo<TabOption[]>(() => {
        const options: TabOption[] = [
            { key: 'all', label: gLang('scoreTop.all'), meta: String(platformCards.length) },
        ];
        const grouped = new Map<string, { label: string; count: number }>();
        for (const card of platformCards) {
            const current = grouped.get(card.game) ?? {
                label: getScoreTopGameLabel(card.gameKey),
                count: 0,
            };
            current.count += 1;
            grouped.set(card.game, current);
        }
        return [
            ...options,
            ...Array.from(grouped.entries()).map(([key, value]) => ({
                key,
                label: value.label,
                meta: String(value.count),
            })),
        ];
    }, [platformCards]);

    const scopedCards = useMemo(
        () => platformCards.filter(card => activeGame === 'all' || card.game === activeGame),
        [platformCards, activeGame]
    );

    const typeOptions = useMemo<TabOption[]>(() => {
        const grouped = new Map<string, { label: string; count: number }>();
        for (const card of scopedCards) {
            const current = grouped.get(card.typeKey) ?? {
                label: getScoreTopTypeLabel(card.gameKey, card.typeKey),
                count: 0,
            };
            current.count += 1;
            grouped.set(card.typeKey, current);
        }
        return [
            { key: 'all', label: gLang('scoreTop.all'), meta: String(scopedCards.length) },
            ...Array.from(grouped.entries()).map(([key, value]) => ({
                key,
                label: value.label,
                meta: String(value.count),
            })),
        ];
    }, [scopedCards]);

    useEffect(() => {
        if (!gameOptions.some(option => option.key === activeGame)) {
            setActiveGame('all');
        }
    }, [activeGame, gameOptions]);

    useEffect(() => {
        setActiveType('all');
    }, [activeGame, pc]);

    const visibleCards = useMemo(
        () => scopedCards.filter(card => activeType === 'all' || card.typeKey === activeType),
        [activeType, scopedCards]
    );

    useEffect(() => {
        const names = Array.from(
            new Set(
                visibleCards
                    .flatMap(card => card.data)
                    .filter(entry => !getTrustedEntryEcid(entry))
                    .map(entry => entry.name.trim())
                    .filter(name => name && !resolvedEcids[name])
            )
        );
        if (names.length === 0) return;

        let cancelled = false;
        fetchDisplayNameEcids(names)
            .then(mapping => {
                if (!cancelled && Object.keys(mapping).length > 0) {
                    setResolvedEcids(prev => ({ ...prev, ...mapping }));
                }
            })
            .catch(error => {
                console.warn('Failed to resolve ranking display names:', error);
            });

        return () => {
            cancelled = true;
        };
    }, [resolvedEcids, visibleCards]);

    return (
        <div className="ranking-page">
            <nav className="ranking-breadcrumb" aria-label={gLang('pageNavigation')}>
                <Breadcrumb
                    items={[
                        { title: <Link to="/">{gLang('pageTitle./')}</Link> },
                        { title: gLang('scoreTop.title') },
                    ]}
                />
            </nav>
            <RankingHero
                loading={loading}
                lastUpdated={lastUpdated}
                totalCards={platformCards.length}
                onRefresh={onRefresh}
            />

            {error && <ErrorDisplay onRetry={onRefresh} />}

            {!error && (
                <>
                    <RankingTabs
                        gameOptions={gameOptions}
                        typeOptions={typeOptions}
                        activeGame={activeGame}
                        activeType={activeType}
                        pc={pc}
                        onGameChange={setActiveGame}
                        onTypeChange={setActiveType}
                        onPlatformChange={setPC}
                    />

                    {!data && loading && (
                        <div className="ranking-loading">
                            <img
                                src="/logo/EaseCation.png"
                                alt=""
                                className="ranking-loading__logo"
                            />
                            <Spin size="small" />
                            <span>{gLang('loading')}</span>
                        </div>
                    )}

                    {data && visibleCards.length > 0 && (
                        <section className="ranking-grid" aria-label="ranking boards">
                            {visibleCards.map((card, index) => (
                                <div
                                    key={card.key}
                                    className="ranking-grid__item"
                                    style={
                                        {
                                            '--motion-order': Math.min(index, 6),
                                        } as CSSProperties
                                    }
                                >
                                    <RankingCard
                                        card={card}
                                        resolvedEcids={resolvedEcids}
                                        messageApi={messageApi}
                                    />
                                </div>
                            ))}
                        </section>
                    )}

                    {data && visibleCards.length === 0 && (
                        <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description={gLang('scoreTop.empty')}
                            className="ranking-empty"
                        />
                    )}
                </>
            )}
        </div>
    );
};

export default PublicScoreTop;
