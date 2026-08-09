import React, { useState, useEffect } from 'react';
import { Badge, Button, Progress, Grid, Popover, Drawer, Skeleton, Tag, theme } from 'antd';
import {
    UserOutlined,
    SafetyCertificateOutlined,
    CrownOutlined,
    CalendarOutlined,
    SettingOutlined,
    CloudSyncOutlined,
    GiftOutlined,
    EnvironmentOutlined,
} from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { BACKEND_DOMAIN } from '@common/global';
import type { BindPlayerDetailBasic } from '@ecuc/shared/types/player.types';
import { formatNumber } from '../../../../utils/formatNumber';
import { formatGameName } from '../../../../utils/formatGameName';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import { convertUTCToFormat } from '@common/components/TimeConverter';
import VipBadge from './VipBadge';
import './PlayerHero.css';
import type { PlayerPresence } from '../../../../types/gameData';

const { useBreakpoint } = Grid;

const getAvatarUrl = (ecid: string, size = 64) =>
    `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=${size}`;

const PERM_DEFS = [
    { key: 'vip' as const, label: 'VIP', color: '#faad14', icon: <CrownOutlined /> },
    {
        key: 'media' as const,
        label: 'Media',
        color: '#722ed1',
        icon: <SafetyCertificateOutlined />,
    },
    { key: 'admin' as const, label: 'Admin', color: '#f5222d', icon: <SettingOutlined /> },
];

/** 判断权限是否为永久有效 */
const isPermanentExpiry = (expiry?: string) => !expiry || expiry.startsWith('2099-12-31');

/** 格式化单条权限的到期文案 */
const formatPermExpiryText = (expiry?: string) => {
    if (!expiry || isPermanentExpiry(expiry))
        return { text: playerRecordLang('matchI18n.auto83'), isExpired: false };
    const date = new Date(expiry);
    if (date.getTime() < Date.now())
        return { text: playerRecordLang('matchI18n.auto82'), isExpired: true };
    return {
        text: `${playerRecordLang('matchI18n.expires')}${date.toLocaleDateString('zh-CN')}`,
        isExpired: false,
    };
};

type PermTickerItem = {
    key: string;
    label: string;
    level: number;
    color: string;
    expiryText: string;
    isExpired: boolean;
};

/** 收集当前玩家有效的权限滚动项 */
const buildPermTickerItems = (player: BindPlayerDetailBasic): PermTickerItem[] =>
    PERM_DEFS.filter(p => player[p.key]?.level > 0).map(p => {
        const data = player[p.key];
        const { text, isExpired } = formatPermExpiryText(data.expiry);
        return {
            key: p.key,
            label: p.label,
            level: data.level,
            color: p.color,
            expiryText: text,
            isExpired,
        };
    });

/** 权限到期循环滚动条（淡入淡出，避免相邻项漏出） */
const PermExpiryTicker: React.FC<{
    items: PermTickerItem[];
    textMuted: string;
}> = ({ items, textMuted }) => {
    const [index, setIndex] = useState(0);
    const [visible, setVisible] = useState(true);
    const canScroll = items.length > 1;
    const item = items[index];

    useEffect(() => {
        if (!canScroll) return;
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReducedMotion) return;

        let holdTimer = 0;
        let fadeTimer = 0;

        const cycle = () => {
            holdTimer = window.setTimeout(() => {
                setVisible(false);
                fadeTimer = window.setTimeout(() => {
                    setIndex(prev => (prev + 1) % items.length);
                    setVisible(true);
                    cycle();
                }, 350);
            }, 2800);
        };

        cycle();
        return () => {
            window.clearTimeout(holdTimer);
            window.clearTimeout(fadeTimer);
        };
    }, [canScroll, items.length]);

    if (items.length === 0 || !item) return null;

    return (
        <div className="player-hero-perm-ticker" aria-live="polite">
            <div
                className={`player-hero-perm-ticker-item${visible ? '' : ' player-hero-perm-ticker-item--hidden'}`}
            >
                {item.key === 'vip' ? (
                    <VipBadge level={item.level} height={18} />
                ) : (
                    <span
                        className="player-hero-perm-ticker-badge"
                        style={{ background: item.color }}
                    >
                        {item.label}
                        {item.level}
                    </span>
                )}
                <span
                    className="player-hero-perm-ticker-expiry"
                    style={{ color: item.isExpired ? '#ff4d4f' : textMuted }}
                >
                    {item.expiryText}
                </span>
            </div>
        </div>
    );
};

