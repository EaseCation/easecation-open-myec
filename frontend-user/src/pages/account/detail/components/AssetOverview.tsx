import React, { useState, useMemo } from 'react';
import { Skeleton, Tooltip, Grid, theme } from 'antd';
const { useBreakpoint: useBpAsset } = Grid;
import {
    WalletOutlined,
    ClockCircleOutlined,
    WarningOutlined,
    DownOutlined,
    UpOutlined,
    GiftOutlined,
    CalendarOutlined,
} from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import EmptyDataState from './EmptyDataState';
import DataCard from './DataCard';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
// EaseCation 专属货币图标（像素资源图）
import ecCoinIcon from '../../../../assets/currency/ec-coin.png';
import diamondIcon from '../../../../assets/currency/diamond.png';
import creditsIcon from '../../../../assets/currency/credits.png';
import styles from './AssetOverview.module.css';

const normalizeWalletItems = (wallet: any): { currency: string; balance: number }[] => {
    const items = Array.isArray(wallet) ? wallet : (wallet?.items ?? []);
    return items
        .map((item: any) => ({
            currency: (item.currency || '').toLowerCase(),
            balance: Number(item.balance ?? 0),
        }))
        .filter((item: any) => item.currency);
};

const normalizeWalletLots = (lots: any): any[] => {
    const data = lots?.data ?? lots?.items ?? lots?.records ?? lots?.list;
    return Array.isArray(data) ? data : [];
};

const isPermanentLot = (lot: any): boolean =>
    lot.status === 'permanent' ||
    (!lot.expireAt && lot.status !== 'expired' && lot.status !== 'depleted');

const isTempLot = (lot: any): boolean => lot.status === 'active' && !!lot.expireAt;

const getLotRemain = (lot: any): number =>
    Number(lot.remainingAmount ?? lot.balance ?? lot.amount ?? 0) || 0;

const getLotTotal = (lot: any): number =>
    Number(lot.totalAmount ?? lot.amount ?? lot.remainingAmount ?? 0) || 0;

const formatAmount = (value: unknown): string => {
    const num = Number(value);
    return Number.isFinite(num) ? num.toLocaleString('zh-CN') : '-';
};

const formatLotExpire = (value?: string | null): string => {
    if (!value) return '-';
    const time = new Date(String(value)).getTime();
    if (!Number.isFinite(time)) return String(value);
    return new Date(time).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
    });
};

const findBalance = (
    items: { currency: string; balance: number }[],
    keys: string[]
): number | null => {
    const normalized = keys.map(k => k.toLowerCase());
    const item = items.find(w => normalized.includes(w.currency));
    return item ? item.balance : null;
};

const getPlayerAmount = (player: any, keys: string[]): number | null => {
    if (!player) return null;
    for (const key of keys) {
        const num = Number(player[key]);
        if (Number.isFinite(num)) return num;
    }
    return null;
};

const getSoonestExpiringLot = (
    lots: any[]
): { amount: number; expireAt: number; days: number } | null => {
    const now = Date.now();
    return (
        lots
            .filter(lot => getLotRemain(lot) > 0 && lot.expireAt)
            .map(lot => {
                const expireAt = new Date(String(lot.expireAt)).getTime();
                return {
                    amount: getLotRemain(lot),
                    expireAt,
                    days: Math.max(0, Math.ceil((expireAt - now) / 86400000)),
                };
            })
            .filter(lot => Number.isFinite(lot.expireAt))
            .sort((a, b) => a.expireAt - b.expireAt)[0] || null
    );
};

interface AssetOverviewProps {
    walletItems?: any;
    walletLotsRaw?: any;
    loading?: boolean;
    player?: any;
}

