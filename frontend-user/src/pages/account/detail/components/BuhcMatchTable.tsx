import React, { useState, useCallback } from 'react';
import { Table, Tag, Descriptions, Skeleton } from 'antd';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';
import { fetchData } from '@common/axiosConfig';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type { ApiResponse, BuhcMatch, BuhcMatchDetail } from '../../../../types/gameData';
import { ResponsiveDrawer } from '@common/components/Overlay';

interface BuhcMatchTableProps {
    ecid: string;
    matches: BuhcMatch[];
    total: number;
    page: number;
    loading?: boolean;
    onPageChange: (page: number) => void;
}

const BuhcMatchTable: React.FC<BuhcMatchTableProps> = ({
    ecid,
    matches,
    total,
    page,
    loading,
    onPageChange,
}) => {
    const [detailVisible, setDetailVisible] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);
    const [matchDetail, setMatchDetail] = useState<BuhcMatchDetail | null>(null);

    const openDetail = useCallback(
        async (sessionId: string) => {
            setDetailLoading(true);
            setDetailVisible(true);
            try {
                const result = await fetchData<ApiResponse<BuhcMatchDetail>>({
                    url: '/ec/gamedata/buhc-detail',
                    method: 'GET',
                    data: { ecid, sessionId },
                });
                setMatchDetail(result.EPF_code === 200 ? (result.data ?? null) : null);
            } finally {
                setDetailLoading(false);
            }
        },
        [ecid]
    );

    const columns = [
        {
            title: playerRecordLang('common.time'),
            dataIndex: 'startTime',
            key: 'time',
            width: 140,
            render: (t: string) =>
                t
                    ? new Date(t).toLocaleString('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                      })
                    : '-',
        },
        {
            title: playerRecordLang('common.mode'),
            dataIndex: 'gameType',
            key: 'mode',
            width: 100,
            render: (v: string) => (
                <Tag color="orange" style={{ borderRadius: 4, border: 'none' }}>
                    {v || '-'}
                </Tag>
            ),
        },
        {
            title: playerRecordLang('common.players'),
            dataIndex: 'totalPlayers',
            key: 'players',
            width: 70,
            align: 'center' as const,
            render: (n: number) => `${n || 0} ${playerRecordLang('common.person')}`,
        },
        {
            title: playerRecordLang('common.detail'),
            key: 'action',
            width: 70,
            render: (_: unknown, record: BuhcMatch) => (
                <a
                    onClick={() => openDetail(record.sessionId)}
                    style={{ fontSize: 'var(--ec-font-xs)' }}
                >
                    {playerRecordLang('common.view')}
                </a>
            ),
        },
    ];

    const playerColumns = [
        {
            title: playerRecordLang('common.player'),
            dataIndex: 'ecid',
            key: 'player',
            render: (v: string, r: any) => r.playerAlias || v || '-',
        },
        {
            title: playerRecordLang('common.kills'),
            dataIndex: 'kills',
            key: 'kills',
            width: 60,
            align: 'center' as const,
        },
        {
            title: playerRecordLang('common.damage'),
            dataIndex: 'totalDamaged',
            key: 'dmg',
            width: 70,
            render: (_: number, r: any) => {
                const value = r.totalDamaged ?? r.damageHurt;
                return value != null ? Math.round(value) : '-';
            },
        },
        {
            title: playerRecordLang('common.score'),
            dataIndex: 'winRounds',
            key: 'score',
            width: 70,
            render: (v: number, r: any) => (v != null ? `${v}W / ${r.loseRounds ?? 0}L` : '-'),
        },
        { title: playerRecordLang('common.coins'), dataIndex: 'addCoins', key: 'coins', width: 60 },
        {
            title: playerRecordLang('common.result'),
            dataIndex: 'winTeam',
            key: 'win',
            width: 60,
            render: (w: boolean) => (
                <Tag
                    color={w ? 'success' : 'default'}
                    style={{ borderRadius: 4, border: 'none', fontSize: 'var(--ec-font-xs)' }}
                >
                    {w ? playerRecordLang('common.win') : playerRecordLang('common.lose')}
                </Tag>
            ),
        },
    ];

    if (loading) {
        return (
            <DataCard title={playerRecordLang('buhc.records')}>
                <Skeleton active paragraph={{ rows: 2 }} />
            </DataCard>
        );
    }

    return (
        <>
            <DataCard
                title={playerRecordLang('buhc.records')}
                extra={playerRecordLang('buhc.recent180Days')}
                noPad
            >
                {matches.length === 0 ? (
                    <div style={{ padding: '0 20px' }}>
                        <EmptyDataState message={playerRecordLang('buhc.noRecords')} />
                    </div>
                ) : (
                    <Table
                        dataSource={matches}
                        columns={columns}
                        rowKey="sessionId"
                        pagination={{
                            current: page,
                            total,
                            pageSize: 5,
                            onChange: onPageChange,
                            size: 'small',
                        }}
                        size="small"
                        style={{ padding: '0 4px' }}
                    />
                )}
            </DataCard>

            <ResponsiveDrawer
                size="large"
                title={playerRecordLang('buhc.matchDetail')}
                open={detailVisible}
                onClose={() => setDetailVisible(false)}
            >
                {detailLoading ? (
                    <Skeleton active />
                ) : matchDetail ? (
                    <>
                        <Descriptions size="small" bordered column={2} style={{ marginBottom: 16 }}>
                            <Descriptions.Item label={playerRecordLang('common.mode')}>
                                {matchDetail.match.gameType}
                            </Descriptions.Item>
                            <Descriptions.Item label={playerRecordLang('common.players')}>
                                {matchDetail.match.totalPlayers} {playerRecordLang('common.person')}
                            </Descriptions.Item>
                            <Descriptions.Item label={playerRecordLang('common.start')}>
                                {matchDetail.match.startTime
                                    ? new Date(matchDetail.match.startTime).toLocaleString('zh-CN')
                                    : '-'}
                            </Descriptions.Item>
                            <Descriptions.Item label={playerRecordLang('common.end')}>
                                {matchDetail.match.endTime
                                    ? new Date(matchDetail.match.endTime).toLocaleString('zh-CN')
                                    : '-'}
                            </Descriptions.Item>
                        </Descriptions>
                        <Table
                            dataSource={matchDetail.playerRecords ?? matchDetail.players ?? []}
                            columns={playerColumns}
                            rowKey={(r: any) => r.ecid || r.ecId || r.id}
                            pagination={false}
                            size="small"
                        />
                    </>
                ) : (
                    <EmptyDataState message={playerRecordLang('buhc.loadFailed')} />
                )}
            </ResponsiveDrawer>
        </>
    );
};

export default BuhcMatchTable;
