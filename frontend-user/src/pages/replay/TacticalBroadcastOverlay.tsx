import React, { useEffect, useMemo, useRef, useState } from 'react';
import { gLang } from '@common/language';
import type { BroadcastLevel, TacticalBroadcast } from './tacticalBroadcast.types';
import { getReplayEventVisual } from './replayEventVisuals';
import styles from './ReplayViewer.module.css';

type ProjectorFn = (x: number, z: number) => { x: number; y: number };

type Props = {
    broadcasts: TacticalBroadcast[];
    currentTick: number;
    canvasWidth: number;
    canvasHeight: number;
    projector: ProjectorFn | null;
    headIconUrls?: Record<string, string | null>;
};

type ActiveBroadcast = TacticalBroadcast & { fadeIn: boolean; ageMs: number; };

const LEVEL_LABEL: Record<BroadcastLevel, string> = {
    normal: '',
    key: gLang('replayViewer.broadcast.levelKey'),
    major: gLang('replayViewer.broadcast.levelMajor'),
    decisive: gLang('replayViewer.broadcast.levelDecisive'),
};

const groupByTick = (items: ActiveBroadcast[], windowTicks: number = 6): ActiveBroadcast[][] => {
    if (items.length === 0) return [];
    const sorted = [...items].sort((a, b) => a.tick - b.tick);
    const groups: ActiveBroadcast[][] = [];
    let currentGroup: ActiveBroadcast[] = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].tick - currentGroup[0].tick <= windowTicks) {
            currentGroup.push(sorted[i]);
        } else {
            groups.push(currentGroup);
            currentGroup = [sorted[i]];
        }
    }
    groups.push(currentGroup);
    return groups;
};

let replayAudioContext: AudioContext | null = null;

const getAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    replayAudioContext ||= new AudioContextCtor();
    return replayAudioContext;
};

const playTone = (ctx: AudioContext, start: number, freq: number, duration: number, volume: number, type: OscillatorNode['type'] = 'square') => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
};

const playBroadcastSound = (broadcast: TacticalBroadcast) => {
    const ctx = getAudioContext();
    if (!ctx) return;
    const play = () => {
        const now = ctx.currentTime + 0.01;
        if (broadcast.type === 'bed_destroyed') {
            playTone(ctx, now, 120, 0.14, 0.035, 'sawtooth');
            playTone(ctx, now + 0.08, 84, 0.22, 0.045, 'square');
            return;
        }
        if (broadcast.type === 'final_kill' || broadcast.level === 'decisive') {
            playTone(ctx, now, 660, 0.08, 0.032);
            playTone(ctx, now + 0.08, 880, 0.10, 0.034);
            playTone(ctx, now + 0.18, 440, 0.16, 0.03, 'triangle');
            return;
        }
        if (broadcast.type === 'kill') {
            playTone(ctx, now, 620, 0.07, 0.025);
            playTone(ctx, now + 0.06, 420, 0.08, 0.02);
            return;
        }
        if (broadcast.type === 'team_eliminated') {
            playTone(ctx, now, 330, 0.10, 0.028, 'triangle');
            playTone(ctx, now + 0.12, 220, 0.16, 0.028, 'triangle');
        }
    };
    if (ctx.state === 'suspended') void ctx.resume().then(play).catch(() => undefined);
    else play();
};

const BroadcastIcon: React.FC<{ broadcast: TacticalBroadcast }> = ({ broadcast }) => {
    const visual = getReplayEventVisual(broadcast.type, broadcast.weaponItemId);
    return (
        <span className={styles.bcastEventIcon} style={{ '--event-icon-color': visual.tone } as React.CSSProperties}>
            {visual.iconSrc ? <img src={visual.iconSrc} alt="" /> : <span className={styles.bcastEventIconFallback}>{visual.label.slice(0, 1)}</span>}
        </span>
    );
};

