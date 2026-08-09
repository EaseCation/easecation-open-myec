import React, { useMemo } from 'react';
import { Button, Select, Slider } from 'antd';
import {
    AimOutlined,
    LeftOutlined,
    MinusOutlined,
    PauseCircleOutlined,
    PlayCircleOutlined,
    PlusOutlined,
    RightOutlined,
} from '@ant-design/icons';
import { gLang } from '@common/language';
import type { ReplayVisualizationEvent } from './replayViewer.types';
import { clamp, formatTime, isKeyEventType, MAX_VIEW_ZOOM, MIN_VIEW_ZOOM } from './replayViewer.utils';
import styles from './ReplayViewer.module.css';

const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 4, 8];

type Props = {
    currentTick: number;
    durationTicks: number;
    events: ReplayVisualizationEvent[];
    onPrevEvent: () => void;
    onNextEvent: () => void;
    onResetView: () => void;
    onSeekToTick: (tick: number) => void;
    onSpeedChange: (speed: number) => void;
    onTogglePlay: () => void;
    onZoomChange: (zoom: number) => void;
    playing: boolean;
    speed: number;
    tickRate: number;
    viewZoom: number;
};

export const ReplayPlaybackControls: React.FC<Props> = ({
    currentTick,
    durationTicks,
    events,
    onPrevEvent,
    onNextEvent,
    onResetView,
    onSeekToTick,
    onSpeedChange,
    onTogglePlay,
    onZoomChange,
    playing,
    speed,
    tickRate,
    viewZoom,
}) => {
    const keyEventTicks = useMemo(
        () => {
            const ticks = events
                .filter(e => isKeyEventType(e.type))
                .map(e => e.tick);
            return [...new Set(ticks)].sort((a, b) => a - b);
        },
        [events]
    );

    const marks = useMemo(() => {
        const result: Record<number, string> = {};
        for (const tick of keyEventTicks) {
            const ratio = tick / Math.max(1, durationTicks);
            if (ratio > 0.02 && ratio < 0.98) {
                result[tick] = '';
            }
        }
        return result;
    }, [keyEventTicks, durationTicks]);

    const formatTooltip = (value?: number) => formatTime(Number(value || 0), tickRate);

    return (
        <div className={styles.playbackControls}>
            <Button
                icon={playing ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={onTogglePlay}
                type="primary"
                className={styles.playPauseBtn}
            />
            <span className={styles.timeDisplay}>
                {formatTime(currentTick, tickRate)} / {formatTime(durationTicks, tickRate)}
            </span>
            <Slider
                className={styles.timeline}
                marks={marks}
                max={durationTicks}
                min={0}
                onChange={value => onSeekToTick(Number(value))}
                step={1}
                tooltip={{ formatter: formatTooltip }}
                value={Math.round(currentTick)}
            />
            <div className={styles.playbackActions}>
                <Button
                    icon={<LeftOutlined />}
                    onClick={onPrevEvent}
                    size="small"
                    title={gLang('replayViewer.prevEvent')}
                />
                <Button
                    icon={<RightOutlined />}
                    onClick={onNextEvent}
                    size="small"
                    title={gLang('replayViewer.nextEvent')}
                />
                <Select
                    className={styles.speedSelect}
                    onChange={onSpeedChange}
                    options={SPEED_OPTIONS.map(v => ({ label: v + 'x', value: v }))}
                    popupMatchSelectWidth={false}
                    size="small"
                    value={speed}
                />
                <div className={styles.zoomControls}>
                    <Button
                        disabled={viewZoom <= MIN_VIEW_ZOOM + 0.001}
                        icon={<MinusOutlined />}
                        onClick={() => onZoomChange(clamp(Number((viewZoom - 0.2).toFixed(2)), MIN_VIEW_ZOOM, MAX_VIEW_ZOOM))}
                        size="small"
                    />
                    <span className={styles.zoomValue}>{viewZoom.toFixed(1)}x</span>
                    <Button
                        disabled={viewZoom >= MAX_VIEW_ZOOM - 0.001}
                        icon={<PlusOutlined />}
                        onClick={() => onZoomChange(clamp(Number((viewZoom + 0.2).toFixed(2)), MIN_VIEW_ZOOM, MAX_VIEW_ZOOM))}
                        size="small"
                    />
                    <Button
                        icon={<AimOutlined />}
                        onClick={onResetView}
                        size="small"
                    />
                </div>
            </div>
        </div>
    );
};