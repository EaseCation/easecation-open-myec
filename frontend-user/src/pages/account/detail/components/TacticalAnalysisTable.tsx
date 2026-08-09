import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Grid, Input, Pagination, Skeleton, Table, Tag, Tooltip, theme } from 'antd';
import { LockOutlined, ThunderboltOutlined } from '@ant-design/icons';
import type {
    ReplayRecordDataDto,
    ReplayRecordListDataDto,
    ReplayRecordListDataDtoDataItem,
} from '@easecation/ecapi-sdk';
import type { TacticalAnalysisAccess } from '@ecuc/shared/types/tactical-analysis.types';
import { useNavigate } from 'react-router';
import { useTheme } from '@common/contexts/ThemeContext';
import { gLang } from '@common/language';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import {
    createRecentReplayTimeRange,
    getReplayRecord,
    getTacticalAnalysisAccess,
    listReplayRecords,
} from '../../../../services/replay.service';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import { formatGameName } from '../../../../utils/formatGameName';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';

const { useBreakpoint } = Grid;
const VIP_DETAIL_URL = 'https://wiki.easecation.net/%E4%BC%9A%E5%91%98%E4%B8%AD%E5%BF%83';

interface TacticalAnalysisTableProps {
    ecid: string;
    access?: TacticalAnalysisAccess | null;
    accessLoading?: boolean;
    records?: ReplayRecordListDataDto | null;
    recordsLoading?: boolean;
    onRecordsPageChange?: (page: number) => void | Promise<void>;
}