const AssetOverview: React.FC<AssetOverviewProps> = ({
    walletItems,
    walletLotsRaw,
    loading,
    player,
}) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const assetScreens = useBpAsset();
    const isMobile = !assetScreens.md;
    const isCompact = !assetScreens.sm;
    const [expanded, setExpanded] = useState(false);

    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';
    const textMuted = isBO ? palette.textMuted : isDark ? '#6b7280' : '#8c8c8c';
    const accent = isBO ? palette.accent : token.colorPrimary;
    const border = isBO ? palette.border : isDark ? 'rgba(255,255,255,0.08)' : '#f0f0f0';
    const subtleBg = isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)';

    const items = useMemo(() => normalizeWalletItems(walletItems), [walletItems]);
    const lotItems = useMemo(() => normalizeWalletLots(walletLotsRaw), [walletLotsRaw]);
    const summary = walletLotsRaw?.summary;

    // 4 currency values
    const coinBalance = useMemo(
        () =>
            findBalance(items, ['coin', 'coins']) ??
            getPlayerAmount(player, ['coin', 'coins', 'ecCoin', 'ecCoins']),
        [items, player]
    );
    const diamondBalance = useMemo(
        () =>
            findBalance(items, ['diamond', 'diamonds']) ??
            getPlayerAmount(player, ['diamond', 'diamonds']),
        [items, player]
    );
    const creditsBalance = useMemo(
        () =>
            findBalance(items, ['credits', 'credit']) ??
            getPlayerAmount(player, ['credits', 'credit']),
        [items, player]
    );
    const freeCreditsBalance = useMemo(
        () =>
            findBalance(items, ['free_credits', 'free_credit', 'reward_credits']) ??
            (Number(summary?.totalRemaining ?? summary?.total ?? 0) || null),
        [items, summary]
    );

    // Reward credit lots breakdown
    const creditLots = useMemo(
        () =>
            lotItems
                .filter(lot => getLotRemain(lot) > 0)
                .sort((a: any, b: any) => {
                    const aT = a.expireAt
                        ? new Date(String(a.expireAt)).getTime()
                        : Number.POSITIVE_INFINITY;
                    const bT = b.expireAt
                        ? new Date(String(b.expireAt)).getTime()
                        : Number.POSITIVE_INFINITY;
                    return aT - bT;
                }),
        [lotItems]
    );
    const permLots = useMemo(() => creditLots.filter((l: any) => isPermanentLot(l)), [creditLots]);
    const tempLots = useMemo(() => creditLots.filter((l: any) => isTempLot(l)), [creditLots]);

    const rewardPermTotal = useMemo(() => {
        const fromLots = permLots.reduce((s: number, l: any) => s + getLotRemain(l), 0);
        if (fromLots > 0) return fromLots;
        return Number(summary?.permanentRemaining ?? 0) || 0;
    }, [permLots, summary]);

    const rewardTempTotal = useMemo(() => {
        const fromLots = tempLots.reduce((s: number, l: any) => s + getLotRemain(l), 0);
        if (fromLots > 0) return fromLots;
        return Number(summary?.expiringRemaining ?? 0) || 0;
    }, [tempLots, summary]);

    const soonestLot = useMemo(() => getSoonestExpiringLot(tempLots), [tempLots]);

    const hasTempWarning = tempLots.some((l: any) => {
        const days = l.expireAt
            ? Math.ceil((new Date(String(l.expireAt)).getTime() - Date.now()) / 86400000)
            : null;
        return days !== null && days <= 7 && getLotRemain(l) > 0;
    });

    const displayLots = expanded ? creditLots : creditLots.slice(0, 4);
    const hasMore = creditLots.length > 4;

    if (loading) {
        return (
            <DataCard
                title={
                    <>
                        <WalletOutlined style={{ marginRight: 8, color: accent }} />
                        {playerRecordLang('asset.overview')}
                    </>
                }
                style={{ padding: 'var(--ec-space-5)' }}
            >
                <Skeleton active paragraph={{ rows: 3 }} />
            </DataCard>
        );
    }

    const hasAnyData =
        [coinBalance, diamondBalance, creditsBalance, freeCreditsBalance].some(
            v => v != null && v > 0
        ) || creditLots.length > 0;

    const cards: {
        key: string;
        label: string;
        img?: string;
        icon?: React.ReactNode;
        color: string;
        value: number | null;
    }[] = [
        {
            key: 'coin',
            label: playerRecordLang('asset.ecCoin'),
            img: ecCoinIcon,
            color: accent,
            value: coinBalance,
        },
        {
            key: 'diamond',
            label: playerRecordLang('asset.diamond'),
            img: diamondIcon,
            color: '#1890ff',
            value: diamondBalance,
        },
        {
            key: 'credits',
            label: playerRecordLang('asset.credits'),
            img: creditsIcon,
            color: '#52c41a',
            value: creditsBalance,
        },
        {
            key: 'free_credits',
            label: playerRecordLang('asset.rewardCredits'),
            img: creditsIcon,
            color: '#faad14',
            value: freeCreditsBalance,
        },
    ];

    return (
        <DataCard
            title={
                <>
                    <WalletOutlined style={{ marginRight: 8, color: accent }} />
                    {playerRecordLang('asset.overview')}
                </>
            }
            style={{
                padding: isMobile ? 'var(--ec-space-4)' : 'var(--ec-space-5)',
            }}
        >
            {!hasAnyData ? (
                <EmptyDataState message={playerRecordLang('asset.noAssets')} />
            ) : (
                <>
                    {/* 4 currency cards */}
                    <div className={styles.assetGrid}>
                        {cards.map(card => (
                            <div key={card.key} className={styles.assetMetric}>
                                <div className={styles.assetIcon}>
                                    {card.img ? (
                                        <img src={card.img} alt="" />
                                    ) : (
                                        <span
                                            style={{
                                                fontSize: 'var(--ec-font-xl)',
                                                color: card.color,
                                                opacity: 0.8,
                                            }}
                                        >
                                            {card.icon}
                                        </span>
                                    )}
                                </div>
                                <div className={styles.assetCopy}>
                                    <div className={styles.assetLabel}>{card.label}</div>
                                    <div className={styles.assetValue}>
                                        {card.value != null ? formatAmount(card.value) : '-'}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Reward credits lots breakdown */}
                    {(rewardPermTotal > 0 || rewardTempTotal > 0 || creditLots.length > 0) && (
                        <div
                            style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: isMobile ? '8px 12px' : 12,
                                alignItems: 'center',
                                padding: '12px 16px',
                                borderRadius: 'var(--ec-radius-md)',
                                marginBottom: 16,
                                background: 'var(--ec-surface)',
                                border: `1px solid ${border}`,
                            }}
                        >
                            <span
                                style={{
                                    fontSize: 'var(--ec-font-sm)',
                                    color: textSecondary,
                                    fontWeight: 600,
                                }}
                            >
                                <GiftOutlined style={{ marginRight: 4, color: accent }} />
                                {playerRecordLang('asset.rewardCreditDetail')}
                            </span>
                            {rewardPermTotal > 0 && (
                                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                                    {playerRecordLang('asset.permanent')}{' '}
                                    <span
                                        style={{
                                            fontSize: 'var(--ec-font-md)',
                                            fontWeight: 700,
                                            color: '#52c41a',
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {formatAmount(rewardPermTotal)}
                                    </span>
                                </span>
                            )}
                            {rewardTempTotal > 0 && (
                                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                                    <ClockCircleOutlined
                                        style={{ marginRight: 2, color: '#faad14' }}
                                    />
                                    {playerRecordLang('asset.temporary')}{' '}
                                    <span
                                        style={{
                                            fontSize: 'var(--ec-font-md)',
                                            fontWeight: 700,
                                            color: textPrimary,
                                            fontVariantNumeric: 'tabular-nums',
                                        }}
                                    >
                                        {formatAmount(rewardTempTotal)}
                                    </span>
                                </span>
                            )}
                            {(soonestLot || summary?.nextExpireAt) && (
                                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                                    <CalendarOutlined style={{ marginRight: 2 }} />
                                    {playerRecordLang('asset.expiringSoon')}{' '}
                                    {soonestLot ? (
                                        <Tooltip
                                            title={playerRecordLang('asset.expireInDays', {
                                                days: soonestLot.days,
                                            })}
                                        >
                                            <span
                                                style={{
                                                    color:
                                                        soonestLot.days <= 7
                                                            ? '#faad14'
                                                            : textSecondary,
                                                    fontWeight: 500,
                                                }}
                                            >
                                                {formatLotExpire(
                                                    new Date(soonestLot.expireAt).toISOString()
                                                )}
                                            </span>
                                        </Tooltip>
                                    ) : summary?.nextExpireAt ? (
                                        <span style={{ color: textSecondary, fontWeight: 500 }}>
                                            {formatLotExpire(summary.nextExpireAt)}
                                        </span>
                                    ) : null}
                                </span>
                            )}
                            <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                                {playerRecordLang('asset.batch')} {creditLots.length}
                            </span>
                        </div>
                    )}

                    {/* Expiring warning */}
                    {hasTempWarning && (
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 8,
                                padding: '8px 12px',
                                borderRadius: 8,
                                marginBottom: 16,
                                background: isDark
                                    ? 'rgba(250,173,20,0.08)'
                                    : 'rgba(250,173,20,0.06)',
                                border: `1px solid ${isDark ? 'rgba(250,173,20,0.15)' : 'rgba(250,173,20,0.2)'}`,
                            }}
                        >
                            <WarningOutlined
                                style={{ color: '#faad14', fontSize: 'var(--ec-font-sm)' }}
                            />
                            <span
                                style={{
                                    fontSize: 'var(--ec-font-xs)',
                                    color: '#faad14',
                                    minWidth: 0,
                                }}
                            >
                                {playerRecordLang('asset.expiringWarning')}
                            </span>
                        </div>
                    )}

                    {/* Lot list */}
                    {displayLots.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {displayLots.map((lot: any, idx: number) => {
                                const perm = isPermanentLot(lot);
                                return (
                                    <div
                                        key={`${lot.lotId || 'lot'}-${lot.expireAt || idx}`}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: isCompact ? 'flex-start' : 'center',
                                            gap: 8,
                                            flexDirection: isCompact ? 'column' : 'row',
                                            padding: '10px 14px',
                                            borderRadius: 8,
                                            background: subtleBg,
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                                minWidth: 0,
                                                maxWidth: '100%',
                                                flexWrap: 'wrap',
                                            }}
                                        >
                                            <span
                                                style={{
                                                    fontSize: 'var(--ec-font-sm)',
                                                    color: textSecondary,
                                                }}
                                            >
                                                {playerRecordLang('asset.rewardCredits')}
                                            </span>
                                            {perm ? (
                                                <span
                                                    style={{
                                                        fontSize: 10,
                                                        color: '#52c41a',
                                                        fontWeight: 500,
                                                        background: isDark
                                                            ? 'rgba(82,196,26,0.1)'
                                                            : 'rgba(82,196,26,0.06)',
                                                        padding: '1px 6px',
                                                        borderRadius: 4,
                                                    }}
                                                >
                                                    {playerRecordLang('asset.permanent')}
                                                </span>
                                            ) : lot.expireAt ? (
                                                <span
                                                    style={{
                                                        fontSize: 'var(--ec-font-xs)',
                                                        color: textMuted,
                                                    }}
                                                >
                                                    {formatLotExpire(lot.expireAt)}
                                                </span>
                                            ) : null}
                                            {lot.reason &&
                                                !lot.reason.includes('_') &&
                                                !lot.reason.includes('.') &&
                                                lot.reason.length < 30 && (
                                                    <span
                                                        style={{
                                                            fontSize: 'var(--ec-font-xs)',
                                                            color: textMuted,
                                                            opacity: 0.6,
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap',
                                                            maxWidth: 120,
                                                        }}
                                                    >
                                                        {lot.reason}
                                                    </span>
                                                )}
                                        </div>
                                        <div
                                            style={{
                                                textAlign: isCompact ? 'left' : 'right',
                                                maxWidth: '100%',
                                            }}
                                        >
                                            <span
                                                style={{
                                                    fontSize: 'var(--ec-font-md)',
                                                    fontWeight: 600,
                                                    color: textPrimary,
                                                    fontVariantNumeric: 'tabular-nums',
                                                }}
                                            >
                                                {formatAmount(getLotRemain(lot))}
                                            </span>
                                            <span
                                                style={{
                                                    fontSize: 'var(--ec-font-xs)',
                                                    color: textMuted,
                                                    marginLeft: 4,
                                                }}
                                            >
                                                / {formatAmount(getLotTotal(lot))}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {hasMore && (
                        <button
                            type="button"
                            onClick={() => setExpanded(!expanded)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                                width: '100%',
                                marginTop: 12,
                                padding: '8px 0',
                                fontSize: 'var(--ec-font-xs)',
                                color: textMuted,
                                background: 'transparent',
                                border: 0,
                                cursor: 'pointer',
                                userSelect: 'none',
                                font: 'inherit',
                            }}
                        >
                            {expanded ? <UpOutlined /> : <DownOutlined />}
                            {expanded
                                ? playerRecordLang('asset.collapse')
                                : playerRecordLang('asset.expandLots', {
                                      count: creditLots.length,
                                  })}
                        </button>
                    )}
                </>
            )}
        </DataCard>
    );
};

export default AssetOverview;