export const TacticalBroadcastOverlay: React.FC<Props> = ({
    broadcasts, currentTick, canvasWidth, canvasHeight, projector, headIconUrls,
}) => {
    const [activeItems, setActiveItems] = useState<Map<string, ActiveBroadcast>>(new Map());
    const prevTickRef = useRef(0);
    const activeItemsRef = useRef(activeItems);
    const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    const projectorRef = useRef<ProjectorFn | null>(null);
    const playedIdsRef = useRef<Set<string>>(new Set());

    projectorRef.current = projector;

    useEffect(() => {
        const tickDelta = currentTick - prevTickRef.current;
        prevTickRef.current = currentTick;
        if (tickDelta <= 0) return;
        for (const b of broadcasts) {
            const age = currentTick - b.tick;
            if (age >= 0 && age < 40 && !activeItemsRef.current.has(b.id)) {
                const item: ActiveBroadcast = { ...b, fadeIn: true, ageMs: 0 };
                setActiveItems(prev => {
                    if (prev.has(b.id)) return prev;
                    const next = new Map(prev).set(b.id, item);
                    activeItemsRef.current = next;
                    return next;
                });
                if (!playedIdsRef.current.has(b.id)) {
                    playedIdsRef.current.add(b.id);
                    playBroadcastSound(b);
                }
                if (!timersRef.current.has(b.id)) {
                    const timer = setTimeout(() => {
                        setActiveItems(prev => {
                            const n = new Map(prev);
                            n.delete(b.id);
                            activeItemsRef.current = n;
                            return n;
                        });
                        timersRef.current.delete(b.id);
                    }, b.durationMs);
                    timersRef.current.set(b.id, timer);
                }
            }
        }
    }, [currentTick, broadcasts]);

    useEffect(() => {
        activeItemsRef.current = activeItems;
    }, [activeItems]);

    useEffect(() => () => {
        timersRef.current.forEach(t => clearTimeout(t));
        timersRef.current.clear();
    }, []);

    useEffect(() => {
        const ids = new Set(broadcasts.map(b => b.id));
        playedIdsRef.current.forEach(id => {
            if (!ids.has(id)) playedIdsRef.current.delete(id);
        });
    }, [broadcasts]);

    const items = useMemo(() => [...activeItems.values()], [activeItems]);
    const bannerItems = items.filter(b => b.level !== 'normal' && (b.level === 'major' || b.level === 'decisive'));
    const bubbleItems = items.filter(b => b.worldX != null && b.worldZ != null);
    const bubbleGroups = useMemo(() => groupByTick(bubbleItems, 6), [bubbleItems]);

    const stackedBubbles: Array<{ broadcast: ActiveBroadcast; stackIdx: number; groupSize: number }> = [];
    for (const group of bubbleGroups) {
        group.forEach((b, idx) => {
            stackedBubbles.push({ broadcast: b, stackIdx: idx, groupSize: group.length });
        });
    }

    const maxBubbles = 3;
    const visibleBubbles = stackedBubbles.slice(0, maxBubbles);
    const overflowCount = stackedBubbles.length > maxBubbles ? stackedBubbles.length - maxBubbles : 0;

    const resolvePos = (worldX: number, worldZ: number): { x: number; y: number } | null => {
        const fn = projectorRef.current;
        if (typeof fn !== 'function') return null;
        try {
            return fn(worldX, worldZ);
        } catch {
            return null;
        }
    };

    const renderHead = (playerId: string | null, name: string | null, teamColor: string) => {
        const headIconUrl = playerId ? headIconUrls?.[playerId] : undefined;
        return playerId && headIconUrl ? (
            <img className={styles.bcastHead} src={headIconUrl} alt="" />
        ) : (
            <div className={styles.bcastHeadPlaceholder} style={{ backgroundColor: teamColor }}>
                {(name || '?').slice(0, 1).toUpperCase()}
            </div>
        );
    };

    return (
        <div className={styles.bcast}>
            {bannerItems.map((b, idx) => {
                const actorHeadUrl = b.actorPlayerId ? headIconUrls?.[b.actorPlayerId] : undefined;
                const targetHeadUrl = b.targetPlayerId ? headIconUrls?.[b.targetPlayerId] : undefined;
                return (
                <div className={`${styles.bcastBanner} ${styles['bcastLvl_' + b.level]}`} key={b.id}
                    style={{ '--tc': b.teamColor, top: 10 + idx * 56 } as React.CSSProperties}>
                    <span className={styles.bcastBannerLevel}>{LEVEL_LABEL[b.level]}</span>
                    <BroadcastIcon broadcast={b} />
                    {actorHeadUrl ? (
                        <img className={styles.bcastBannerHead} src={actorHeadUrl} alt="" />
                    ) : null}
                    {targetHeadUrl ? (
                        <img className={styles.bcastBannerHead} src={targetHeadUrl} alt="" />
                    ) : null}
                    <div className={styles.bcastBannerContent}>
                        <span className={styles.bcastBannerTitle}>{b.title}</span>
                        {b.subtitle && <span className={styles.bcastBannerSub}>{b.subtitle}</span>}
                    </div>
                    <span className={styles.bcastBannerDelta} style={{ color: b.teamColor }}>{b.deltaText}</span>
                </div>
                );
            })}

            {visibleBubbles.map(({ broadcast: b, stackIdx }) => {
                if (b.worldX == null || b.worldZ == null) return null;
                const pos = resolvePos(b.worldX, b.worldZ);
                if (!pos) return null;
                const clampedX = Math.max(110, Math.min(canvasWidth - 110, pos.x));
                const baseY = pos.y < 62 ? pos.y + 72 : pos.y;
                const clampedY = Math.max(54, Math.min(canvasHeight - 74, baseY + stackIdx * 72));
                return (
                    <div className={`${styles.bcastBubble} ${styles['bcastLvl_' + b.level]}`} key={b.id}
                        style={{ left: clampedX, top: clampedY, '--tc': b.teamColor } as React.CSSProperties}>
                        <div className={styles.bcastRing} style={{ borderColor: b.teamColor }} />
                        <div className={styles.bcastCard}>
                            <div className={styles.bcastColorStrip} style={{ backgroundColor: b.actorTeamColor || b.teamColor }} />
                            <BroadcastIcon broadcast={b} />
                            <div className={styles.bcastDuelHeads}>
                                {renderHead(b.actorPlayerId, b.actorName, b.actorTeamColor || b.teamColor)}
                                {b.targetPlayerId && (
                                    <>
                                        <span className={styles.bcastVs}>x</span>
                                        {renderHead(b.targetPlayerId, b.targetName, b.targetTeamColor || b.teamColor)}
                                    </>
                                )}
                                {!b.targetPlayerId && b.targetTeamColor && (
                                    <>
                                        <span className={styles.bcastVs}>-&gt;</span>
                                        <div className={styles.bcastHeadPlaceholder} style={{ backgroundColor: b.targetTeamColor }}>
                                            {(b.targetTeamLabel || '?').slice(0, 1)}
                                        </div>
                                    </>
                                )}
                            </div>
                            <div className={styles.bcastInfo}>
                                <span className={styles.bcastType}>{b.title}</span>
                                {b.subtitle && <span className={styles.bcastActor}>{b.subtitle}</span>}
                                <span className={styles.bcastDelta} style={{ color: b.teamColor }}>{b.deltaText}</span>
                            </div>
                        </div>
                    </div>
                );
            })}

            {overflowCount > 0 && (
                <div className={styles.bcastMerged}>+{overflowCount} \u8fde\u7eed\u4e8b\u4ef6</div>
            )}
        </div>
    );
};
