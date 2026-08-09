import React, { useMemo } from 'react';
import { Segmented, Space } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import type { EventFilter, ReplayVisualizationDataset, ReplayVisualizationEvent } from './replayViewer.types';
import { filterEvents, formatTime, formatWeaponName, getEventColor, getEventPriority, getKillWeaponAtEvent, resolveTeamLabel, EVENT_LABEL_KEYS } from './replayViewer.utils';
import { getReplayEventVisual } from './replayEventVisuals';
import styles from './ReplayViewer.module.css';

type Props = {
    currentTick: number;
    data?: ReplayVisualizationDataset;
    eventFilter: EventFilter;
    events: ReplayVisualizationEvent[];
    focusedPlayerId: string | null;
    onFilterChange: (filter: EventFilter) => void;
    onSeekToTick: (tick: number) => void;
    tickRate: number;
};

const FILTER_OPTIONS: Array<{ label: string; value: EventFilter }> = [
    { label: gLang('replayViewer.eventFilter.all'), value: 'all' },
    { label: gLang('replayViewer.eventFilter.bedDestroy'), value: 'bedDestroy' },
    { label: gLang('replayViewer.eventFilter.kill'), value: 'kill' },
    { label: gLang('replayViewer.eventFilter.teamWipe'), value: 'teamWipe' },
    { label: gLang('replayViewer.eventFilter.related'), value: 'related' },
];

export const ReplayEventTimeline: React.FC<Props> = ({
    currentTick,
    data,
    eventFilter,
    events,
    focusedPlayerId,
    onFilterChange,
    onSeekToTick,
    tickRate,
}) => {
    const filteredEvents = useMemo(
        () => filterEvents(events, eventFilter, focusedPlayerId)
            .sort((a, b) => b.tick - a.tick),
        [events, eventFilter, focusedPlayerId]
    );

    const sortedAll = useMemo(
        () => [...events].sort((a, b) => a.tick - b.tick),
        [events]
    );

    const teamLabelById = useMemo(() => {
        const labels = new Map<string, string>();
        (data?.players ?? []).forEach(player => {
            if (player.team && !labels.has(player.team)) {
                labels.set(player.team, resolveTeamLabel(player.team, player.teamLabel));
            }
        });
        return labels;
    }, [data?.players]);

    const handlePrevEvent = () => {
        const prev = sortedAll.filter(e => e.tick < currentTick - 1).pop();
        if (prev) onSeekToTick(prev.tick);
    };

    const handleNextEvent = () => {
        const next = sortedAll.find(e => e.tick > currentTick + 1);
        if (next) onSeekToTick(next.tick);
    };

    const eventTitle = (event: ReplayVisualizationEvent) => {
        const labelKey = EVENT_LABEL_KEYS[event.type || ''];
        const prefix = labelKey ? gLang(labelKey) : event.label;
        const actorName = event.actorName || event.actor || '';
        const victimName = event.victimName || event.victim || '';
        const teamLabel = event.team ? (teamLabelById.get(String(event.team)) ?? resolveTeamLabel(String(event.team))) : '';
        const weaponName = (event.type === 'player_kill' || event.type === 'first_blood')
            ? formatWeaponName(getKillWeaponAtEvent(event, data?.equipmentTimelines))
            : null;
        if (event.type === 'player_kill' || event.type === 'first_blood') {
            const weaponText = weaponName ? ` ${gLang('tacticalAnalysis.replayLabels.use')}${weaponName}` : '';
            const firstBloodText = event.type === 'first_blood' ? `${prefix} | ` : '';
            return `${firstBloodText}${actorName || gLang('tacticalAnalysis.replayLabels.unknownPlayer')}${weaponText} ${gLang('tacticalAnalysis.replayLabels.kill')} ${victimName || gLang('tacticalAnalysis.replayLabels.unknownPlayer')}`;
        }
        if (event.type === 'bed_destroy') {
            return `${actorName || gLang('tacticalAnalysis.replayLabels.unknownPlayer')} ${gLang('tacticalAnalysis.replayLabels.destroy')} ${teamLabel || gLang('tacticalAnalysis.replayLabels.unknownTeam')}${gLang('tacticalAnalysis.replayLabels.bed')}`;
        }
        if (event.type === 'team_wipe') {
            return `${teamLabel || victimName || gLang('tacticalAnalysis.replayLabels.unknownTeam')} ${gLang('tacticalAnalysis.replayLabels.teamWipe')}`;
        }
        if (actorName && victimName) return `${prefix} ${actorName} ${gLang('tacticalAnalysis.replayLabels.impact')} ${victimName}`;
        if (actorName) return `${prefix} ${actorName}`;
        return prefix;
    };

    return (
        <div className={styles.eventTimelineWrap}>
            <div className={styles.eventTimelineHeader}>
                <Segmented
                    block
                    onChange={value => onFilterChange(value as EventFilter)}
                    options={FILTER_OPTIONS}
                    size="small"
                    value={eventFilter}
                />
                <Space className={styles.eventNavButtons} size={4}>
                    <button
                        aria-label={gLang('replayViewer.prevEvent')}
                        className={styles.eventNavBtn}
                        onClick={handlePrevEvent}
                        type="button"
                    >
                        <LeftOutlined />
                    </button>
                    <button
                        aria-label={gLang('replayViewer.nextEvent')}
                        className={styles.eventNavBtn}
                        onClick={handleNextEvent}
                        type="button"
                    >
                        <RightOutlined />
                    </button>
                </Space>
            </div>
            <div className={styles.eventList}>
                {filteredEvents.length === 0 ? (
                    <div className={styles.eventEmpty}>{gLang('replayViewer.noEventYet')}</div>
                ) : (
                    filteredEvents.map(event => {
                        const isKey = getEventPriority(event) <= 2;
                        const color = getEventColor(event);
                        const weaponItemId = (event.type === 'player_kill' || event.type === 'first_blood')
                            ? getKillWeaponAtEvent(event, data?.equipmentTimelines)
                            : null;
                        const visual = getReplayEventVisual(event.type, weaponItemId);
                        return (
                            <button
                                className={`${styles.eventItem} ${isKey ? styles.eventItemKey : ''}`}
                                key={`${event.tick}-${event.type}-${event.actor || ''}-${event.victim || ''}`}
                                onClick={() => onSeekToTick(event.tick)}
                                style={{ '--event-color': color } as React.CSSProperties}
                                type="button"
                            >
                                <span className={styles.eventTime}>{formatTime(event.tick, tickRate)}</span>
                                <span className={styles.eventIconSlot} style={{ '--event-icon-color': visual.tone } as React.CSSProperties}>
                                    {visual.iconSrc ? <img src={visual.iconSrc} alt="" /> : <span className={styles.eventIconFallback}>{visual.label.slice(0, 1)}</span>}
                                </span>
                                <span className={styles.eventLabel}>{eventTitle(event)}</span>
                            </button>
                        );
                    })
                )}
            </div>
        </div>
    );
};
