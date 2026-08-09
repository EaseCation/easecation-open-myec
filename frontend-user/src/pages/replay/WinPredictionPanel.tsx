import React, { useMemo, useState } from 'react';
import { Segmented } from 'antd';
import { gLang } from '@common/language';
import type {
    ImpactSeverity,
    PredictionChartTeam,
    PredictionFrame,
    WinPredictionImpactEvent,
    WinPredictionState,
} from './winPrediction.types';
import { WinPredictionBar } from './WinPredictionBar';
import { WinPredictionChart } from './WinPredictionChart';
import styles from './ReplayViewer.module.css';

type Props = {
    prediction: WinPredictionState;
    currentTick: number;
    tickRate: number;
    focusedPlayerTeam?: string | null;
    onSeekToTick: (tick: number) => void;
    activeImpactId?: string | null;
    onImpactActive?: (id: string | null) => void;
};

const CHART_MODE_OPTIONS: Array<{ label: string; value: PredictionChartTeam }> = [
    { label: gLang('replayViewer.winPrediction.chartMode.all'), value: 'all' },
    { label: gLang('replayViewer.winPrediction.chartMode.focused'), value: 'focused' },
    { label: gLang('replayViewer.winPrediction.chartMode.top3'), value: 'top3' },
];

const SEVERITY_LABEL: Record<ImpactSeverity, string> = {
    minor: gLang('replayViewer.winPrediction.severity.minor'),
    key: gLang('replayViewer.winPrediction.severity.key'),
    major: gLang('replayViewer.winPrediction.severity.major'),
    decisive: gLang('replayViewer.winPrediction.severity.decisive'),
};

const SEVERITY_CLASS: Record<ImpactSeverity, string> = {
    minor: styles.impactSeverityMinor,
    key: styles.impactSeverityKey,
    major: styles.impactSeverityMajor,
    decisive: styles.impactSeverityDecisive,
};

const formatTime = (tick: number, tickRate: number): string => {
    const totalSec = Math.max(0, Math.floor(tick / tickRate));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
};

const getAnalysisReasons = (frame: PredictionFrame | null): string[] => {
    if (!frame || !frame.leadingTeam) return [];
    const tf = frame.teams.find(t => t.team === frame.leadingTeam);
    if (!tf) return [];
    const reasons: string[] = [];
    if (tf.bedAlive) reasons.push(gLang('replayViewer.winPrediction.reason.bed_alive'));
    if (tf.aliveCount > 0) reasons.push(gLang('replayViewer.winPrediction.reason.alive_players', { count: String(tf.aliveCount) }));
    if (tf.power.combat > 0) reasons.push(gLang('replayViewer.winPrediction.reason.combat_advantage'));
    if (tf.power.mapControl > 10) reasons.push(gLang('replayViewer.winPrediction.reason.map_control'));
    if (tf.power.momentum > 10) reasons.push(gLang('replayViewer.winPrediction.reason.momentum_high'));
    if (reasons.length === 0) reasons.push(gLang('replayViewer.winPrediction.reason.power_shift'));
    return reasons.slice(0, 4);
};

