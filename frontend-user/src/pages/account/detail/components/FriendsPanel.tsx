import React from 'react';
import { Alert, Avatar, Badge, Button, Empty, Skeleton, Tooltip } from 'antd';
import { ReloadOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import { BACKEND_DOMAIN } from '@common/global';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import { formatGameName } from '../../../../utils/formatGameName';
import type { FriendItem, FriendListPayload } from '../../../../types/gameData';
import DataCard from './DataCard';
import styles from './FriendsPanel.module.css';

interface FriendsPanelProps {
    data: FriendListPayload | null;
    loading?: boolean;
    refreshing?: boolean;
    error?: boolean;
    onRefresh: () => void;
}

const getAvatarUrl = (ecid: string) =>
    `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=64`;

const getPresence = (friend: FriendItem) => {
    if (friend.online && friend.presenceState === 'DO_NOT_DISTURB') {
        return { status: 'processing' as const, label: playerRecordLang('friends.doNotDisturb') };
    }
    if (friend.online) {
        return { status: 'success' as const, label: playerRecordLang('friends.online') };
    }
    return { status: 'default' as const, label: playerRecordLang('friends.offline') };
};

const getLocation = (friend: FriendItem) => {
    if (friend.currentStage !== null) {
        return [
            friend.gameMode?.toLowerCase() === 'bedwars-cutoff'
                ? formatGameName(friend.gameMode)
                : (friend.gameModeName ?? (friend.gameMode ? formatGameName(friend.gameMode) : null)),
            playerRecordLang('friends.room', { id: friend.currentStage }),
        ]
            .filter((value): value is string => Boolean(value))
            .join(' · ');
    }

    return friend.currentLobby === null
        ? ''
        : playerRecordLang('friends.lobby', { id: friend.currentLobby });
};

const FriendRow: React.FC<{ friend: FriendItem; presenceAvailable: boolean }> = ({
    friend,
    presenceAvailable,
}) => {
    const presence = getPresence(friend);
    const location = presenceAvailable && friend.online ? getLocation(friend) : '';

    return (
        <li className={styles.item}>
            <Avatar className={styles.avatar} size={48} src={getAvatarUrl(friend.ecid)}>
                <UserOutlined />
            </Avatar>
            <div className={styles.copy}>
                <div className={styles.nameRow}>
                    <span className={styles.name}>{friend.displayName}</span>
                    <Tooltip title={friend.ecid}>
                        <span className={styles.ecid}>{friend.ecid}</span>
                    </Tooltip>
                </div>
                {friend.remark && (
                    <span className={styles.remark}>
                        {playerRecordLang('friends.remark', { remark: friend.remark })}
                    </span>
                )}
                {location && (
                    <span className={styles.location}>
                        {playerRecordLang('friends.location', { location })}
                    </span>
                )}
            </div>
            <Badge className={styles.presence} status={presence.status} text={presence.label} />
        </li>
    );
};

const FriendsPanel: React.FC<FriendsPanelProps> = ({
    data,
    loading = false,
    refreshing = false,
    error = false,
    onRefresh,
}) => {
    const refreshButton = (
        <Button icon={<ReloadOutlined />} loading={refreshing} onClick={onRefresh} size="small">
            {playerRecordLang('friends.refresh')}
        </Button>
    );

    return (
        <DataCard
            title={
                <span className={styles.title}>
                    <TeamOutlined />
                    {playerRecordLang('friends.title')}
                </span>
            }
            extra={
                data
                    ? playerRecordLang('friends.total', {
                          count: data.total,
                      })
                    : undefined
            }
            right={refreshButton}
        >
            {loading ? (
                <div className={styles.skeletonList} aria-label={playerRecordLang('friends.title')}>
                    {[0, 1, 2, 3].map(index => (
                        <Skeleton key={index} active avatar paragraph={{ rows: 1 }} />
                    ))}
                </div>
            ) : (
                <>
                    {error && (
                        <Alert
                            action={
                                <Button onClick={onRefresh} size="small" type="primary">
                                    {playerRecordLang('friends.retry')}
                                </Button>
                            }
                            className={styles.loadError}
                            message={playerRecordLang('friends.loadFailed')}
                            showIcon
                            type="error"
                        />
                    )}
                    {data?.items.length ? (
                        <ul className={styles.list} aria-label={playerRecordLang('friends.title')}>
                            {data.items.map(friend => (
                                <FriendRow
                                    friend={friend}
                                    key={friend.ecid}
                                    presenceAvailable={data.presenceAvailable}
                                />
                            ))}
                        </ul>
                    ) : !error ? (
                        <Empty description={playerRecordLang('friends.noFriends')} />
                    ) : null}
                </>
            )}
        </DataCard>
    );
};

export default FriendsPanel;
