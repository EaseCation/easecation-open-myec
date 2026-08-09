import React from 'react';
import { gLang } from '@common/language';
import styles from './ReplayViewer.module.css';
import diamondIconUrl from '../../assets/replay/diamond.png';
import emeraldIconUrl from '../../assets/replay/emerald.png';
import redBedIconUrl from '../../assets/replay/red-bed.png';
import type { PlayerElimination, ReplayVisualizationPlayer } from './replayViewer.types';
import { getPlayerTeamColor, resolveTeamLabel } from './replayViewer.utils';

type TeamColorStyle = React.CSSProperties & {
    '--team-color': string;
    '--team-bg': string;
    '--team-bg-strong': string;
};

const colorWithAlpha = (color: string | null | undefined, alpha: number): string => {
    const value = color?.trim();
    if (!value) return `rgba(31, 42, 36, ${alpha})`;
    if (/^#[0-9a-f]{6}$/i.test(value)) {
        const r = Number.parseInt(value.slice(1, 3), 16);
        const g = Number.parseInt(value.slice(3, 5), 16);
        const b = Number.parseInt(value.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return value;
};

const TEAM_ORDER = ['red', 'blue', 'green', 'yellow', 'aqua', 'white', 'pink', 'gray', 'none'];

const getTeamOrder = (team: string | null) => {
    const index = TEAM_ORDER.indexOf(team || 'none');
    return index >= 0 ? index : TEAM_ORDER.length;
};

export const PlayerLegend: React.FC<{
    currentTick: number;
    eliminations: Map<string, PlayerElimination>;
    focusedPlayerId: string | null;
    headIconUrls: Record<string, string | null>;
    players: ReplayVisualizationPlayer[];
    selectedPlayers: string[];
    onChange: (ids: string[]) => void;
}> = ({ currentTick, eliminations, focusedPlayerId, headIconUrls, players, selectedPlayers, onChange }) => {
    const compact = players.length > 8;
    const focusedPlayer = players.find(player => player.id === focusedPlayerId);
    const sortedPlayers = React.useMemo(
        () => [...players].sort((left, right) => {
            const focusedTeam = focusedPlayer?.team ?? null;
            const leftSameTeam = Boolean(focusedTeam && left.team === focusedTeam);
            const rightSameTeam = Boolean(focusedTeam && right.team === focusedTeam);
            if (leftSameTeam !== rightSameTeam) return leftSameTeam ? -1 : 1;
            if (left.team !== right.team) {
                const teamOrder = getTeamOrder(left.team) - getTeamOrder(right.team);
                if (teamOrder !== 0) return teamOrder;
                return resolveTeamLabel(left.team ?? '', left.teamLabel).localeCompare(resolveTeamLabel(right.team ?? '', right.teamLabel), 'zh-CN');
            }
            if (left.id === focusedPlayerId) return -1;
            if (right.id === focusedPlayerId) return 1;
            return left.nickname.localeCompare(right.nickname, 'zh-CN');
        }),
        [focusedPlayer?.team, focusedPlayerId, players]
    );
    const allPlayerIds = sortedPlayers.map(player => player.id);
    const allVisible = selectedPlayers.length >= players.length;
    return (
        <div className={styles.playerLegendWrap}>
            <div className={styles.playerLegendToolbar}>
                <span>{gLang('replayViewer.playerLegendHint')}</span>
                <div className={styles.playerLegendActions}>
                    <button
                        disabled={allVisible}
                        onClick={() => onChange(allPlayerIds)}
                        type="button"
                    >
                        {gLang('replayViewer.showAllPlayers')}
                    </button>
                    <button
                        disabled={selectedPlayers.length === 0}
                        onClick={() => onChange([])}
                        type="button"
                    >
                        {gLang('replayViewer.hideAllPlayers')}
                    </button>
                </div>
            </div>
            <div className={`${styles.legendGrid} ${compact ? styles.legendGridCompact : ''}`}>
                {sortedPlayers.map(player => {
                    const checked = selectedPlayers.includes(player.id);
                    const focused = player.id === focusedPlayerId;
                    const elimination = eliminations.get(player.id);
                    const eliminated = Boolean(elimination && currentTick >= elimination.tick);
                    const teamStyle: TeamColorStyle = {
                        '--team-color': getPlayerTeamColor(player),
                        '--team-bg': colorWithAlpha(getPlayerTeamColor(player), 0.12),
                        '--team-bg-strong': colorWithAlpha(getPlayerTeamColor(player), 0.22),
                    };
                    return (
                        <button
                            className={`${styles.playerLegendItem} ${compact ? styles.playerLegendItemCompact : ''} ${
                                checked ? styles.playerLegendItemActive : styles.playerLegendItemHidden
                            } ${focused ? styles.playerLegendItemFocused : ''} ${eliminated ? styles.playerLegendItemEliminated : ''}`}
                            style={teamStyle}
                            key={player.id}
                            onClick={() =>
                                onChange(
                                    checked
                                        ? selectedPlayers.filter(id => id !== player.id)
                                        : [...selectedPlayers, player.id]
                                )
                            }
                            title={checked ? gLang('replayViewer.clickToHidePlayer') : gLang('replayViewer.clickToShowPlayer')}
                            type="button"
                        >
                            <span className={styles.headIcon} style={{ borderColor: getPlayerTeamColor(player) }}>
                                {headIconUrls[player.id] ? (
                                    <img alt="" src={headIconUrls[player.id] || ''} />
                                ) : (
                                    <span>{player.nickname.slice(0, 1).toUpperCase()}</span>
                                )}
                            </span>
                            <span className={styles.playerLegendText}>
                                <strong>
                                    {player.nickname}
                                    {focused && <em>{gLang('replayViewer.currentPlayer')}</em>}
                                </strong>
                                <small>{resolveTeamLabel(player.team ?? '', player.teamLabel)}</small>
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export const MapLegend: React.FC = () => (
    <div className={styles.mapLegendGrid}>
        <span className={styles.mapLegendItem}>
            <i className={styles.outlineLegendDot} />
            {gLang('replayViewer.mapLegend.outline')}
        </span>
        <span className={styles.mapLegendItem}>
            <img alt="" src={diamondIconUrl} />
            {gLang('replayViewer.mapLegend.diamond')}
        </span>
        <span className={styles.mapLegendItem}>
            <img alt="" src={emeraldIconUrl} />
            {gLang('replayViewer.mapLegend.emerald')}
        </span>
        <span className={styles.mapLegendItem}>
            <img alt="" src={redBedIconUrl} />
            {gLang('replayViewer.mapLegend.bed')}
        </span>
        <span className={styles.mapLegendItem}>
            <i className={styles.spawnLegendDot} />
            {gLang('replayViewer.mapLegend.spawn')}
        </span>
        <span className={styles.mapLegendItem}>
            <i className={styles.blockLegendDot} />
            {gLang('replayViewer.mapLegend.blocks')}
        </span>
    </div>
);
