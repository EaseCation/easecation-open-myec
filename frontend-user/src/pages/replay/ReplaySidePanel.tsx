import React, { useMemo, useState } from 'react';
import { Segmented } from 'antd';
import { gLang } from '@common/language';
import type { EventFilter, LayerVisibility, SidePanelTab, TacticalPresetKey } from './replayViewer.types';
import type { PlayerElimination, ReplayVisualizationDataset, ReplayVisualizationEvent, ReplayVisualizationPlayer } from './replayViewer.types';
import type { WinPredictionState } from './winPrediction.types';
import type { PlayerRealtimeRatingFrame } from './playerRating.utils';
import { PlayerLegend } from './ReplayLegends';
import { PlayerRatingTab } from './PlayerRatingTab';
import { ReplayEventTimeline } from './ReplayEventTimeline';
import { ReplaySettingsPanel } from './ReplaySettingsPanel';
import { WinPredictionPanel } from './WinPredictionPanel';
import styles from './ReplayViewer.module.css';

type Props = {
    currentTick: number;
    data?: ReplayVisualizationDataset;
    eliminations: Map<string, PlayerElimination>;
    eventFilter: EventFilter;
    events: ReplayVisualizationEvent[];
    canExportVideo: boolean;
    exportingVideo: boolean;
    exportProgress: number;
    focusedPlayerId: string | null;
    focusedPlayerTeam: string | null;
    headIconUrls: Record<string, string | null>;
    highlightFocusedPlayer: boolean;
    layerVisibility: LayerVisibility;
    onEventFilterChange: (filter: EventFilter) => void;
    broadcastEnabled: boolean;
    broadcastDensity: string;
    onExportVideo: () => void;
    onHighlightFocusedChange: (value: boolean) => void;
    onLayerVisibilityChange: (layers: LayerVisibility) => void;
    onPlayersChange: (ids: string[]) => void;
    onPresetChange: (preset: TacticalPresetKey) => void;
    onSeekToTick: (tick: number) => void;
    onBroadcastEnabledChange: (value: boolean) => void;
    onBroadcastDensityChange: (value: string) => void;
    onSpeedChange: (speed: number) => void;
    onTrailSecondsChange: (seconds: number) => void;
    players: ReplayVisualizationPlayer[];
    selectedPlayers: string[];
    speed: number;
    trailSeconds: number;
    tickRate: number;
    winPrediction: WinPredictionState | null;
    activeImpactId?: string | null;
    onImpactActive?: (id: string | null) => void;
    ratingFrames?: PlayerRealtimeRatingFrame[];
};

export const ReplaySidePanel: React.FC<Props> = ({
    currentTick,
    data,
    eliminations,
    eventFilter,
    events,
    canExportVideo,
    exportingVideo,
    exportProgress,
    focusedPlayerId,
    focusedPlayerTeam,
    headIconUrls,
    highlightFocusedPlayer,
    layerVisibility,
    onBroadcastEnabledChange,
    onBroadcastDensityChange,
    onEventFilterChange,
    broadcastEnabled,
    broadcastDensity,
    onExportVideo,
    onHighlightFocusedChange,
    onLayerVisibilityChange,
    onPlayersChange,
    onPresetChange,
    onSeekToTick,
    onSpeedChange,
    onTrailSecondsChange,
    players,
    selectedPlayers,
    speed,
    trailSeconds,
    tickRate,
    winPrediction,
    activeImpactId,
    onImpactActive,
    ratingFrames,
}) => {
    const [activeTab, setActiveTab] = useState<SidePanelTab>('events');

    const tabOptions = useMemo(
        () => [
            { label: gLang('replayViewer.sideTabPlayers'), value: 'players' as const },
            { label: gLang('replayViewer.sideTabEvents'), value: 'events' as const },
            { label: gLang('replayViewer.winPrediction.title'), value: 'prediction' as const },
            { label: gLang('replayViewer.sideTabSettings'), value: 'settings' as const },
        ],
        []
    );

    return (
        <div className={`${styles.sidePanel} ${styles['sidePanel_' + activeTab]}`}>
            <div className={styles.sidePanelTabs}>
                <Segmented
                    block
                    onChange={value => setActiveTab(value as SidePanelTab)}
                    options={tabOptions}
                    size="small"
                    value={activeTab}
                />
            </div>
            <div className={styles.sidePanelContent}>
                {activeTab === 'players' && data && ratingFrames ? (
                    <PlayerRatingTab
                        currentTick={currentTick}
                        data={data}
                        focusedPlayerId={focusedPlayerId}
                        frames={ratingFrames}
                        headIconUrls={headIconUrls}
                        selectedPlayers={selectedPlayers}
                        onChangeSelectedPlayers={onPlayersChange}
                    />
                ) : activeTab === 'players' && (
                    <PlayerLegend
                        currentTick={currentTick}
                        eliminations={eliminations}
                        focusedPlayerId={focusedPlayerId}
                        headIconUrls={headIconUrls}
                        onChange={onPlayersChange}
                        players={players}
                        selectedPlayers={selectedPlayers}
                    />
                )}
                {activeTab === 'events' && (
                    <ReplayEventTimeline
                        currentTick={currentTick}
                        data={data}
                        eventFilter={eventFilter}
                        events={events}
                        focusedPlayerId={focusedPlayerId}
                        onFilterChange={onEventFilterChange}
                        onSeekToTick={onSeekToTick}
                        tickRate={tickRate}
                    />
                )}
                {activeTab === 'prediction' && winPrediction && (
                    <WinPredictionPanel
                        activeImpactId={activeImpactId}
                        currentTick={currentTick}
                        focusedPlayerTeam={focusedPlayerTeam}
                        onImpactActive={onImpactActive}
                        onSeekToTick={onSeekToTick}
                        prediction={winPrediction}
                        tickRate={tickRate}
                    />
                )}
                {activeTab === 'settings' && (
                    <ReplaySettingsPanel
                        broadcastEnabled={broadcastEnabled}
                        broadcastDensity={broadcastDensity}
                        canExportVideo={canExportVideo}
                        exportingVideo={exportingVideo}
                        exportProgress={exportProgress}
                        highlightFocusedPlayer={highlightFocusedPlayer}
                        layerVisibility={layerVisibility}
                        onBroadcastEnabledChange={onBroadcastEnabledChange}
                        onBroadcastDensityChange={onBroadcastDensityChange}
                        onExportVideo={onExportVideo}
                        onHighlightFocusedChange={onHighlightFocusedChange}
                        onLayerVisibilityChange={onLayerVisibilityChange}
                        onPresetChange={onPresetChange}
                        onSpeedChange={onSpeedChange}
                        onTrailSecondsChange={onTrailSecondsChange}
                        speed={speed}
                        trailSeconds={trailSeconds}
                    />
                )}
            </div>
        </div>
    );
};