const formatReplayTime = (value: string | null): string =>
    value
        ? new Date(value).toLocaleString('zh-CN', {
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '-';

const getMapName = (record: ReplayRecordListDataDtoDataItem): string => {
    const fromName = record.mapNameZh || record.mapNameEn;
    if (fromName) return fromName.replace(/\$\$/g, '').trim();
    return (record.map || '-').replace(/\$\$/g, '').trim();
};

const toReplayListItem = (record: ReplayRecordDataDto): ReplayRecordListDataDtoDataItem => ({
    recordId: record.recordId,
    game: record.game,
    map: record.map,
    mapNameZh: record.mapNameZh,
    mapNameEn: record.mapNameEn,
    createTime: record.createTime,
    uploadTime: record.uploadTime,
    archiveAvailable: record.archiveAvailable,
});

const getAccessCopy = (
    access: TacticalAnalysisAccess
): { title: string; desc: string; empty: string } => {
    if (access.accessType === 'vip4' || access.accessType === 'admin') {
        return {
            title:
                access.accessType === 'admin'
                    ? gLang('tacticalAnalysis.access.adminTitle')
                    : gLang('tacticalAnalysis.access.vip4Title'),
            desc: gLang('tacticalAnalysis.access.vip4Desc'),
            empty: gLang('tacticalAnalysis.access.vip4Empty'),
        };
    }
    if (access.accessType === 'vip3') {
        return {
            title: gLang('tacticalAnalysis.access.vip3Title'),
            desc: gLang('tacticalAnalysis.access.vip3Desc'),
            empty: gLang('tacticalAnalysis.access.vip3Empty'),
        };
    }
    return {
        title: gLang('tacticalAnalysis.access.lockedTitle'),
        desc: gLang('tacticalAnalysis.access.lockedDesc'),
        empty: '',
    };
};

const TacticalAnalysisTable: React.FC<TacticalAnalysisTableProps> = ({
    ecid,
    access: controlledAccess,
    accessLoading: controlledAccessLoading,
    records: controlledRecords,
    recordsLoading: controlledRecordsLoading,
    onRecordsPageChange,
}) => {
    const navigate = useNavigate();
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const { token } = theme.useToken();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const isCompactMobile = !screens.sm;
    const { message: messageApi } = App.useApp();
    const [internalAccess, setInternalAccess] = useState<TacticalAnalysisAccess | null>(null);
    const [internalAccessLoading, setInternalAccessLoading] = useState(false);
    const [internalLoading, setInternalLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [internalRecords, setInternalRecords] = useState<ReplayRecordListDataDto | null>(null);
    const [replaySearch, setReplaySearch] = useState('');
    const [searchedRecord, setSearchedRecord] = useState<ReplayRecordListDataDtoDataItem | null>(
        null
    );
    const [searchLoading, setSearchLoading] = useState(false);
    const isAccessControlled = controlledAccess !== undefined;
    const isRecordsControlled = controlledRecords !== undefined;
    const access = isAccessControlled ? controlledAccess : internalAccess;
    const accessLoading = isAccessControlled
        ? Boolean(controlledAccessLoading)
        : internalAccessLoading;
    const records = isRecordsControlled ? controlledRecords : internalRecords;
    const loading = isRecordsControlled ? Boolean(controlledRecordsLoading) : internalLoading;

    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const accent = isBO ? palette.accent : token.colorPrimary;
    const border = isBO ? palette.border : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    const surface = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.018)';
    const panelBg = 'var(--ec-surface-alt)';
    const textMuted = isBO ? palette.textMuted : isDark ? '#6b7280' : '#8c8c8c';
    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';

    const accessCopy = useMemo(() => (access ? getAccessCopy(access) : null), [access]);

    const loadAccess = useCallback(async () => {
        if (!ecid || isAccessControlled) return;
        setInternalAccessLoading(true);
        try {
            const data = await getTacticalAnalysisAccess(ecid);
            setInternalAccess(data);
        } catch (error: any) {
            messageApi.error(error?.message || gLang('tacticalAnalysis.access.fetchFailed'));
        } finally {
            setInternalAccessLoading(false);
        }
    }, [ecid, isAccessControlled, messageApi]);

    const loadRecords = useCallback(
        async (targetPage = 1, currentAccess = access) => {
            if (!currentAccess?.canUse || !ecid) return;
            if (isRecordsControlled) {
                await onRecordsPageChange?.(targetPage);
                setPage(targetPage);
                return;
            }
            setInternalLoading(true);
            try {
                const data = await listReplayRecords(ecid, {
                    ...createRecentReplayTimeRange(currentAccess.replayDays ?? 180),
                    current: targetPage,
                    pageSize: 5,
                    gamePrefix: 'bedwars',
                });
                setInternalRecords(previous =>
                    targetPage > 1 && previous
                        ? {
                              ...data,
                              data: [...previous.data, ...data.data],
                          }
                        : data
                );
                setPage(data.current || targetPage);
            } catch (error: any) {
                messageApi.error(
                    error?.message || playerRecordLang('recent.fetchReplayRecordsFailed')
                );
            } finally {
                setInternalLoading(false);
            }
        },
        [access, ecid, isRecordsControlled, messageApi, onRecordsPageChange]
    );

    useEffect(() => {
        if (isAccessControlled) return;
        setInternalRecords(null);
        setPage(1);
        void loadAccess();
    }, [isAccessControlled, loadAccess]);

    useEffect(() => {
        if (!isRecordsControlled && access?.canUse) {
            void loadRecords(1, access);
        }
    }, [access, isRecordsControlled, loadRecords]);

    const openReplay = useCallback(
        (recordId: number) => {
            navigate(`/account/${encodeURIComponent(ecid)}/replay/${recordId}`);
        },
        [ecid, navigate]
    );

    const searchReplay = useCallback(
        async (value: string) => {
            const normalizedValue = value.trim().replace(/^#/, '');
            setReplaySearch(value);
            if (!normalizedValue) {
                setSearchedRecord(null);
                return;
            }
            if (
                !/^[1-9]\d*$/.test(normalizedValue) ||
                !Number.isSafeInteger(Number(normalizedValue))
            ) {
                messageApi.warning(gLang('replayViewer.recordSearchInvalid'));
                return;
            }

            setSearchLoading(true);
            try {
                const record = await getReplayRecord(Number(normalizedValue), ecid);
                setSearchedRecord(toReplayListItem(record));
            } catch {
                setSearchedRecord(null);
                messageApi.error(gLang('replayViewer.recordSearchNotFound'));
            } finally {
                setSearchLoading(false);
            }
        },
        [ecid, messageApi]
    );

    const columns = useMemo(
        () => [
            {
                title: playerRecordLang('common.time'),
                dataIndex: 'createTime',
                key: 'time',
                width: 130,
                render: (value: string | null) => (
                    <span
                        style={{
                            fontSize: 'var(--ec-font-xs)',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {formatReplayTime(value)}
                    </span>
                ),
            },
            {
                title: playerRecordLang('common.game'),
                dataIndex: 'game',
                key: 'game',
                width: 120,
                render: (game: string) => (
                    <Tag
                        color="orange"
                        style={{ borderRadius: 6, border: 'none', marginInlineEnd: 0 }}
                    >
                        {formatGameName(game)}
                    </Tag>
                ),
            },
            {
                title: playerRecordLang('common.map'),
                key: 'map',
                ellipsis: true,
                render: (_: unknown, record: ReplayRecordListDataDtoDataItem) => (
                    <span style={{ fontSize: 'var(--ec-font-xs)' }}>
                        {getMapName(record) || '-'}
                    </span>
                ),
            },
            {
                title: playerRecordLang('recent.replayAvailability'),
                dataIndex: 'archiveAvailable',
                key: 'archiveAvailable',
                width: 90,
                align: 'center' as const,
                render: (available: boolean) => (
                    <Tag
                        color={available ? 'success' : 'default'}
                        style={{ borderRadius: 6, marginInlineEnd: 0 }}
                    >
                        {available
                            ? playerRecordLang('recent.available')
                            : playerRecordLang('recent.mayUnavailable')}
                    </Tag>
                ),
            },
            {
                title: '',
                key: 'action',
                width: 110,
                align: 'right' as const,
                render: (_: unknown, record: ReplayRecordListDataDtoDataItem) => (
                    <Tooltip
                        title={
                            record.archiveAvailable
                                ? playerRecordLang('recent.tacticalAnalysis')
                                : playerRecordLang('recent.replayMayNeedArchive')
                        }
                    >
                        <Button
                            type="primary"
                            size="small"
                            icon={<ThunderboltOutlined />}
                            onClick={() => openReplay(record.recordId)}
                            style={{ borderRadius: 999 }}
                        >
                            {playerRecordLang('recent.openTacticalAnalysis')}
                        </Button>
                    </Tooltip>
                ),
            },
        ],
        [openReplay]
    );

    const title = (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ThunderboltOutlined style={{ color: accent }} />
            {playerRecordLang('recent.tacticalAnalysis')}
        </span>
    );

    if (accessLoading && !access) {
        return (
            <DataCard title={title} extra={gLang('tacticalAnalysis.access.loading')}>
                <Skeleton active paragraph={{ rows: 3 }} />
            </DataCard>
        );
    }

    if (!access?.canUse) {
        return (
            <DataCard title={title} extra={gLang('tacticalAnalysis.access.introExtra')}>
                <div
                    style={{
                        display: 'grid',
                        gap: 14,
                        padding: isMobile ? '14px 12px' : '18px',
                        border: `1px solid ${border}`,
                        borderRadius: 12,
                        background: panelBg,
                    }}
                >
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                        <span
                            style={{
                                display: 'grid',
                                width: 38,
                                height: 38,
                                placeItems: 'center',
                                borderRadius: 10,
                                background: `${accent}18`,
                                color: accent,
                                flex: '0 0 auto',
                            }}
                        >
                            <LockOutlined />
                        </span>
                        <div style={{ minWidth: 0 }}>
                            <div
                                style={{
                                    color: textPrimary,
                                    fontSize: 'var(--ec-font-md)',
                                    fontWeight: 800,
                                }}
                            >
                                {accessCopy?.title || gLang('tacticalAnalysis.access.lockedTitle')}
                            </div>
                            <div
                                style={{
                                    marginTop: 5,
                                    color: textSecondary,
                                    fontSize: 'var(--ec-font-xs)',
                                    lineHeight: 1.75,
                                }}
                            >
                                {accessCopy?.desc}
                            </div>
                        </div>
                    </div>
                    <div
                        style={{
                            display: 'grid',
                            gap: 8,
                            color: textSecondary,
                            fontSize: 'var(--ec-font-xs)',
                            lineHeight: 1.7,
                        }}
                    >
                        <span>{gLang('tacticalAnalysis.access.featureReplay')}</span>
                        <span>{gLang('tacticalAnalysis.access.featurePrediction')}</span>
                        <span>{gLang('tacticalAnalysis.access.featureImpact')}</span>
                        <span>{gLang('tacticalAnalysis.access.featureRating')}</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <Tag color="gold" style={{ borderRadius: 999, marginInlineEnd: 0 }}>
                            {gLang('tacticalAnalysis.access.vip4Benefit')}
                        </Tag>
                        <Tag color="blue" style={{ borderRadius: 999, marginInlineEnd: 0 }}>
                            {gLang('tacticalAnalysis.access.vip3Benefit')}
                        </Tag>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <Button
                            type="primary"
                            onClick={() =>
                                window.open(VIP_DETAIL_URL, '_blank', 'noopener,noreferrer')
                            }
                            style={{ borderRadius: 999 }}
                        >
                            {gLang('tacticalAnalysis.vipDetail')}
                        </Button>
                    </div>
                </div>
            </DataCard>
        );
    }

    const dataSource = searchedRecord ? [searchedRecord] : (records?.data ?? []);

    return (
        <DataCard
            title={title}
            extra={gLang('tacticalAnalysis.access.listScopeHint')}
            noPad={!isMobile}
        >
            <div style={{ padding: isMobile ? 0 : '0 4px 12px' }}>
                {accessCopy && (
                    <div
                        style={{
                            margin: isMobile ? '0 0 12px' : '0 16px 12px',
                            padding: '12px 14px',
                            border: `1px solid ${border}`,
                            borderRadius: 12,
                            background: panelBg,
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 12,
                            alignItems: isMobile ? 'stretch' : 'center',
                            flexDirection: isMobile ? 'column' : 'row',
                        }}
                    >
                        <div style={{ minWidth: 0 }}>
                            <div
                                style={{
                                    color: textPrimary,
                                    fontWeight: 800,
                                    fontSize: 'var(--ec-font-sm)',
                                }}
                            >
                                {accessCopy.title}
                            </div>
                            <div
                                style={{
                                    color: textSecondary,
                                    fontSize: 'var(--ec-font-xs)',
                                    marginTop: 4,
                                }}
                            >
                                {accessCopy.desc}
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <Tag
                                color="processing"
                                style={{ borderRadius: 999, marginInlineEnd: 0 }}
                            >
                                {access.replayDays === null
                                    ? gLang('tacticalAnalysis.access.rangeAll')
                                    : gLang('tacticalAnalysis.access.rangeDays', {
                                          days: access.replayDays,
                                      })}
                            </Tag>
                        </div>
                    </div>
                )}

                <div style={{ margin: isMobile ? '0 0 12px' : '0 16px 12px' }}>
                    <Input.Search
                        allowClear
                        value={replaySearch}
                        inputMode="numeric"
                        placeholder={gLang('replayViewer.recordSearchPlaceholder')}
                        enterButton={gLang('replayViewer.recordSearchButton')}
                        loading={searchLoading}
                        onChange={event => {
                            const value = event.target.value;
                            setReplaySearch(value);
                            setSearchedRecord(null);
                        }}
                        onSearch={searchReplay}
                    />
                </div>

                {loading && !records ? (
                    <div style={{ padding: isMobile ? 0 : '0 20px 18px' }}>
                        <Skeleton active paragraph={{ rows: 2 }} />
                    </div>
                ) : dataSource.length === 0 ? (
                    <div style={{ padding: isMobile ? 0 : '0 20px 18px' }}>
                        <EmptyDataState
                            message={
                                accessCopy?.empty || playerRecordLang('recent.tacticalUnavailable')
                            }
                        />
                    </div>
                ) : isMobile ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {dataSource.map(record => (
                            <div
                                key={record.recordId}
                                style={{
                                    padding: isCompactMobile ? '12px' : '12px 14px',
                                    borderRadius: 12,
                                    border: `1px solid ${border}`,
                                    background: surface,
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: isCompactMobile ? 'stretch' : 'flex-start',
                                        flexDirection: isCompactMobile ? 'column' : 'row',
                                        gap: 10,
                                    }}
                                >
                                    <div style={{ minWidth: 0 }}>
                                        <div
                                            style={{
                                                fontSize: 'var(--ec-font-sm)',
                                                fontWeight: 700,
                                                lineHeight: 1.45,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {getMapName(record) || formatGameName(record.game)}
                                        </div>
                                        <div
                                            style={{
                                                marginTop: 4,
                                                fontSize: 'var(--ec-font-xs)',
                                                color: textMuted,
                                            }}
                                        >
                                            {formatReplayTime(record.createTime)} · #
                                            {record.recordId}
                                        </div>
                                    </div>
                                    <Button
                                        type="primary"
                                        size="small"
                                        icon={<ThunderboltOutlined />}
                                        onClick={() => openReplay(record.recordId)}
                                        block={isCompactMobile}
                                        style={{ flex: '0 0 auto', borderRadius: 999 }}
                                    >
                                        {playerRecordLang('recent.openTacticalAnalysis')}
                                    </Button>
                                </div>
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                        marginTop: 9,
                                        color: textSecondary,
                                        fontSize: 'var(--ec-font-xs)',
                                    }}
                                >
                                    <span>{formatGameName(record.game)}</span>
                                    <Tag
                                        color={record.archiveAvailable ? 'success' : 'default'}
                                        style={{ borderRadius: 999, marginInlineEnd: 0 }}
                                    >
                                        {record.archiveAvailable
                                            ? playerRecordLang('recent.available')
                                            : playerRecordLang('recent.mayUnavailable')}
                                    </Tag>
                                </div>
                            </div>
                        ))}
                        {!searchedRecord &&
                            records &&
                            records.totalPages > 1 &&
                            isRecordsControlled && (
                                <Pagination
                                    current={records.current || page}
                                    pageSize={records.pageSize || 5}
                                    total={records.total || 0}
                                    size="small"
                                    showSizeChanger={false}
                                    onChange={nextPage => loadRecords(nextPage)}
                                    style={{ alignSelf: 'center', marginTop: 2 }}
                                />
                            )}
                        {!searchedRecord &&
                            records &&
                            records.totalPages > 1 &&
                            !isRecordsControlled && (
                                <Button
                                    block
                                    loading={loading}
                                    onClick={() => loadRecords(page + 1)}
                                    disabled={page >= records.totalPages}
                                    style={{ borderRadius: 999 }}
                                >
                                    {playerRecordLang('recent.loadMoreTactical')}
                                </Button>
                            )}
                    </div>
                ) : (
                    <Table<ReplayRecordListDataDtoDataItem>
                        dataSource={dataSource}
                        columns={columns}
                        rowKey="recordId"
                        loading={loading}
                        size="small"
                        pagination={
                            searchedRecord
                                ? false
                                : {
                                      current: records?.current || page,
                                      pageSize: records?.pageSize || 5,
                                      total: records?.total || 0,
                                      size: 'small',
                                      onChange: nextPage => loadRecords(nextPage),
                                  }
                        }
                        style={{ padding: '0 4px 4px' }}
                    />
                )}
            </div>
        </DataCard>
    );
};

export default TacticalAnalysisTable;
