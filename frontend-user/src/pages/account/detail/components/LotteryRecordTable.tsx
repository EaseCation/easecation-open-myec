import React from 'react';
import { Pagination, Table, Skeleton, Grid } from 'antd';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';
import { formatItemName } from '../../../../utils/formatItemName';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type { LotteryRecord } from '../../../../types/gameData';

const { useBreakpoint } = Grid;

interface LotteryRecordTableProps {
    records: LotteryRecord[];
    loading?: boolean;
    merchLang?: Record<string, string>;
    page?: number;
    pageSize?: number;
    total?: number;
    onPageChange?: (page: number) => void;
}

const LotteryRecordTable: React.FC<LotteryRecordTableProps> = ({
    records,
    loading,
    merchLang,
    page = 1,
    pageSize = 10,
    total = records.length,
    onPageChange,
}) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const textMuted = isBO ? palette.textMuted : isDark ? '#6b7280' : '#8c8c8c';
    const textPrimary = isBO ? palette.textPrimary : isDark ? '#f4f7fb' : '#1f1f1f';
    const textSecondary = isBO ? palette.textSecondary : isDark ? '#9ca3af' : '#595959';
    const border = isBO ? palette.border : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    const subtleBg = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.01)';


    // Translate item using API data + local fallback
    const translateItem = (raw: string): { name: string; isFormatted: boolean } => {
        if (!raw) return { name: '-', isFormatted: false };
        const colonIdx = raw.indexOf(':');
        let itemId = raw;
        let suffix = '';
        if (colonIdx > 0) {
            itemId = raw.substring(0, colonIdx);
            const afterColon = raw.substring(colonIdx + 1);
            const num = Number(afterColon);
            if (Number.isFinite(num) && num > 0 && num < 1000000) suffix = ' ' + afterColon;
        }
        if (merchLang) {
            // Try exact match
            if (merchLang[itemId]) return { name: merchLang[itemId] + suffix, isFormatted: true };
            // Try with 'shop.' prefix
            if (merchLang['shop.' + itemId]) return { name: merchLang['shop.' + itemId] + suffix, isFormatted: true };
            // Try without trailing numeric segment (e.g. addition.ticket.exp.15 -> addition.ticket.exp)
            const dotIdx = itemId.lastIndexOf('.');
            if (dotIdx > 0) {
                const tail = itemId.substring(dotIdx + 1);
                if (/^\d+$/.test(tail)) {
                    const base = itemId.substring(0, dotIdx);
                    if (merchLang[base]) return { name: merchLang[base] + suffix, isFormatted: true };
                    if (merchLang['shop.' + base]) return { name: merchLang['shop.' + base] + suffix, isFormatted: true };
                }
            }
        }
        // Fallback to local formatItemName
        return formatItemName(raw);
    };

    const columns = [
        { title: playerRecordLang('common.time'), dataIndex: 'time', key: 'time', width: 130, render: (t: string) => <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--ec-font-xs)' }}>{t ? new Date(t).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}</span> },
        { title: playerRecordLang('common.type'), dataIndex: 'mainExchange', key: 'type', width: 130, render: (v: string) => { if (!v) return '-'; const { name, isFormatted } = translateItem(v); return <span style={{ fontSize: 'var(--ec-font-xs)', fontWeight: isFormatted ? 500 : 400, color: isFormatted ? textPrimary : textMuted }}>{name}</span>; } },
        { title: playerRecordLang('lottery.gainedItems'), dataIndex: 'gain', key: 'gain', render: (gain: string[]) => { if (!gain?.length) return <span style={{ color: textMuted, fontSize: 'var(--ec-font-xs)' }}>{playerRecordLang('lottery.noItems')}</span>; return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{gain.map((g, i) => { const { name, isFormatted } = translateItem(g); return <span key={i} style={{ fontSize: 'var(--ec-font-xs)', color: isFormatted ? textPrimary : textMuted, background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)', padding: '2px 8px', borderRadius: 4, border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}` }}>{name}</span>; })}</div>; } },
    ];

    if (loading && records.length === 0) {
        return <DataCard title={playerRecordLang('lottery.title')}><Skeleton active paragraph={{ rows: 2 }} /></DataCard>;
    }

    const paginationProps = {
        current: page,
        pageSize,
        total,
        size: 'small' as const,
        showSizeChanger: false,
        onChange: (nextPage: number) => onPageChange?.(nextPage),
    };

    if (isMobile) {
        return (
            <DataCard title={playerRecordLang('lottery.title')} extra={playerRecordLang('lottery.recent30Days')}>
                {records.length === 0 ? <EmptyDataState message={playerRecordLang('lottery.noRecords')} />
                : <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {records.map((r, i) => {
                        const { name: typeName, isFormatted: typeFormatted } = translateItem(r.mainExchange);
                        return (
                            <div key={r.id || i} style={{ padding: '12px 14px', borderRadius: 10, background: subtleBg, border: `1px solid ${border}` }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                    <span style={{ fontSize: 'var(--ec-font-xs)', fontWeight: typeFormatted ? 500 : 400, color: typeFormatted ? textPrimary : textMuted }}>{typeName}</span>
                                    <span style={{ fontSize: 'var(--ec-font-xs)', color: textMuted, fontVariantNumeric: 'tabular-nums' }}>
                                        {r.time ? new Date(r.time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}
                                    </span>
                                </div>
                                {r.gain?.length > 0 && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                                        {r.gain.map((g: string, gi: number) => { const { name, isFormatted } = translateItem(g); return <span key={gi} style={{ fontSize: 10, color: isFormatted ? textSecondary : textMuted, background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)', padding: '2px 6px', borderRadius: 4 }}>{name}</span>; })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {total > pageSize && onPageChange && (
                        <Pagination
                            {...paginationProps}
                            style={{ alignSelf: 'center', marginTop: 4 }}
                        />
                    )}
                </div>}
            </DataCard>
        );
    }

    return (
        <DataCard title={playerRecordLang('lottery.title')} extra={playerRecordLang('lottery.recent30Days')} noPad>
            {records.length === 0 ? <div style={{ padding: '0 20px' }}><EmptyDataState message={playerRecordLang('lottery.noRecords')} /></div>
            : <Table<LotteryRecord>
                dataSource={records}
                columns={columns}
                rowKey={(record, i) => String(record.id || `${record.time}-${i}`)}
                loading={loading}
                pagination={onPageChange ? paginationProps : { pageSize: 10, size: 'small' }}
                size="small"
                style={{ padding: '0 4px' }}
            />}
        </DataCard>
    );
};

export default LotteryRecordTable;
