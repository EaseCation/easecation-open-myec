import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gLang } from '@common/language';
import { useTheme } from '@common/contexts/ThemeContext';
import type { PredictionChartTeam, WinPredictionImpactEvent, WinPredictionState } from './winPrediction.types';
import styles from './ReplayViewer.module.css';

type Props = {
    prediction: WinPredictionState;
    currentTick: number;
    focusedPlayerTeam?: string | null;
    chartMode: PredictionChartTeam;
    height?: number;
    onSeekToTick?: (tick: number) => void;
    activeImpactId?: string | null;
    onImpactClick?: (ev: WinPredictionImpactEvent) => void;
};

const PADDING = { top: 20, right: 52, bottom: 36, left: 38 };
const LANE_HEIGHT = 16;
const LANE_GAP = 3;
const EVENT_LANES: Array<{ type: string; label: string; color: string }> = [
    { type: 'bed_destroyed', label: gLang('replayViewer.winPrediction.chartEvent.bedDestroyed'), color: '#e74c3c' },
    { type: 'final_kill', label: gLang('replayViewer.winPrediction.chartEvent.finalKill'), color: '#f39c12' },
    { type: 'kill', label: gLang('replayViewer.winPrediction.chartEvent.kill'), color: '#3498db' },
    { type: 'lead_change', label: gLang('replayViewer.winPrediction.chartEvent.leadChange'), color: '#2ecc71' },
    { type: 'team_eliminated', label: gLang('replayViewer.winPrediction.chartEvent.teamEliminated'), color: '#9b59b6' },
];

const PHASES = [
    { label: gLang('replayViewer.winPrediction.phase.early'), endMinute: 2 },
    { label: gLang('replayViewer.winPrediction.phase.middle'), endMinute: 6 },
    { label: gLang('replayViewer.winPrediction.phase.late'), endMinute: Infinity },
];