export const WinPredictionPanel: React.FC<Props> = ({
    prediction, currentTick, tickRate, focusedPlayerTeam, onSeekToTick,
    activeImpactId, onImpactActive,
}) => {
    const [chartMode, setChartMode] = useState<PredictionChartTeam>('top3');
    const [showAllImpacts, setShowAllImpacts] = useState(false);

    const currentFrame = useMemo(() => {
        if (prediction.frames.length === 0) return null;
        let best = prediction.frames[0];
        for (const f of prediction.frames) { if (f.tick > currentTick) break; best = f; }
        return best;
    }, [prediction.frames, currentTick]);

    // Find nearest impact event to current tick
    const nearestImpact = useMemo(() => {
        if (prediction.impactEvents.length === 0) return null;
        const window = 200; // ~10 sec
        let best: WinPredictionImpactEvent | null = null;
        let bestDist = Infinity;
        for (const ev of prediction.impactEvents) {
            const dist = Math.abs(ev.tick - currentTick);
            if (dist < bestDist && dist <= window) {
                best = ev;
                bestDist = dist;
            }
        }
        return best;
    }, [prediction.impactEvents, currentTick]);

    const leadingDelta = useMemo(() => {
        if (!currentFrame || !currentFrame.leadingTeam || prediction.frames.length < 2) return null;
        const targetTick = currentTick - 1200;
        let prevFrame = prediction.frames[0];
        for (const f of prediction.frames) { if (f.tick > targetTick) break; prevFrame = f; }
        const prev = prevFrame.teams.find(t => t.team === currentFrame.leadingTeam);
        const curr = currentFrame.teams.find(t => t.team === currentFrame.leadingTeam);
        if (!prev || !curr) return null;
        return curr.probability - prev.probability;
    }, [prediction.frames, currentTick, currentFrame]);

    const leadingTeam = currentFrame?.leadingTeam ?? null;
    const leadingLabel = leadingTeam ? (prediction.teamLabels[leadingTeam] ?? leadingTeam) : '--';
    const leadingColor = leadingTeam ? (prediction.teamColors[leadingTeam] ?? '#888') : '#888';
    const leadingPct = currentFrame ? Math.round((currentFrame.teams.find(t => t.team === leadingTeam)?.probability ?? 0) * 100) : 0;
    const reasons = useMemo(() => getAnalysisReasons(currentFrame), [currentFrame]);

    // Nearby impacts (within ~15 sec), sorted by tick desc, show top 5
    const nearbyImpacts = useMemo(() => {
        const windowTicks = 300;
        return [...prediction.impactEvents]
            .filter(e => Math.abs(e.tick - currentTick) <= windowTicks && e.severity !== 'minor')
            .sort((a, b) => b.tick - a.tick)
            .slice(0, 5);
    }, [prediction.impactEvents, currentTick]);

    // All impacts for expand mode
    const allImpacts = useMemo(() => {
        return [...prediction.impactEvents].sort((a, b) => b.tick - a.tick);
    }, [prediction.impactEvents]);

    const displayedImpacts = showAllImpacts ? allImpacts : nearbyImpacts;

    const handleJumpToImpact = (ev: WinPredictionImpactEvent) => {
        onImpactActive?.(ev.impactEventId);
        const seekTick = Math.max(0, ev.tick - 200);
        onSeekToTick(seekTick);
    };

    const handleImpactClick = (ev: WinPredictionImpactEvent) => {
        onImpactActive?.(ev.impactEventId);
        onSeekToTick(Math.max(0, ev.tick - 200));
    };

    return (
        <div className={styles.winPredictionPanel}>
            {/* 1. Current turning point card */}
            {nearestImpact ? (
                <div className={styles.currentImpactCard}>
                    <div className={styles.currentImpactHead}>
                        <span className={`${styles.currentImpactSeverity} ${SEVERITY_CLASS[nearestImpact.severity]}`}>
                            {SEVERITY_LABEL[nearestImpact.severity]}
                        </span>
                        <span className={styles.currentImpactTime}>{formatTime(nearestImpact.tick, tickRate)}</span>
                        <span className={styles.currentImpactDelta} style={{ color: nearestImpact.delta > 0 ? '#27ae60' : '#e74c3c' }}>
                            {nearestImpact.delta > 0 ? '+' : ''}{Math.round(nearestImpact.delta * 100)}%
                        </span>
                    </div>
                    <div className={styles.currentImpactTitle}>{nearestImpact.title}</div>
                    <div className={styles.currentImpactReason}>{nearestImpact.reason}</div>
                    <button className={styles.currentImpactJump} onClick={() => onSeekToTick(nearestImpact.tick)} type="button">
                        {gLang('replayViewer.winPrediction.jumpTo')}
                    </button>
                </div>
            ) : currentFrame && leadingTeam && (
                <div className={styles.currentSituationCard}>
                    <span className={styles.currentSituationDot} style={{ backgroundColor: leadingColor }} />
                    <span>
                        <strong style={{ color: leadingColor }}>{leadingLabel}</strong>
                        {` ${gLang('replayViewer.winPrediction.leading')} ${leadingPct}%`}
                        {leadingDelta !== null && (
                            <span className={leadingDelta >= 0 ? styles.winPredictionSwingUp : styles.winPredictionSwingDown}>
                                {` ${leadingDelta >= 0 ? '+' : ''}${Math.round(Math.abs(leadingDelta) * 100)}%${gLang('replayViewer.winPrediction.recent60s')}`}
                            </span>
                        )}
                    </span>
                    {reasons.length > 0 && (
                        <div className={styles.currentSituationReasons}>
                            {reasons.map((r, i) => <span key={i}>{r}</span>)}
                        </div>
                    )}
                </div>
            )}

            {/* 2. Win rate bar */}
            <WinPredictionBar currentTick={currentTick} focusedPlayerTeam={focusedPlayerTeam} prediction={prediction} />

            {/* 3. Chart section */}
            <div className={styles.winPredictionChartSection}>
                <div className={styles.winPredictionChartHeader}>
                    <span className={styles.winPredictionChartTitle}>{gLang('replayViewer.winPrediction.trendTitle')}</span>
                    <Segmented
                        className={styles.winPredictionChartMode}
                        onChange={v => setChartMode(v as PredictionChartTeam)}
                        options={CHART_MODE_OPTIONS}
                        size="small"
                        value={chartMode}
                    />
                </div>
                <WinPredictionChart
                    chartMode={chartMode}
                    currentTick={currentTick}
                    focusedPlayerTeam={focusedPlayerTeam}
                    height={180}
                    prediction={prediction}
                    onSeekToTick={onSeekToTick}
                    activeImpactId={activeImpactId}
                    onImpactClick={handleImpactClick}
                />
            </div>

            {/* 4. Impact events list */}
            {displayedImpacts.length > 0 && (
                <div className={styles.winPredictionSwings}>
                    <div className={styles.winPredictionSwingsTitle}>
                        {gLang('replayViewer.winPrediction.swingTitle')}
                        {!showAllImpacts && nearbyImpacts.length > 0 && (
                            <small className={styles.winPredictionNearbyHint}>
                                {gLang('replayViewer.winPrediction.recent60s')}
                            </small>
                        )}
                    </div>
                    <div className={styles.winPredictionSwingList}>
                        {displayedImpacts.map((ev, i) => {
                            const affectedColor = prediction.teamColors[ev.affectedTeamId] ?? '#888';
                            const affectedLabel = prediction.teamLabels[ev.affectedTeamId] ?? ev.affectedTeamId;
                            const pct = Math.round(ev.delta * 100);
                            const isActive = activeImpactId === ev.impactEventId;
                            return (
                                <div
                                    className={`${styles.impactCard} ${SEVERITY_CLASS[ev.severity] ?? '' } ${isActive ? styles.impactCardActive : ''}`}
                                    key={`${ev.impactEventId}-${i}`}
                                >
                                    <div className={styles.impactCardHead}>
                                        <span className={styles.impactSeverity}>{SEVERITY_LABEL[ev.severity]}</span>
                                        <span className={styles.impactTime}>{formatTime(ev.tick, tickRate)}</span>
                                        <span className={styles.impactDelta} style={{ color: ev.delta > 0 ? '#27ae60' : '#e74c3c' }}>
                                            {ev.delta > 0 ? '+' : ''}{pct}%
                                        </span>
                                    </div>
                                    <div className={styles.impactTitle}>{ev.title}</div>
                                    <div className={styles.impactReason}>{ev.reason}</div>
                                    <div className={styles.impactMeta}>
                                        <span style={{ color: affectedColor }}>{affectedLabel}</span>
                                        {ev.actorName && <span className={styles.impactActor}>{ev.actorName}</span>}
                                    </div>
                                    <div className={styles.impactActions}>
                                        <button className={styles.impactActionBtn} onClick={() => handleJumpToImpact(ev)} type="button">
                                            {gLang('replayViewer.winPrediction.jumpTo')}
                                        </button>
                                        <button className={styles.impactActionBtn} onClick={() => onSeekToTick(Math.max(0, ev.tick - 200))} type="button">
                                            {gLang('replayViewer.winPrediction.replayBefore')}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    {prediction.impactEvents.length > 5 && (
                        <button className={styles.winShowMoreBtn} onClick={() => setShowAllImpacts(!showAllImpacts)} type="button">
                            {showAllImpacts ? gLang('replayViewer.winPrediction.showLess') : gLang('replayViewer.winPrediction.showAll', { count: String(prediction.impactEvents.length) })}
                        </button>
                    )}
                </div>
            )}

            {/* 5. Player contributions */}
            {prediction.playerContributions.length > 0 && (
                <div className={styles.winContribSection}>
                    <div className={styles.winPredictionSwingsTitle}>{gLang('replayViewer.winPrediction.contribTitle')}</div>
                    <div className={styles.winContribList}>
                        {prediction.playerContributions.slice(0, 5).map((c, i) => {
                            const color = prediction.teamColors[c.teamId] ?? '#888';
                            const label = prediction.teamLabels[c.teamId] ?? c.teamId;
                            return (
                                <div className={styles.winContribItem} key={c.playerId}>
                                    <span className={styles.winContribRank}>#{i + 1}</span>
                                    <span className={styles.winContribName} style={{ color }}>{c.playerName}</span>
                                    <span className={styles.winContribTeam}>({label})</span>
                                    <span className={styles.winContribDelta}>+{Math.round(c.totalDelta * 100)}%</span>
                                    <span className={styles.winContribDetail}>{c.mainContribution}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className={styles.winPredictionDisclaimer}>{gLang('replayViewer.winPrediction.disclaimer')}</div>
        </div>
    );
};
