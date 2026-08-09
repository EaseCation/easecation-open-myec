import React, { useMemo } from 'react';
import type { WinPredictionState } from './winPrediction.types';
import styles from './ReplayViewer.module.css';

type Props = {
    prediction: WinPredictionState;
    currentTick: number;
    focusedPlayerTeam?: string | null;
};

export const WinPredictionBar: React.FC<Props> = ({
    prediction,
    currentTick,
    focusedPlayerTeam,
}) => {
    const frame = useMemo(() => {
        if (prediction.frames.length === 0) return null;
        let best = prediction.frames[0];
        for (const f of prediction.frames) {
            if (f.tick > currentTick) break;
            best = f;
        }
        return best;
    }, [prediction.frames, currentTick]);

    const sorted = useMemo(
        () => (frame ? [...frame.teams].sort((a, b) => b.probability - a.probability) : []),
        [frame]
    );

    if (!frame) return null;

    const leadingTeam = frame.leadingTeam;

    return (
        <div className={styles.winPredictionBar}>
            <div className={styles.winPredictionBarTrack}>
                {sorted.map(tf => {
                    const pct = Math.max(1, Math.round(tf.probability * 100));
                    const color = prediction.teamColors[tf.team] ?? '#888';
                    const label = prediction.teamLabels[tf.team] ?? tf.team;
                    const isLeading = tf.team === leadingTeam;
                    const isFocused = tf.team === focusedPlayerTeam;
                    const isEliminated = tf.aliveCount === 0 && !tf.bedAlive;
                    return (
                        <div
                            className={`${styles.winPredictionBarSegment} ${isLeading ? styles.winPredictionBarLeading : ''} ${isEliminated ? styles.winPredictionBarEliminated : ''}`}
                            key={tf.team}
                            style={{
                                width: `${pct}%`,
                                backgroundColor: color,
                            }}
                            title={`${label}: ${pct}%`}
                        >
                            {pct >= 8 && (
                                <span className={styles.winPredictionBarLabel}>
                                    {isFocused && <span className={styles.winPredictionBarYou} />}
                                    {label} {pct}%
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
