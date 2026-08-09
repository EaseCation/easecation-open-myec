import React, { useCallback, useState } from 'react';
import { Alert, App, Button, Empty, Skeleton, Tag } from 'antd';
import {
    CrownFilled,
    DownloadOutlined,
    ReloadOutlined,
    ShareAltOutlined,
    TrophyFilled,
} from '@ant-design/icons';
import { ResponsiveModal } from '@common/components/Overlay';
import {
    getScoreTopDeadlineLabel,
    getScoreTopGameLabel,
    getScoreTopTypeLabel,
} from '../../../../utils/scoreTopLabels';
import { formatNumber } from '../../../../utils/formatNumber';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type {
    LeaderboardPlacement,
    LeaderboardPlacementsPayload,
} from '../../../../types/gameData';
import DataCard from './DataCard';
import { renderLeaderboardShareCanvas } from './leaderboardShareCanvas';
import styles from './LeaderboardPlacementsCard.module.css';

interface LeaderboardPlacementsCardProps {
    data: LeaderboardPlacementsPayload | null;
    ecid: string;
    nickname: string;
    loading: boolean;
    error: boolean;
    onRetry: () => void;
    onGetLatestData: () => Promise<LeaderboardPlacementsPayload | null>;
}

const getPlacementTitle = (placement: LeaderboardPlacement) =>
    getScoreTopGameLabel(placement.game, placement.gameText);

const getPlacementType = (placement: LeaderboardPlacement) =>
    getScoreTopTypeLabel(placement.game, placement.scoreType, placement.typeText);

const CardTitle = () => (
    <span className={styles.cardTitle}>
        <TrophyFilled className={styles.titleIcon} />
        <span>{playerRecordLang('leaderboard.title')}</span>
    </span>
);

const RankValue: React.FC<{ rank: number | null }> = ({ rank }) => (
    <div className={styles.rank}>
        {rank === null ? playerRecordLang('leaderboard.unranked') : formatNumber(rank)}
        {rank !== null && (
            <span className={styles.rankUnit}>{playerRecordLang('leaderboard.rankUnit')}</span>
        )}
    </div>
);

