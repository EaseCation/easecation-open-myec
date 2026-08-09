import React from 'react';
import { Button, Progress, Select, Switch } from 'antd';
import { DownloadOutlined, EyeOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import type { LayerKey, LayerVisibility, TacticalPresetKey } from './replayViewer.types';
import { LAYER_LABEL_KEYS } from './replayViewer.utils';
import styles from './ReplayViewer.module.css';

const TRAIL_SECOND_OPTIONS = [8, 16, 26, 45, 70];
const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 4, 8];
const BROADCAST_DENSITY_OPTIONS = [
    { label: gLang('replayViewer.broadcast.densityMajorOnly'), value: 'major_only' },
    { label: gLang('replayViewer.broadcast.densityStandard'), value: 'standard' },
    { label: gLang('replayViewer.broadcast.densityAll'), value: 'all' },
];
const PRESET_KEYS: TacticalPresetKey[] = ['overview', 'personal', 'team', 'builds', 'minimal'];
const LAYER_KEYS: LayerKey[] = ['outline', 'generators', 'beds', 'spawns', 'blocks', 'trails', 'killIcons'];

type Props = {
    broadcastEnabled: boolean;
    broadcastDensity: string;
    canExportVideo: boolean;
    exportingVideo: boolean;
    exportProgress: number;
    highlightFocusedPlayer: boolean;
    layerVisibility: LayerVisibility;
    onBroadcastEnabledChange: (value: boolean) => void;
    onBroadcastDensityChange: (value: string) => void;
    onExportVideo: () => void;
    onHighlightFocusedChange: (value: boolean) => void;
    onLayerVisibilityChange: (layers: LayerVisibility) => void;
    onPresetChange: (preset: TacticalPresetKey) => void;
    onSpeedChange: (speed: number) => void;
    onTrailSecondsChange: (seconds: number) => void;
    speed: number;
    trailSeconds: number;
};

export const ReplaySettingsPanel: React.FC<Props> = ({
    broadcastEnabled, broadcastDensity, canExportVideo, exportingVideo, exportProgress, highlightFocusedPlayer, layerVisibility,
    onBroadcastEnabledChange, onBroadcastDensityChange, onExportVideo, onHighlightFocusedChange,
    onLayerVisibilityChange, onPresetChange, onSpeedChange, onTrailSecondsChange, speed, trailSeconds,
}) => {
    const handleLayerToggle = (key: LayerKey) => {
        onLayerVisibilityChange({ ...layerVisibility, [key]: !layerVisibility[key] });
    };

    const allOn = LAYER_KEYS.every(k => layerVisibility[k]);
    const allOff = LAYER_KEYS.every(k => !layerVisibility[k]);

    return (
        <div className={styles.settingsPanelWrap}>
            <div className={styles.settingsSection}>
                <div className={styles.settingsSectionTitle}>{gLang('replayViewer.preset.title')}</div>
                <div className={styles.presetGrid}>
                    {PRESET_KEYS.map(key => (
                        <button className={styles.presetBtn} key={key} onClick={() => onPresetChange(key)} type="button">
                            {gLang('replayViewer.preset.' + key)}
                        </button>
                    ))}
                </div>
            </div>
            <div className={styles.settingsSection}>
                <div className={styles.settingsSectionTitle}>
                    {gLang('replayViewer.layer.title')}
                    <span className={styles.layerToggleAll}>
                        <button disabled={allOn} onClick={() => onLayerVisibilityChange(Object.fromEntries(LAYER_KEYS.map(k => [k, true])) as LayerVisibility)} type="button">ON</button>
                        <button disabled={allOff} onClick={() => onLayerVisibilityChange(Object.fromEntries(LAYER_KEYS.map(k => [k, false])) as LayerVisibility)} type="button">OFF</button>
                    </span>
                </div>
                <div className={styles.layerGrid}>
                    {LAYER_KEYS.map(key => (
                        <label className={styles.layerItem} key={key}>
                            <Switch checked={layerVisibility[key]} onChange={() => handleLayerToggle(key)} size="small" />
                            <span>{gLang(LAYER_LABEL_KEYS[key])}</span>
                        </label>
                    ))}
                </div>
            </div>
            <div className={styles.settingsSection}>
                <div className={styles.settingsSectionTitle}>{gLang('replayViewer.viewSettings')}</div>
                <div className={styles.settingsRow}>
                    <span>{gLang('replayViewer.trailLength')}</span>
                    <Select onChange={onTrailSecondsChange} options={TRAIL_SECOND_OPTIONS.map(v => ({ label: gLang('replayViewer.trailLengthSeconds', { seconds: String(v) }), value: v }))} size="small" value={trailSeconds} />
                </div>
                <div className={styles.settingsRow}>
                    <span><EyeOutlined /> {gLang('replayViewer.focusCurrentPlayer')}</span>
                    <Switch checked={highlightFocusedPlayer} onChange={onHighlightFocusedChange} size="small" />
                </div>
                <div className={styles.settingsRow}>
                    <span>{gLang('replayViewer.speed')}</span>
                    <Select onChange={onSpeedChange} options={SPEED_OPTIONS.map(v => ({ label: v + 'x', value: v }))} size="small" value={speed} />
                </div>
            </div>
            <div className={styles.settingsSection}>
                <div className={styles.settingsSectionTitle}>{gLang('replayViewer.broadcast.title')}</div>
                <div className={styles.settingsRow}>
                    <span>{gLang('replayViewer.broadcast.enabled')}</span>
                    <Switch checked={broadcastEnabled} onChange={onBroadcastEnabledChange} size="small" />
                </div>
                {broadcastEnabled && (
                    <div className={styles.settingsRow}>
                        <span>{gLang('replayViewer.broadcast.density')}</span>
                        <Select onChange={onBroadcastDensityChange} options={BROADCAST_DENSITY_OPTIONS} size="small" value={broadcastDensity} />
                    </div>
                )}
            </div>
            <div className={styles.settingsSection}>
                <Button block disabled={exportingVideo || !canExportVideo} icon={exportingVideo ? undefined : <DownloadOutlined />} loading={exportingVideo} onClick={onExportVideo} type="primary">
                    {canExportVideo
                        ? exportingVideo ? gLang('replayViewer.exportingVideo') : gLang('replayViewer.exportVideo')
                        : gLang('tacticalAnalysis.replayGate.exportLockedButton')}
                </Button>
                {exportingVideo && <Progress percent={exportProgress} showInfo={false} size="small" status="active" />}
            </div>
        </div>
    );
};
