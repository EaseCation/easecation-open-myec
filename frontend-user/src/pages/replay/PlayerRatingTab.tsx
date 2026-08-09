import React, { useMemo, useState } from 'react';
import { Segmented } from 'antd';
import { gLang } from '@common/language';
import type { ReplayVisualizationDataset } from './replayViewer.types';
import type { PlayerRealtimeRating, PlayerRealtimeRatingFrame } from './playerRating.utils';
import { formatRating, getRatingColor, getRatingFrameAtTick } from './playerRating.utils';
import styles from './ReplayViewer.module.css';

type SortMode = 'global' | 'team';
type FilterMode = 'all' | 'alive' | 'eliminated' | 'myTeam' | 'top10';

type Props = {
    currentTick: number;
    data: ReplayVisualizationDataset;
    focusedPlayerId: string | null;
    frames: PlayerRealtimeRatingFrame[];
    headIconUrls: Record<string, string | null>;
    selectedPlayers: string[];
    onChangeSelectedPlayers: (ids: string[]) => void;
};

const SORT_OPTIONS = [
    { label: gLang('replayViewer.rating.sortGlobal'), value: 'global' as const },
    { label: gLang('replayViewer.rating.sortTeam'), value: 'team' as const },
];

export const PlayerRatingTab: React.FC<Props> = ({
    currentTick, data, focusedPlayerId, frames, headIconUrls,
    selectedPlayers, onChangeSelectedPlayers,
}) => {
    const [sortMode, setSortMode] = useState<SortMode>('global');
    const [filterMode, setFilterMode] = useState<FilterMode>('all');

    const currentFrame = useMemo(
        () => getRatingFrameAtTick(frames, currentTick),
        [frames, currentTick],
    );

    const focusedPlayerTeam = useMemo(() => {
        const p = data.players.find(pl => pl.id === focusedPlayerId);
        return p?.team ?? null;
    }, [data.players, focusedPlayerId]);

    const filteredPlayers = useMemo(() => {
        if (!currentFrame) return [];
        let list = [...currentFrame.players];

        switch (filterMode) {
            case 'alive':
                list = list.filter(p => p.alive);
                break;
            case 'eliminated':
                list = list.filter(p => p.eliminated);
                break;
            case 'myTeam':
                if (focusedPlayerTeam) list = list.filter(p => p.teamId === focusedPlayerTeam);
                break;
            case 'top10':
                list = list.slice(0, 10);
                if (focusedPlayerId && !list.some(p => p.playerId === focusedPlayerId)) {
                    const fp = currentFrame.players.find(p => p.playerId === focusedPlayerId);
                    if (fp) list.push(fp);
                }
                break;
        }

        if (sortMode === 'team') {
            list.sort((a, b) => {
                if (a.teamId !== b.teamId) return a.teamId.localeCompare(b.teamId);
                return a.teamRank - b.teamRank;
            });
        }
        // global mode is already sorted by globalRank from the frame

        return list;
    }, [currentFrame, filterMode, sortMode, focusedPlayerId, focusedPlayerTeam]);

    const filterOptions = useMemo(() => {
        const opts: Array<{ label: string; value: FilterMode }> = [
            { label: gLang('replayViewer.rating.filterAll'), value: 'all' as const },
            { label: gLang('replayViewer.rating.filterAlive'), value: 'alive' as const },
            { label: gLang('replayViewer.rating.filterEliminated'), value: 'eliminated' as const },
        ];
        if (focusedPlayerTeam) opts.push({ label: gLang('replayViewer.rating.filterMyTeam'), value: 'myTeam' as const });
        if ((currentFrame?.players.length ?? 0) > 16) opts.push({ label: gLang('replayViewer.rating.filterTop10'), value: 'top10' as const });
        return opts;
    }, [focusedPlayerTeam, currentFrame]);

    const handleToggleVisible = (playerId: string) => {
        const isSelected = selectedPlayers.includes(playerId);
        onChangeSelectedPlayers(
            isSelected
                ? selectedPlayers.filter(id => id !== playerId)
                : [...selectedPlayers, playerId],
        );
    };

    const handleToggleTeam = (teamId: string) => {
        const teamPlayerIds = data.players.filter(p => (p.team ?? 'none') === teamId).map(p => p.id);
        const allTeamSelected = teamPlayerIds.every(id => selectedPlayers.includes(id));
        if (allTeamSelected) {
            onChangeSelectedPlayers(selectedPlayers.filter(id => !teamPlayerIds.includes(id)));
        } else {
            const newSet = new Set([...selectedPlayers, ...teamPlayerIds]);
            onChangeSelectedPlayers([...newSet]);
        }
    };

    // Group by team for team mode display
    const teamGroups = useMemo(() => {
        if (sortMode !== 'team') return null;
        const groups = new Map<string, PlayerRealtimeRating[]>();
        for (const p of filteredPlayers) {
            if (!groups.has(p.teamId)) groups.set(p.teamId, []);
            const group = groups.get(p.teamId);
            if (group) group.push(p);
        }
        return groups;
    }, [filteredPlayers, sortMode]);

    const renderPlayerCard = (player: PlayerRealtimeRating, rank: number) => {
        const focused = player.playerId === focusedPlayerId;
        const visible = selectedPlayers.includes(player.playerId);
        const ratingColor = getRatingColor(player.rating);
        const delta = player.ratingDelta60s;
        const deltaStr = delta !== undefined
            ? (delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2))
            : '';
        const deltaColor = delta !== undefined ? (delta >= 0 ? '#22c55e' : '#ef4444') : 'transparent';
        const headIconUrl = headIconUrls[player.playerId];

        return (
            <div
                className={`${styles.ratingCard} ${player.eliminated ? styles.ratingCardEliminated : ''} ${focused ? styles.ratingCardFocused : ''} ${!visible ? styles.ratingCardHidden : ''}`}
                key={player.playerId}
                style={{ '--team-color': player.teamColor } as React.CSSProperties}
            >
                <div className={styles.ratingCardLeft}>
                    <span className={styles.ratingRank}>#{rank}</span>
                    <span className={styles.ratingAvatar}>
                        {headIconUrl ? (
                            <img alt="" src={headIconUrl} />
                        ) : (
                            <span className={styles.ratingAvatarFallback}>
                                {player.name.slice(0, 1).toUpperCase()}
                            </span>
                        )}
                    </span>
                </div>
                <div className={styles.ratingCardCenter}>
                    <div className={styles.ratingCardName}>
                        <span className={styles.ratingNickname}>{player.name}</span>
                        <span className={styles.ratingTeamTag} style={{ color: player.teamColor }}>
                            {player.teamName}
                        </span>
                        <span className={player.alive ? styles.ratingStatusAlive : styles.ratingStatusDead}>
                            {player.alive ? gLang('replayViewer.alive') : gLang('replayViewer.eliminated')}
                        </span>
                    </div>
                    <div className={styles.ratingCardStats}>
                        <span className={styles.ratingStat}>K<strong>{player.kills}</strong></span>
                        <span className={styles.ratingStat}>D<strong>{player.deaths}</strong></span>
                        {player.assists > 0 && <span className={styles.ratingStat}>A<strong>{player.assists}</strong></span>}
                        {player.finalKills > 0 && <span className={styles.ratingStat}>FK<strong>{player.finalKills}</strong></span>}
                        {player.bedBreaks > 0 && <span className={styles.ratingStat}>Bed<strong>{player.bedBreaks}</strong></span>}
                        {player.bedDefenseScore > 0 && <span className={styles.ratingStat}>DEF<strong>{player.bedDefenseScore.toFixed(1)}</strong></span>}
                        {delta !== undefined && delta !== 0 && (
                            <span className={styles.ratingDeltaTag} style={{ color: deltaColor }}>
                                {deltaStr}
                                <small>60s</small>
                            </span>
                        )}
                    </div>
                </div>
                <div className={styles.ratingCardRight}>
                    <span className={styles.ratingValue} style={{ color: ratingColor }}>
                        {formatRating(player.rating)}
                    </span>
                    <button
                        className={`${styles.ratingEyeBtn} ${visible ? '' : styles.ratingEyeOff}`}
                        onClick={(e) => { e.stopPropagation(); handleToggleVisible(player.playerId); }}
                        title={visible ? gLang('replayViewer.clickToHidePlayer') : gLang('replayViewer.clickToShowPlayer')}
                        type="button"
                    >
                        {visible ? '\ud83d\udc41' : '\u25cb'}
                    </button>
                </div>
            </div>
        );
    };

    return (
        <div className={styles.ratingTabWrap}>
            <div className={styles.ratingTabToolbar}>
                <Segmented
                    options={SORT_OPTIONS}
                    size="small"
                    value={sortMode}
                    onChange={v => setSortMode(v as SortMode)}
                />
                <Segmented
                    options={filterOptions}
                    size="small"
                    value={filterMode}
                    onChange={v => setFilterMode(v as FilterMode)}
                />
            </div>

            <div className={styles.ratingList}>
                {sortMode === 'team' && teamGroups ? (
                    [...teamGroups.entries()].map(([teamId, teamPlayers]) => (
                        <div className={styles.ratingTeamGroup} key={teamId}>
                            <button
                                className={styles.ratingTeamHeader}
                                onClick={() => handleToggleTeam(teamId)}
                                style={{ '--team-color': teamPlayers[0]?.teamColor ?? '#888' } as React.CSSProperties}
                                type="button"
                            >
                                <span className={styles.ratingTeamDot} style={{ backgroundColor: teamPlayers[0]?.teamColor }} />
                                <span>{teamPlayers[0]?.teamName ?? teamId}</span>
                                <span className={styles.ratingTeamCount}>
                                    {teamPlayers.filter(p => p.alive).length}/{teamPlayers.length}
                                </span>
                            </button>
                            {teamPlayers.map(p => renderPlayerCard(p, p.teamRank))}
                        </div>
                    ))
                ) : (
                    filteredPlayers.map(p => renderPlayerCard(p, p.globalRank))
                )}
            </div>
        </div>
    );
};