const LeaderboardPlacementsCard: React.FC<LeaderboardPlacementsCardProps> = ({
    data,
    ecid,
    nickname,
    loading,
    error,
    onRetry,
    onGetLatestData,
}) => {
    const { message: messageApi } = App.useApp();
    const [shareOpen, setShareOpen] = useState(false);
    const [shareImage, setShareImage] = useState('');
    const [shareGenerating, setShareGenerating] = useState(false);

    const getShareFileName = useCallback(() => {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        return `EaseCation-MyEC-ranking-${ecid}-${timestamp}.png`;
    }, [ecid]);

    const downloadShareImage = useCallback(() => {
        if (!shareImage) return;
        const link = document.createElement('a');
        link.href = shareImage;
        link.download = getShareFileName();
        link.click();
    }, [getShareFileName, shareImage]);

    const generateShareImage = useCallback(async () => {
        if (!data || shareGenerating) return;
        setShareGenerating(true);
        try {
            const latestData = (await onGetLatestData()) ?? data;
            const image = await renderLeaderboardShareCanvas({
                data: latestData,
                ecid,
                nickname,
            });
            setShareImage(image);
            setShareOpen(true);
        } catch (shareError) {
            console.error('Failed to generate leaderboard share image:', shareError);
            messageApi.error(playerRecordLang('leaderboard.shareFailed'));
        } finally {
            setShareGenerating(false);
        }
    }, [data, ecid, messageApi, nickname, onGetLatestData, shareGenerating]);

    const shareImageFile = useCallback(async () => {
        if (!shareImage) return;
        try {
            const blob = await (await fetch(shareImage)).blob();
            const file = new File([blob], getShareFileName(), { type: 'image/png' });
            if (navigator.share && navigator.canShare?.({ files: [file] })) {
                await navigator.share({
                    title: playerRecordLang('leaderboard.shareSystemTitle'),
                    text: playerRecordLang('leaderboard.shareSystemText'),
                    files: [file],
                });
                return;
            }
            downloadShareImage();
            messageApi.info(playerRecordLang('leaderboard.shareFallback'));
        } catch (shareError) {
            if (shareError instanceof DOMException && shareError.name === 'AbortError') return;
            console.error('Failed to share leaderboard image:', shareError);
            messageApi.error(playerRecordLang('leaderboard.shareFailed'));
        }
    }, [downloadShareImage, getShareFileName, messageApi, shareImage]);

    if (loading) {
        return (
            <DataCard title={<CardTitle />}>
                <Skeleton active paragraph={{ rows: 4 }} />
            </DataCard>
        );
    }

    if (error) {
        return (
            <DataCard title={<CardTitle />}>
                <Alert
                    type="error"
                    showIcon
                    message={playerRecordLang('leaderboard.loadFailed')}
                    action={
                        <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
                            {playerRecordLang('leaderboard.retry')}
                        </Button>
                    }
                />
            </DataCard>
        );
    }

    const placements = data?.placements ?? [];
    const cutoff = data?.cutoff ?? null;
    const rankLimit = data?.rankLimit ?? 20;

    return (
        <>
            <DataCard
                title={<CardTitle />}
                extra={playerRecordLang('leaderboard.live')}
                right={
                    <Button
                        size="small"
                        icon={<ShareAltOutlined />}
                        disabled={!data || !ecid}
                        loading={shareGenerating}
                        onClick={generateShareImage}
                    >
                        {playerRecordLang('leaderboard.share')}
                    </Button>
                }
            >
                {cutoff && (
                    <section className={styles.cutoffHero}>
                        <div className={styles.cutoffIdentity}>
                            <CrownFilled className={styles.cutoffEmblem} aria-hidden />
                            <div className={styles.cutoffCopy}>
                                <div className={styles.cutoffTitleRow}>
                                    <span className={styles.cutoffTitle}>
                                        {playerRecordLang('leaderboard.cutoffTitle')}
                                    </span>
                                    <Tag color="gold" className={styles.seasonTag}>
                                        S10
                                    </Tag>
                                </div>
                                <div className={styles.cutoffScore}>
                                    <span>{playerRecordLang('leaderboard.scoreLabel')}</span>
                                    <strong>{formatNumber(cutoff.score)}</strong>
                                </div>
                            </div>
                        </div>
                        <div className={styles.cutoffRank}>
                            {cutoff.rank === null ? (
                                <strong>{playerRecordLang('leaderboard.unranked')}</strong>
                            ) : (
                                <>
                                    <span>{playerRecordLang('leaderboard.rankPrefix')}</span>
                                    <strong>{formatNumber(cutoff.rank)}</strong>
                                    <span>{playerRecordLang('leaderboard.rankUnit')}</span>
                                </>
                            )}
                        </div>
                    </section>
                )}

                <section className={styles.publicSection}>
                    <div className={styles.publicHeader}>
                        <span className={styles.publicTitle}>
                            {playerRecordLang('leaderboard.publicTitle')}
                        </span>
                        <span className={styles.publicScope}>
                            {placements.length > 0
                                ? playerRecordLang('leaderboard.summary', {
                                      count: placements.length,
                                  })
                                : playerRecordLang('leaderboard.scope', { rank: rankLimit })}
                        </span>
                    </div>
                    {placements.length > 0 ? (
                        <div className={styles.list}>
                            {placements.map(placement => (
                                <div
                                    className={styles.row}
                                    key={`${placement.game}-${placement.scoreType}-${placement.deadlineType}`}
                                >
                                    <div className={styles.rowMain}>
                                        <div className={styles.rowTitle}>
                                            <span>{getPlacementTitle(placement)}</span>
                                            <Tag>
                                                {getScoreTopDeadlineLabel(placement.deadlineType)}
                                            </Tag>
                                        </div>
                                        <div className={styles.rowMeta}>
                                            {getPlacementType(placement)} ·{' '}
                                            {playerRecordLang('leaderboard.score', {
                                                score: formatNumber(placement.score),
                                            })}
                                        </div>
                                    </div>
                                    <RankValue rank={placement.rank} />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <Empty
                            className={styles.publicEmpty}
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description={playerRecordLang(
                                cutoff ? 'leaderboard.noPublicPlacement' : 'leaderboard.empty'
                            )}
                        />
                    )}
                    {placements.length > 0 && (
                        <div className={styles.listScope}>
                            <span>
                                {playerRecordLang('leaderboard.scope', { rank: rankLimit })}
                            </span>
                        </div>
                    )}
                </section>
            </DataCard>

            <ResponsiveModal
                className={styles.shareModal}
                size="standard"
                open={shareOpen}
                title={playerRecordLang('leaderboard.shareModalTitle')}
                onCancel={() => setShareOpen(false)}
                footer={[
                    <Button key="close" onClick={() => setShareOpen(false)}>
                        {playerRecordLang('leaderboard.shareClose')}
                    </Button>,
                    <Button
                        key="download"
                        icon={<DownloadOutlined />}
                        disabled={!shareImage}
                        onClick={downloadShareImage}
                    >
                        {playerRecordLang('leaderboard.shareDownload')}
                    </Button>,
                    <Button
                        key="share"
                        type="primary"
                        icon={<ShareAltOutlined />}
                        disabled={!shareImage}
                        onClick={shareImageFile}
                    >
                        {playerRecordLang('leaderboard.shareNow')}
                    </Button>,
                ]}
            >
                {shareImage && (
                    <img
                        className={styles.sharePreview}
                        src={shareImage}
                        alt={playerRecordLang('leaderboard.sharePreviewAlt')}
                    />
                )}
            </ResponsiveModal>
        </>
    );
};

export default LeaderboardPlacementsCard;
