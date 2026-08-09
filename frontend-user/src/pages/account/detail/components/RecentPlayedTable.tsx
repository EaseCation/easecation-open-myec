import React, { useMemo, useState } from 'react';
import { App, Pagination, Table, Skeleton, Grid, Tooltip, theme } from 'antd';
import { EyeOutlined } from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';
import BedWarsMatchDetail from './BedWarsMatchDetail';
import SkyWarsMatchDetail from './SkyWarsMatchDetail';
import { formatGameName, getGameColor } from '../../../../utils/formatGameName';
import { getDisplayMapName } from '../../../../utils/formatMapName';
import { fetchData } from '@common/axiosConfig';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type { ApiResponse, LastPlayedRecord } from '../../../../types/gameData';

const { useBreakpoint } = Grid;

const fetchRecentMatches = async (
    ecid: string,
    game = 'bedwars-remake',
    count = 20
): Promise<any[]> => {
    const result = await fetchData<ApiResponse<any[]>>({
        url: '/ec/gamedata/recent-matches',
        method: 'GET',
        data: { ecid, game, page: 1, pageSize: count },
    });
    return result.EPF_code === 200 ? (result.data ?? []) : [];
};

const fetchSwGamelog = async (ecid: string, days = 180, count = 20): Promise<any[]> => {
    const result = await fetchData<ApiResponse<any[]>>({
        url: '/ec/sw-rating/sw-gamelog',
        method: 'GET',
        data: { ecid, days, count },
    });
    return result.EPF_code === 200 ? (result.data ?? []) : [];
};

interface RecentPlayedTableProps {
    records: LastPlayedRecord[];
    loading?: boolean;
    filterGame?: string | null;
    currentEcid?: string;
    bedwarsMatchesMap?: Map<number, string>;
    bedwarsGameLogMatches?: any[];
    setBedwarsGameLogMatches?: React.Dispatch<React.SetStateAction<any[]>>;
    recentLoading?: boolean;
    recentPage?: number;
    recentPageSize?: number;
    recentTotal?: number;
    onRecentPageChange?: (page: number) => void;
    swGameLogMatches?: any[];
    setSwGameLogMatches?: React.Dispatch<React.SetStateAction<any[]>>;
}

const pickBoolean = (...values: unknown[]): boolean | null => {
    for (const value of values) {
        if (typeof value === 'boolean') return value;
        if (typeof value === 'number' && Number.isFinite(value)) return value > 0;
        if (typeof value === 'string' && value.trim()) {
            const text = value.trim().toLowerCase();
            if (['true', '1', 'win', 'victory', 'success'].includes(text)) return true;
            if (['false', '0', 'lose', 'loss', 'defeat', 'fail', 'failure'].includes(text))
                return false;
        }
    }
    return null;
};

const getRecordWin = (record: any, stats?: { win: boolean }): boolean | null =>
    pickBoolean(
        stats?.win,
        record?.playerStats?.winTeam,
        record?.playerStats?.win,
        record?.winTeam,
        record?.win,
        record?.isWin,
        record?.victory
    );