interface PlayerHeroProps {
    player: BindPlayerDetailBasic | null;
    loading?: boolean;
    onAction?: (key: string) => void;
    presence?: PlayerPresence | null;
    presenceLoading?: boolean;
}

const getPresenceLabel = (presence: PlayerPresence | null | undefined) => {
    if (!presence?.presenceAvailable) {
        return { status: 'default' as const, label: playerRecordLang('friends.offline') };
    }
    return presence.online
        ? { status: 'success' as const, label: playerRecordLang('friends.online') }
        : { status: 'default' as const, label: playerRecordLang('friends.offline') };
};

const getPresenceLocation = (presence: PlayerPresence) => {
    if (presence.currentStage !== null) {
        const mode =
            presence.gameMode?.toLowerCase() === 'bedwars-cutoff'
                ? formatGameName(presence.gameMode)
                : (presence.gameModeName ??
                  (presence.gameMode ? formatGameName(presence.gameMode) : null));
        return [mode, playerRecordLang('friends.room', { id: presence.currentStage })]
            .filter((value): value is string => Boolean(value))
            .join(' · ');
    }
    return presence.currentLobby === null
        ? ''
        : playerRecordLang('friends.lobby', { id: presence.currentLobby });
};

const PermissionDetail: React.FC<{
    player: BindPlayerDetailBasic;
    isDark: boolean;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    borderColor: string;
}> = ({
    player,
    isDark: _isDark,
    textPrimary,
    textSecondary: _textSecondary,
    textMuted,
    borderColor,
}) => {
    const activePerms = PERM_DEFS.filter(p => player[p.key]?.level > 0);
    if (activePerms.length === 0)
        return (
            <div style={{ color: textMuted, fontSize: 'var(--ec-font-xs)', padding: '4px 0' }}>
                {playerRecordLang('matchI18n.auto81')}
            </div>
        );
    return (
        <div style={{ minWidth: 200 }}>
            {activePerms.map(p => {
                const data = player[p.key];
                const { text, isExpired } = formatPermExpiryText(data.expiry);
                return (
                    <div
                        key={p.key}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 0',
                            borderBottom: `1px solid ${borderColor}`,
                        }}
                    >
                        <span style={{ color: p.color, fontSize: 'var(--ec-font-sm)' }}>
                            {p.icon}
                        </span>
                        <div style={{ flex: 1 }}>
                            <div
                                style={{
                                    fontSize: 'var(--ec-font-sm)',
                                    fontWeight: 600,
                                    color: textPrimary,
                                }}
                            >
                                {playerRecordLang('hero.permLevel', {
                                    label: p.label,
                                    level: data.level,
                                })}
                            </div>
                            <div
                                style={{
                                    fontSize: 'var(--ec-font-xs)',
                                    color: isExpired ? '#ff4d4f' : textMuted,
                                }}
                            >
                                {text}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const PlayerHero: React.FC<PlayerHeroProps> = ({
    player,
    loading,
    onAction,
    presence,
    presenceLoading = false,
}) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const isCompact = !screens.sm;

    const borderColor = 'var(--ec-border)';
    const textPrimary = 'var(--ec-text-primary)';
    const textSecondary = 'var(--ec-text-secondary)';
    const textMuted = 'var(--ec-text-muted)';
    const accent = isBO ? palette.accent : token.colorPrimary;

    const [avatarError, setAvatarError] = useState(false);
    const [permDrawerOpen, setPermDrawerOpen] = useState(false);

    if (loading) {
        return (
            <div className="player-hero-loading">
                <Skeleton
                    active
                    avatar={{ shape: 'square', size: isMobile ? 56 : 72 }}
                    paragraph={{ rows: 1, width: '42%' }}
                    title={{ width: '28%' }}
                />
            </div>
        );
    }
    if (!player) return null;

    const permTickerItems = buildPermTickerItems(player);
    const presenceLabel = getPresenceLabel(presence);
    const presenceLocation = presence?.online ? getPresenceLocation(presence) : '';

    return (
        <div className="player-hero">
            {/* Main content area */}
            <div
                className="player-hero-main"
                style={{
                    alignItems: isMobile ? 'flex-start' : 'center',
                    flexDirection: isCompact ? 'column' : 'row',
                }}
            >
                {/* Left: Avatar + Info */}
                <div
                    style={{
                        display: 'flex',
                        gap: isMobile ? 12 : 16,
                        alignItems: 'center',
                        minWidth: 0,
                        flex: 1,
                        width: isCompact ? '100%' : undefined,
                    }}
                >
                    <div
                        style={{
                            width: isMobile ? 56 : 72,
                            height: isMobile ? 56 : 72,
                            borderRadius: 12,
                            border: `1px solid ${borderColor}`,
                            overflow: 'hidden',
                            flexShrink: 0,
                            background: avatarError ? 'var(--ec-surface-muted)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        {avatarError ? (
                            <UserOutlined
                                style={{ fontSize: isMobile ? 24 : 32, color: textMuted }}
                            />
                        ) : (
                            <img
                                src={getAvatarUrl(player.ecid, 96)}
                                alt={player.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                onError={() => setAvatarError(true)}
                            />
                        )}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                flexWrap: 'wrap',
                                minWidth: 0,
                            }}
                        >
                            <h1
                                style={{
                                    margin: 0,
                                    fontSize: isMobile ? 'var(--ec-font-lg)' : 'var(--ec-font-xl)',
                                    fontWeight: 700,
                                    color: textPrimary,
                                    lineHeight: 1.2,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    maxWidth: isCompact
                                        ? '100%'
                                        : isMobile
                                          ? 'calc(100vw - 240px)'
                                          : 320,
                                    minWidth: 0,
                                }}
                            >
                                {player.name || player.ecid}
                            </h1>
                            {permTickerItems.length > 0 &&
                                (isMobile ? (
                                    <div
                                        onClick={() => setPermDrawerOpen(true)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            minWidth: 0,
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <PermExpiryTicker
                                            items={permTickerItems}
                                            textMuted={textMuted}
                                        />
                                    </div>
                                ) : (
                                    <Popover
                                        content={
                                            <PermissionDetail
                                                player={player}
                                                isDark={isDark}
                                                textPrimary={textPrimary}
                                                textSecondary={textSecondary}
                                                textMuted={textMuted}
                                                borderColor={borderColor}
                                            />
                                        }
                                        trigger="click"
                                        placement="bottomLeft"
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                minWidth: 0,
                                                overflow: 'hidden',
                                            }}
                                        >
                                            <PermExpiryTicker
                                                items={permTickerItems}
                                                textMuted={textMuted}
                                            />
                                        </div>
                                    </Popover>
                                ))}
                            {player.is_frozen && (
                                <Tag color="error" style={{ marginInlineEnd: 0 }}>
                                    {playerRecordLang('hero.frozen')}
                                </Tag>
                            )}
                        </div>
                        <div
                            style={{
                                marginTop: 6,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                flexWrap: 'wrap',
                                minWidth: 0,
                            }}
                        >
                            <span
                                style={{
                                    fontSize: 'var(--ec-font-xs)',
                                    color: textMuted,
                                    fontFamily: 'monospace',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    maxWidth: '100%',
                                }}
                            >
                                <UserOutlined style={{ marginRight: 3 }} />
                                {player.ecid}
                            </span>
                            {player.email && (
                                <span
                                    style={{
                                        fontSize: 'var(--ec-font-xs)',
                                        color: textMuted,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        maxWidth: '100%',
                                    }}
                                >
                                    <SafetyCertificateOutlined style={{ marginRight: 3 }} />
                                    {player.email}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right: Level */}
                <div
                    className="player-hero-level"
                    style={{
                        display: 'flex',
                        flexDirection: isCompact ? 'row' : 'column',
                        alignItems: isCompact ? 'center' : 'center',
                        justifyContent: isCompact ? 'space-between' : 'center',
                        gap: isCompact ? 12 : 6,
                        flexShrink: 0,
                        width: isCompact ? '100%' : undefined,
                        minWidth: 0,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                        <span
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                color: textMuted,
                            }}
                        >
                            {playerRecordLang('hero.level')}
                        </span>
                        <span
                            style={{
                                fontSize: 'var(--ec-font-2xl)',
                                fontWeight: 800,
                                color: accent,
                                fontVariantNumeric: 'tabular-nums',
                                lineHeight: 1,
                            }}
                        >
                            {player.level}
                        </span>
                    </div>
                    {player.next_level && (
                        <div
                            style={{
                                width: isCompact ? 'min(170px, 52vw)' : isMobile ? 100 : 140,
                                minWidth: 0,
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    marginBottom: 3,
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: 'var(--ec-font-xs)',
                                        color: textSecondary,
                                        fontVariantNumeric: 'tabular-nums',
                                    }}
                                >
                                    {formatNumber(player.next_level.current)}/
                                    {formatNumber(player.next_level.need)}
                                </span>
                                <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}>
                                    {player.next_level.percentage}%
                                </span>
                            </div>
                            <Progress
                                percent={player.next_level.percentage}
                                showInfo={false}
                                strokeColor={accent}
                                trailColor={isDark ? 'rgba(255,255,255,0.06)' : '#f0f0f0'}
                                size="small"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom status bar */}
            <div
                className="player-hero-status"
                style={{
                    alignItems: isCompact ? 'stretch' : 'center',
                    flexDirection: isCompact ? 'column' : 'row',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: isMobile ? 12 : 20,
                        flexWrap: 'wrap',
                        minWidth: 0,
                    }}
                >
                    <span
                        style={{
                            fontSize: 'var(--ec-font-xs)',
                            color: textMuted,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                        }}
                    >
                        <CalendarOutlined /> {playerRecordLang('hero.lastOnline')}{' '}
                        <span style={{ color: textSecondary, fontVariantNumeric: 'tabular-nums' }}>
                            {player.last_login
                                ? convertUTCToFormat(player.last_login, 'YYYY-MM-DD HH:mm')
                                : '-'}
                        </span>
                    </span>
                    {!presenceLoading && (
                        <span
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                color: textMuted,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                minWidth: 0,
                            }}
                        >
                            <Badge status={presenceLabel.status} text={presenceLabel.label} />
                            {presenceLocation && (
                                <span
                                    style={{
                                        color: textSecondary,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    <EnvironmentOutlined style={{ marginRight: 3 }} />
                                    {playerRecordLang('friends.location', {
                                        location: presenceLocation,
                                    })}
                                </span>
                            )}
                        </span>
                    )}
                </div>
                {onAction && (
                    <div className="player-hero-actions">
                        <Button
                            size="small"
                            icon={<SettingOutlined />}
                            onClick={() => onAction('manage')}
                        >
                            {playerRecordLang('account.manageAccount')}
                        </Button>
                        <Button
                            size="small"
                            icon={<CloudSyncOutlined />}
                            onClick={() => onAction('clearCache')}
                        >
                            {playerRecordLang('account.clearCache')}
                        </Button>
                        <Button
                            size="small"
                            icon={<GiftOutlined />}
                            onClick={() => onAction('giftVip')}
                        >
                            {playerRecordLang('account.giftVip')}
                        </Button>
                    </div>
                )}
            </div>
            {/* Mobile Permission Drawer */}
            <Drawer
                title={playerRecordLang('matchI18n.auto84')}
                placement="bottom"
                open={permDrawerOpen}
                onClose={() => setPermDrawerOpen(false)}
                height="auto"
                styles={{
                    body: {
                        padding: 'var(--ec-space-4) var(--ec-space-5)',
                        background: 'var(--ec-surface)',
                    },
                }}
            >
                <PermissionDetail
                    player={player}
                    isDark={isDark}
                    textPrimary={textPrimary}
                    textSecondary={textSecondary}
                    textMuted={textMuted}
                    borderColor={borderColor}
                />
            </Drawer>
        </div>
    );
};

export default PlayerHero;