const formatTime = (tick: number, tickRate: number): string => {
    const s = Math.max(0, Math.floor(tick / tickRate));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const WinPredictionChart: React.FC<Props> = ({
    prediction, currentTick, focusedPlayerTeam, chartMode, height = 220,
    onSeekToTick, activeImpactId, onImpactClick,
}) => {
    const { isDark } = useTheme();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [hoveredImpact, setHoveredImpact] = useState<WinPredictionImpactEvent | null>(null);
    const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

    const eventLaneCount = EVENT_LANES.length;
    const lanesTotalH = eventLaneCount * LANE_HEIGHT + (eventLaneCount - 1) * LANE_GAP;
    const totalHeight = height + lanesTotalH + 12;

    const visibleTeams = useMemo(() => {
        const { teams, frames } = prediction;
        if (chartMode === 'all') return teams;
        if (chartMode === 'focused' && focusedPlayerTeam) return teams.filter(t => t === focusedPlayerTeam);
        // top3: include focused team + top 2 by end probability
        const tail = frames.slice(Math.floor(frames.length * 0.7));
        const avgProb = new Map<string, number>();
        teams.forEach(t => {
            const sum = tail.reduce((s, f) => { const tf = f.teams.find(x => x.team === t); return s + (tf?.probability ?? 0); }, 0);
            avgProb.set(t, tail.length > 0 ? sum / tail.length : 0);
        });
        const sorted = [...teams].sort((a, b) => (avgProb.get(b) ?? 0) - (avgProb.get(a) ?? 0));
        const top3 = sorted.slice(0, 3);
        if (focusedPlayerTeam && !top3.includes(focusedPlayerTeam)) {
            top3[top3.length - 1] = focusedPlayerTeam;
        }
        return top3;
    }, [prediction, chartMode, focusedPlayerTeam]);

    // Precompute event marker positions for hit testing
    const eventMarkers = useMemo(() => {
        const { frames, impactEvents } = prediction;
        if (frames.length === 0) return [];
        const maxTick = frames[frames.length - 1].tick;
        return impactEvents
            .filter(e => e.severity !== 'minor' && visibleTeams.includes(e.affectedTeamId))
            .map(ev => ({ ev, xRatio: maxTick > 0 ? ev.tick / maxTick : 0 }));
    }, [prediction, visibleTeams]);

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const w = rect.width;
        canvas.width = w * dpr;
        canvas.height = totalHeight * dpr;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, totalHeight);

        const { frames, teamColors, teamLabels, impactEvents } = prediction;
        if (frames.length === 0) return;

        const chartX = PADDING.left;
        const chartY = PADDING.top;
        const chartW = w - PADDING.left - PADDING.right;
        const chartH = height - PADDING.top - PADDING.bottom;
        const maxTick = frames[frames.length - 1].tick;
        const tickRate = prediction.frames[0]?.tick === 0 && frames.length > 1 ? 20 : 20;
        const tone = isDark
            ? {
                plotBg: 'rgba(12, 18, 24, 0.78)',
                phaseEven: 'rgba(44, 58, 74, 0.28)',
                phaseOdd: 'rgba(20, 30, 42, 0.32)',
                grid: 'rgba(148, 163, 184, 0.12)',
                axis: 'rgba(148, 163, 184, 0.48)',
                laneBg: 'rgba(30, 41, 59, 0.28)',
                dimLine: 'rgba(100, 116, 139, 0.14)',
                timeLine: 'rgba(255, 255, 255, 0.52)',
                timeText: 'rgba(255, 255, 255, 0.72)',
                timePointer: 'rgba(255, 255, 255, 0.86)',
                badgeBg: 'rgba(0, 0, 0, 0.62)',
                plotBorder: 'rgba(148, 163, 184, 0.10)',
            }
            : {
                plotBg: 'rgba(248, 252, 246, 0.96)',
                phaseEven: 'rgba(219, 231, 223, 0.48)',
                phaseOdd: 'rgba(237, 244, 238, 0.64)',
                grid: 'rgba(68, 91, 78, 0.16)',
                axis: 'rgba(58, 78, 67, 0.54)',
                laneBg: 'rgba(206, 219, 211, 0.62)',
                dimLine: 'rgba(74, 94, 84, 0.16)',
                timeLine: 'rgba(45, 63, 54, 0.44)',
                timeText: 'rgba(45, 63, 54, 0.68)',
                timePointer: 'rgba(45, 63, 54, 0.72)',
                badgeBg: 'rgba(35, 45, 39, 0.78)',
                plotBorder: 'rgba(74, 94, 84, 0.13)',
            };

        // Helper: tick to x
        const tickToX = (tick: number) => chartX + (tick / maxTick) * chartW;
        const probToY = (prob: number) => chartY + chartH - prob * chartH;

        ctx.fillStyle = tone.plotBg;
        ctx.fillRect(chartX, chartY, chartW, chartH);
        ctx.strokeStyle = tone.plotBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(chartX + 0.5, chartY + 0.5, chartW - 1, chartH - 1);

        // --- Phase background bands ---
        let phaseStartTick = 0;
        for (const phase of PHASES) {
            const phaseEndTick = Math.min(phase.endMinute * 60 * tickRate, maxTick);
            const x1 = tickToX(phaseStartTick);
            const x2 = tickToX(phaseEndTick);
            const isEven = PHASES.indexOf(phase) % 2 === 0;
            ctx.fillStyle = isEven ? tone.phaseEven : tone.phaseOdd;
            ctx.fillRect(x1, chartY, x2 - x1, chartH);
            // Phase label at bottom
            ctx.fillStyle = tone.axis;
            ctx.font = '9px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(phase.label, (x1 + x2) / 2, chartY + chartH + 24);
            phaseStartTick = phaseEndTick;
        }

        // --- Grid (weak) ---
        ctx.strokeStyle = tone.grid;
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= 4; i++) {
            const y = chartY + (chartH / 4) * i;
            ctx.beginPath(); ctx.moveTo(chartX, y); ctx.lineTo(chartX + chartW, y); ctx.stroke();
        }

        // --- Y labels ---
        ctx.fillStyle = tone.axis;
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i <= 4; i++) {
            ctx.fillText(`${100 - i * 25}%`, chartX - 6, chartY + (chartH / 4) * i);
        }

        // --- X labels ---
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = tone.axis;
        const xLabelCount = Math.min(6, frames.length);
        for (let i = 0; i < xLabelCount; i++) {
            const fi = Math.round((i / (xLabelCount - 1)) * (frames.length - 1));
            ctx.fillText(formatTime(frames[fi].tick, tickRate), tickToX(frames[fi].tick), chartY + chartH + 6);
        }

        // --- Team curves ---
        // Draw non-visible teams first (dimmed), then visible
        const allTeams = prediction.teams;
        const dimTeams = allTeams.filter(t => !visibleTeams.includes(t));

        for (const team of dimTeams) {
            ctx.strokeStyle = tone.dimLine;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            let started = false;
            for (const frame of frames) {
                const tf = frame.teams.find(t => t.team === team);
                if (!tf) continue;
                const x = tickToX(frame.tick);
                const y = probToY(tf.probability);
                if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }

        for (const team of visibleTeams) {
            const color = teamColors[team] ?? '#888';
            const isFocused = team === focusedPlayerTeam;
            ctx.strokeStyle = color;
            ctx.lineWidth = isFocused ? 2.5 : 1.8;
            ctx.globalAlpha = isFocused ? 1 : 0.7;
            ctx.beginPath();
            let started = false;
            for (const frame of frames) {
                const tf = frame.teams.find(t => t.team === team);
                if (!tf) continue;
                const x = tickToX(frame.tick);
                const y = probToY(tf.probability);
                if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.globalAlpha = 1;

            // End label
            const lastFrame = frames[frames.length - 1];
            const lastTf = lastFrame.teams.find(t => t.team === team);
            if (lastTf) {
                const endY = probToY(lastTf.probability);
                ctx.fillStyle = color;
                ctx.font = isFocused ? 'bold 10px sans-serif' : '10px sans-serif';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                const label = `${teamLabels[team] ?? team} ${Math.round(lastTf.probability * 100)}%`;
                ctx.fillText(label, chartX + chartW + 4, endY);
            }
        }

        // --- Impact event markers ---
        for (const { ev } of eventMarkers) {
            const x = tickToX(ev.tick);
            const frame = frames.reduce((best, f) => Math.abs(f.tick - ev.tick) < Math.abs(best.tick - ev.tick) ? f : best, frames[0]);
            const tf = frame.teams.find(t => t.team === ev.affectedTeamId);
            if (!tf) continue;
            const y = probToY(tf.probability);
            const isActive = activeImpactId === ev.impactEventId;
            const isHovered = hoveredImpact?.impactEventId === ev.impactEventId;
            const color = isActive ? '#fff' : (prediction.teamColors[ev.affectedTeamId] ?? '#e74c3c');
            const size = ev.severity === 'decisive' ? 6 : ev.severity === 'major' ? 5 : 3.5;

            if (isActive || isHovered) {
                ctx.save();
                ctx.shadowColor = color;
                ctx.shadowBlur = 10;
            }

            if (ev.type === 'bed_destroyed') {
                // Diamond
                ctx.beginPath();
                ctx.moveTo(x, y - size); ctx.lineTo(x + size, y);
                ctx.lineTo(x, y + size); ctx.lineTo(x - size, y);
                ctx.closePath();
                ctx.fillStyle = '#e74c3c'; ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.5; ctx.stroke();
            } else if (ev.type === 'final_kill') {
                // Triangle
                ctx.beginPath();
                ctx.moveTo(x, y - size); ctx.lineTo(x + size, y + size * 0.7); ctx.lineTo(x - size, y + size * 0.7);
                ctx.closePath();
                ctx.fillStyle = '#f39c12'; ctx.fill();
            } else if (ev.type === 'team_eliminated') {
                // X mark
                ctx.strokeStyle = '#9b59b6'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(x - size * 0.6, y - size * 0.6); ctx.lineTo(x + size * 0.6, y + size * 0.6); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x + size * 0.6, y - size * 0.6); ctx.lineTo(x - size * 0.6, y + size * 0.6); ctx.stroke();
            } else if (ev.type === 'lead_change') {
                // Star/circle
                ctx.beginPath(); ctx.arc(x, y, size * 0.7, 0, Math.PI * 2);
                ctx.fillStyle = '#2ecc71'; ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.5; ctx.stroke();
            } else {
                // Default dot
                ctx.beginPath(); ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = color; ctx.fill();
            }
            if (isActive || isHovered) ctx.restore();
        }

        // --- Current time marker ---
        if (currentTick > 0 && currentTick <= maxTick) {
            const mx = tickToX(currentTick);

            // Vertical line
            ctx.strokeStyle = tone.timeLine;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(mx, chartY); ctx.lineTo(mx, chartY + chartH); ctx.stroke();
            ctx.setLineDash([]);

            // Triangle pointer at top
            ctx.fillStyle = tone.timePointer;
            ctx.beginPath();
            ctx.moveTo(mx - 4, chartY); ctx.lineTo(mx + 4, chartY); ctx.lineTo(mx, chartY + 6);
            ctx.closePath(); ctx.fill();

            // Time label at bottom
            ctx.fillStyle = tone.timeText;
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'top';
            ctx.fillText(formatTime(currentTick, tickRate), mx, chartY + chartH + 10);

            // Current leading team + probability near the line
            const curFrame = frames.reduce((best, f) => Math.abs(f.tick - currentTick) < Math.abs(best.tick - currentTick) ? f : best, frames[0]);
            const leadingTf = curFrame.teams.reduce((best, tf) => tf.probability > (best?.probability ?? 0) ? tf : best, null as typeof curFrame.teams[0] | null);
            if (leadingTf) {
                const lColor = prediction.teamColors[leadingTf.team] ?? '#888';
                const lLabel = prediction.teamLabels[leadingTf.team] ?? leadingTf.team;
                const lPct = Math.round(leadingTf.probability * 100);
                const lY = probToY(leadingTf.probability);
                // Small badge
                ctx.fillStyle = tone.badgeBg;
                const badgeText = `${lLabel} ${lPct}%`;
                ctx.font = 'bold 10px sans-serif';
                const tw = ctx.measureText(badgeText).width + 10;
                const bx = Math.min(Math.max(mx - tw / 2, chartX), chartX + chartW - tw);
                ctx.beginPath();
                ctx.roundRect(bx, lY - 14, tw, 16, 3);
                ctx.fill();
                ctx.fillStyle = lColor;
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText(badgeText, bx + tw / 2, lY - 6);
            }
        }

        // --- Event lanes ---
        const laneStartY = height + 4;
        for (let li = 0; li < EVENT_LANES.length; li++) {
            const lane = EVENT_LANES[li];
            const ly = laneStartY + li * (LANE_HEIGHT + LANE_GAP);

            // Lane background
            ctx.fillStyle = tone.laneBg;
            ctx.fillRect(chartX, ly, chartW, LANE_HEIGHT);

            // Lane label
            ctx.fillStyle = lane.color + '80';
            ctx.font = '8px sans-serif';
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(lane.label, chartX - 34, ly + LANE_HEIGHT / 2);

            // Event dots in lane
            const laneEvents = impactEvents.filter(e => {
                if (lane.type === 'kill') return e.type === 'kill' && Math.abs(e.delta) >= 0.05;
                return e.type === lane.type;
            });
            for (const ev of laneEvents) {
                const ex = tickToX(ev.tick);
                const ey = ly + LANE_HEIGHT / 2;
                const isActive = activeImpactId === ev.impactEventId;
                ctx.beginPath();
                ctx.arc(ex, ey, isActive ? 4 : 2.5, 0, Math.PI * 2);
                ctx.fillStyle = isActive ? '#fff' : lane.color;
                ctx.fill();
                if (isActive) {
                    ctx.strokeStyle = lane.color;
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                }
            }
        }
    }, [prediction, currentTick, visibleTeams, focusedPlayerTeam, height, totalHeight, eventMarkers, activeImpactId, hoveredImpact, isDark]);

    useEffect(() => { draw(); }, [draw]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const observer = new ResizeObserver(() => draw());
        observer.observe(canvas.parentElement ?? canvas);
        return () => observer.disconnect();
    }, [draw]);

    const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const chartX = PADDING.left;
        const chartW = rect.width - PADDING.left - PADDING.right;
        const maxTick = prediction.frames[prediction.frames.length - 1]?.tick ?? 0;

        // Check if clicked on an event marker (within 8px)
        for (const { ev, xRatio } of eventMarkers) {
            const ex = chartX + xRatio * chartW;
            const frame = prediction.frames.reduce((best, f) => Math.abs(f.tick - ev.tick) < Math.abs(best.tick - ev.tick) ? f : best, prediction.frames[0]);
            const tf = frame.teams.find(t => t.team === ev.affectedTeamId);
            if (!tf) continue;
            const ey = PADDING.top + (height - PADDING.top - PADDING.bottom) - tf.probability * (height - PADDING.top - PADDING.bottom);
            if (Math.hypot(x - ex, y - ey) < 10) {
                onImpactClick?.(ev);
                return;
            }
        }

        // Otherwise seek to tick
        if (onSeekToTick) {
            const ratio = Math.max(0, Math.min(1, (x - chartX) / chartW));
            onSeekToTick(Math.round(ratio * maxTick));
        }
    }, [onSeekToTick, onImpactClick, prediction.frames, eventMarkers, height]);

    const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const chartX = PADDING.left;
        const chartW = rect.width - PADDING.left - PADDING.right;

        for (const { ev, xRatio } of eventMarkers) {
            const ex = chartX + xRatio * chartW;
            const frame = prediction.frames.reduce((best, f) => Math.abs(f.tick - ev.tick) < Math.abs(best.tick - ev.tick) ? f : best, prediction.frames[0]);
            const tf = frame.teams.find(t => t.team === ev.affectedTeamId);
            if (!tf) continue;
            const ey = PADDING.top + (height - PADDING.top - PADDING.bottom) - tf.probability * (height - PADDING.top - PADDING.bottom);
            if (Math.hypot(x - ex, y - ey) < 10) {
                setHoveredImpact(ev);
                setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top - 30 });
                canvas.style.cursor = 'pointer';
                return;
            }
        }
        setHoveredImpact(null);
        setTooltipPos(null);
        canvas.style.cursor = onSeekToTick ? 'pointer' : 'default';
    }, [prediction.frames, eventMarkers, height]);

    return (
        <div className={styles.winPredictionChartWrap} style={{ position: 'relative' }}>
            <canvas
                className={styles.winPredictionChartCanvas}
                height={totalHeight}
                onClick={handleClick}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => { setHoveredImpact(null); setTooltipPos(null); }}
                ref={canvasRef}
                style={{ width: '100%', height: `${totalHeight}px`, cursor: 'pointer' }}
            />
            {hoveredImpact && tooltipPos && (
                <div
                    className={styles.chartTooltip}
                    style={{
                        left: tooltipPos.x,
                        top: tooltipPos.y - 10,
                        transform: tooltipPos.x > 200 ? 'translate(-100%, -100%)' : 'translate(0, -100%)',
                    }}
                >
                    <div className={styles.chartTooltipTitle}>{hoveredImpact.title}</div>
                    <div className={styles.chartTooltipReason}>{hoveredImpact.reason}</div>
                    <div className={styles.chartTooltipDelta} style={{ color: hoveredImpact.delta > 0 ? '#27ae60' : '#e74c3c' }}>
                        {hoveredImpact.delta > 0 ? '+' : ''}{Math.round(hoveredImpact.delta * 100)}%
                    </div>
                </div>
            )}
        </div>
    );
};