const RecentPlayedTable: React.FC<RecentPlayedTableProps> = ({
    records,
    loading,
    filterGame,
    currentEcid,
    bedwarsMatchesMap: _bedwarsMatchesMap,
    bedwarsGameLogMatches,
    setBedwarsGameLogMatches,
    recentLoading,
    recentPage = 1,
    recentPageSize = 10,
    recentTotal = 0,
    onRecentPageChange,
    swGameLogMatches,
    setSwGameLogMatches,
}) => {
    const { token } = theme.useToken();
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { message: messageApi } = App.useApp();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const accent = isBO ? palette.accent : token.colorPrimary;
    const textMuted = isBO ? palette.textMuted : isDark ? '#6b7280' : '#8c8c8c';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';
    const border = isBO ? palette.border : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    const subtleBg = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.01)';
    const [detail, setDetail] = useState<{ sessionId: string; game: string } | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const isBedWarsGame = (g: string) =>
        g === 'bedwars-remake' || g === 'bedwars' || g?.startsWith('bedwars-remake');
    const isSkyWarsGame = (g: string) =>
        g === 'sw' ||
        g === 'skywars' ||
        g === 'sw-single' ||
        g === 'sw_single' ||
        g === 'sw-team' ||
        g === 'sw_team' ||
        g === 'sw-team-2' ||
        g === 'sw_team_2';
    const usesServerPagedBedwars = !filterGame || isBedWarsGame(filterGame);

    // Build display list: paged game-log for BedWars, last-played for non-BedWars filters.
    const displayRecords = useMemo(() => {
        if (!bedwarsGameLogMatches || bedwarsGameLogMatches.length === 0) return records;
        const bwRecords = bedwarsGameLogMatches.map((m: any) => {
            const stats = m.playerStats;
            return {
                ecid: currentEcid || '',
                game: m.gameType || 'bedwars-remake',
                gameName: '',
                subGame: m.gameType || 'bedwars-remake',
                stageId: 0,
                sessionId: m.sessionId,
                kill: stats?.kills ?? 0,
                kills: stats?.kills ?? 0,
                assisting: stats?.assists ?? 0,
                assists: stats?.assists ?? 0,
                death: stats?.deaths ?? 0,
                win: getRecordWin(m, stats),
                createTime: m.startTime,
                destroyTime: m.endTime,
                map: getDisplayMapName(m),
                mapNameZh: m.mapNameZh,
                mapNameEn: m.mapNameEn,
                totalPlayers: m.totalPlayers,
                gameMode: m.gameMode,
                _fromGameLog: true,
            };
        });
        if (!filterGame || isBedWarsGame(filterGame)) {
            return bwRecords;
        }

        const otherRecords = records.filter(
            r => r.game !== 'bedwars-remake' && r.game !== 'bedwars'
        );
        return otherRecords.sort((a, b) => {
            const ta = a.createTime ? new Date(a.createTime).getTime() : 0;
            const tb = b.createTime ? new Date(b.createTime).getTime() : 0;
            return tb - ta;
        });
    }, [records, bedwarsGameLogMatches, currentEcid, filterGame]);

    const filtered = useMemo(() => {
        if (!filterGame) return displayRecords;
        return displayRecords.filter(
            r => (r as any).subGame === filterGame || r.game === filterGame
        );
    }, [displayRecords, filterGame]);

    // Try to resolve sessionId from cached data
    const resolveSessionIdFromCache = (record: any): string | null => {
        if (record.sessionId) return String(record.sessionId);
        if (record._raw?.sessionId) return String(record._raw.sessionId);
        // Search both bedwars and skywars gamelog caches
        const allCached = [...(bedwarsGameLogMatches || []), ...(swGameLogMatches || [])];
        if (allCached.length === 0) return null;
        if (record.createTime) {
            const recordTime = new Date(record.createTime).getTime();
            let bestMatch: any = null;
            let bestDiff = Infinity;
            for (const m of allCached) {
                if (!m.sessionId || !m.startTime) continue;
                const matchTime = new Date(m.startTime).getTime();
                const diff = Math.abs(matchTime - recordTime);
                if (diff < bestDiff && diff < 5 * 60 * 1000) {
                    bestDiff = diff;
                    bestMatch = m;
                }
            }
            if (bestMatch) return String(bestMatch.sessionId);
        }
        return null;
    };

    // Handle eye click: try cache first, then make targeted API call
    const handleEyeClick = async (record: any) => {
        const game = record.game || '';
        const isSW = isSkyWarsGame(game);
        // game type set below in setDetail
        const cached = resolveSessionIdFromCache(record);
        if (cached) {
            setDetail({ sessionId: cached, game: isSW ? 'sw' : 'bedwars' });
            return;
        }
        // No cached sessionId - try broader gamelog fetch
        const ecid = record.ecid || currentEcid || '';
        setDetailLoading(true);
        try {
            let matches: any[] = [];
            if (isSW) {
                // SkyWars: use dedicated endpoint that auto-detects game codes
                matches = await fetchSwGamelog(ecid, 180, 20);
            } else {
                matches = await fetchRecentMatches(ecid, 'bedwars', 20);
            }
            if (matches.length > 0) {
                // Pick the best match: prefer time-closest if we have createTime, else first (most recent)
                let best = matches[0];
                if (record.createTime) {
                    const targetTime = new Date(record.createTime).getTime();
                    let bestDiff = Math.abs(new Date(best.startTime).getTime() - targetTime);
                    for (const m of matches.slice(1)) {
                        const diff = Math.abs(new Date(m.startTime).getTime() - targetTime);
                        if (diff < bestDiff) {
                            bestDiff = diff;
                            best = m;
                        }
                    }
                }
                if (best.sessionId) {
                    setDetail({ sessionId: String(best.sessionId), game: isSW ? 'sw' : 'bedwars' });
                    if (isSW && setSwGameLogMatches) {
                        setSwGameLogMatches((prev: any[]) => {
                            const exists = prev.some((m: any) => m.sessionId === best.sessionId);
                            return exists ? prev : [...prev, best];
                        });
                    } else if (!isSW && setBedwarsGameLogMatches) {
                        setBedwarsGameLogMatches((prev: any[]) => {
                            const exists = prev.some((m: any) => m.sessionId === best.sessionId);
                            return exists ? prev : [...prev, best];
                        });
                    }
                }
            }
            if (matches.length === 0) {
                messageApi.info(playerRecordLang('matchI18n.auto105'));
            }
        } catch (e) {
            console.error('Failed to resolve sessionId:', e);
        } finally {
            setDetailLoading(false);
        }
    };

    const columns: any[] = [
        {
            title: playerRecordLang('common.time'),
            dataIndex: 'createTime',
            key: 'time',
            width: 130,
            render: (t: string | null) => (
                <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--ec-font-xs)' }}>
                    {t
                        ? new Date(t).toLocaleString('zh-CN', {
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                          })
                        : '-'}
                </span>
            ),
        },
        {
            title: playerRecordLang('common.game'),
            dataIndex: 'game',
            key: 'game',
            width: 140,
            render: (g: string, record: any) => {
                const c = getGameColor(g);
                return (
                    <span
                        style={{
                            fontSize: 'var(--ec-font-xs)',
                            fontWeight: 500,
                            color: c,
                            background: `${c}14`,
                            padding: '2px 8px',
                            borderRadius: 4,
                        }}
                    >
                        {record.gameName || formatGameName(g)}
                    </span>
                );
            },
        },
        {
            title: playerRecordLang('common.map'),
            dataIndex: 'map',
            key: 'map',
            ellipsis: true,
            render: (_m: string | null, record: any) => {
                const cleaned = getDisplayMapName(record);
                if (!cleaned)
                    return (
                        <span style={{ color: textMuted, fontSize: 'var(--ec-font-xs)' }}>-</span>
                    );
                return <span style={{ fontSize: 'var(--ec-font-xs)' }}>{cleaned || '-'}</span>;
            },
        },
        {
            title: playerRecordLang('common.kills'),
            dataIndex: 'kill',
            key: 'kill',
            width: 60,
            align: 'center' as const,
            render: (v: number) => (
                <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--ec-font-sm)' }}>
                    {v ?? 0}
                </span>
            ),
        },
        {
            title: playerRecordLang('common.assists'),
            dataIndex: 'assisting',
            key: 'assisting',
            width: 60,
            align: 'center' as const,
            render: (v: number) => (
                <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--ec-font-sm)' }}>
                    {v ?? 0}
                </span>
            ),
        },
        {
            title: playerRecordLang('common.result'),
            dataIndex: 'win',
            key: 'win',
            width: 70,
            align: 'center' as const,
            render: (win: boolean | null | undefined) => {
                if (win === true) {
                    return (
                        <span
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                fontWeight: 600,
                                color: '#389e0d',
                                background: isDark
                                    ? 'rgba(82,196,26,0.12)'
                                    : 'rgba(82,196,26,0.08)',
                                padding: '2px 10px',
                                borderRadius: 4,
                                border: `1px solid ${isDark ? 'rgba(82,196,26,0.2)' : 'rgba(82,196,26,0.15)'}`,
                            }}
                        >
                            {playerRecordLang('common.victory')}
                        </span>
                    );
                }
                if (win === false) {
                    return (
                        <span
                            style={{
                                fontSize: 'var(--ec-font-xs)',
                                fontWeight: 500,
                                color: textMuted,
                                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                                padding: '2px 10px',
                                borderRadius: 4,
                                border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
                            }}
                        >
                            {playerRecordLang('common.defeat')}
                        </span>
                    );
                }
                return (
                    <span
                        style={{ fontSize: 'var(--ec-font-xs)', fontWeight: 500, color: textMuted }}
                    >
                        -
                    </span>
                );
            },
        },
        {
            title: '',
            key: 'detail',
            width: 48,
            align: 'center' as const,
            render: (_: any, record: LastPlayedRecord) => {
                if (!isBedWarsGame(record.game) && !isSkyWarsGame(record.game)) return null;
                return (
                    <Tooltip
                        title={
                            playerRecordLang('recent.viewDetail') ||
                            playerRecordLang('matchI18n.auto106')
                        }
                    >
                        <EyeOutlined
                            style={{
                                fontSize: 'var(--ec-font-sm)',
                                color: accent,
                                cursor: 'pointer',
                                opacity: detailLoading ? 0.4 : 1,
                            }}
                            onClick={e => {
                                e.stopPropagation();
                                handleEyeClick(record as any);
                            }}
                        />
                    </Tooltip>
                );
            },
        },
    ];

    const title = filterGame
        ? playerRecordLang('recent.titleWithGame', { game: formatGameName(filterGame) })
        : playerRecordLang('recent.title');
    const tableLoading = Boolean((loading || recentLoading) && filtered.length === 0);
    const serverPaginationEnabled = usesServerPagedBedwars && Boolean(onRecentPageChange);
    const paginationProps = {
        current: recentPage,
        pageSize: recentPageSize,
        total: recentTotal,
        size: 'small' as const,
        showSizeChanger: false,
        onChange: (nextPage: number) => onRecentPageChange?.(nextPage),
    };

    if (tableLoading)
        return (
            <DataCard title={title}>
                <Skeleton active paragraph={{ rows: 3 }} />
            </DataCard>
        );

    const contentNode = isMobile ? (
        <DataCard title={title}>
            {filtered.length === 0 ? (
                <EmptyDataState message={playerRecordLang('recent.noRecords')} />
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {filtered.map((r, i) => {
                        const gc = getGameColor(r.game);
                        return (
                            <div
                                key={r.sessionId || `${r.createTime}-${i}`}
                                style={{
                                    padding: '12px 14px',
                                    borderRadius: 10,
                                    background: subtleBg,
                                    border: `1px solid ${border}`,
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
                                    <span
                                        style={{
                                            fontSize: 'var(--ec-font-xs)',
                                            fontWeight: 500,
                                            color: gc,
                                            background: `${gc}14`,
                                            padding: '2px 8px',
                                            borderRadius: 4,
                                        }}
                                    >
                                        {r.gameName || formatGameName(r.game)}
                                    </span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        {r.win === true ? (
                                            <span
                                                style={{
                                                    fontSize: 10,
                                                    fontWeight: 600,
                                                    color: '#389e0d',
                                                    background: 'rgba(82,196,26,0.1)',
                                                    padding: '2px 8px',
                                                    borderRadius: 4,
                                                }}
                                            >
                                                {playerRecordLang('common.victory')}
                                            </span>
                                        ) : r.win === false ? (
                                            <span
                                                style={{
                                                    fontSize: 10,
                                                    fontWeight: 500,
                                                    color: textMuted,
                                                    background: 'rgba(255,255,255,0.04)',
                                                    padding: '2px 8px',
                                                    borderRadius: 4,
                                                }}
                                            >
                                                {playerRecordLang('common.defeat')}
                                            </span>
                                        ) : (
                                            <span
                                                style={{
                                                    fontSize: 10,
                                                    fontWeight: 500,
                                                    color: textMuted,
                                                }}
                                            >
                                                -
                                            </span>
                                        )}
                                        {(isBedWarsGame(r.game) || isSkyWarsGame(r.game)) && (
                                            <EyeOutlined
                                                style={{
                                                    fontSize: 'var(--ec-font-xs)',
                                                    color: accent,
                                                    cursor: 'pointer',
                                                    opacity: detailLoading ? 0.4 : 1,
                                                }}
                                                onClick={() => handleEyeClick(r)}
                                            />
                                        )}
                                    </div>
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        flexWrap: 'wrap',
                                        gap: 4,
                                    }}
                                >
                                    <span
                                        style={{ fontSize: 'var(--ec-font-xs)', color: textMuted }}
                                    >
                                        {r.createTime
                                            ? new Date(r.createTime).toLocaleString('zh-CN', {
                                                  month: '2-digit',
                                                  day: '2-digit',
                                                  hour: '2-digit',
                                                  minute: '2-digit',
                                              })
                                            : '-'}
                                    </span>
                                    <span
                                        style={{
                                            fontSize: 'var(--ec-font-xs)',
                                            color: textSecondary,
                                        }}
                                    >
                                        {playerRecordLang('recent.killAssist', {
                                            kills: r.kill ?? 0,
                                            assists: r.assisting ?? 0,
                                        })}
                                    </span>
                                </div>
                                {getDisplayMapName(r as any) && (
                                    <div
                                        style={{
                                            marginTop: 4,
                                            fontSize: 'var(--ec-font-xs)',
                                            color: textMuted,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {getDisplayMapName(r as any)}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {serverPaginationEnabled && recentTotal > recentPageSize && (
                        <Pagination
                            {...paginationProps}
                            style={{ alignSelf: 'center', marginTop: 4 }}
                        />
                    )}
                </div>
            )}
        </DataCard>
    ) : (
        <DataCard title={title} noPad>
            {filtered.length === 0 ? (
                <div style={{ padding: '0 20px' }}>
                    <EmptyDataState message={playerRecordLang('recent.noRecords')} />
                </div>
            ) : (
                <Table<any>
                    dataSource={filtered}
                    columns={columns}
                    rowKey={(record, i) => String(record.sessionId || `${record.createTime}-${i}`)}
                    loading={loading || recentLoading}
                    pagination={
                        serverPaginationEnabled ? paginationProps : { pageSize: 10, size: 'small' }
                    }
                    size="small"
                    style={{ padding: '0 4px' }}
                />
            )}
        </DataCard>
    );

    return (
        <>
            {contentNode}

            {detail && detail.game === 'bedwars' && (
                <BedWarsMatchDetail
                    key={detail.sessionId}
                    sessionId={detail.sessionId}
                    game="bedwars"
                    open={true}
                    onClose={() => setDetail(null)}
                    currentEcid={currentEcid}
                />
            )}
            {detail && detail.game === 'sw' && (
                <SkyWarsMatchDetail
                    key={detail.sessionId}
                    sessionId={detail.sessionId}
                    game="sw"
                    open={true}
                    onClose={() => setDetail(null)}
                    currentEcid={currentEcid}
                />
            )}
        </>
    );
};

export default RecentPlayedTable;
