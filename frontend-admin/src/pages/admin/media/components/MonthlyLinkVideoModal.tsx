// E点申请 / 工单详情：B站与抖音视频解析预览弹窗（管理端）
import React, { useEffect, useState } from 'react';
import { App, Spin, Descriptions } from 'antd';
import { fetchData } from '@common/axiosConfig';
import { isCurrentMonth } from '@ecuc/shared/utils/MediaisCurrent';
import { gLang } from '@common/language';
import { extractDouyinUrlFromText } from '@common/utils/mediaVideoLink';
import { ResponsiveModal } from '@common/components/Overlay';

interface MonthlyLinkVideoModalProps {
    /** B 站 BV 号 */
    bv?: string | null;
    /** 抖音 aweme_id */
    awemeId?: string | null;
    /** 抖音短链或分享文案（无 aweme_id 时先 convert） */
    douyinUrl?: string | null;
    open: boolean;
    onCancel: () => void;
}

const MonthlyLinkVideoModal: React.FC<MonthlyLinkVideoModalProps> = ({
    bv,
    awemeId: awemeIdProp,
    douyinUrl,
    open,
    onCancel,
}) => {
    const { message: messageApi } = App.useApp();
    const [loading, setLoading] = useState(false);
    const [videoInfo, setVideoInfo] = useState<any>(null);
    const [resolvedAwemeId, setResolvedAwemeId] = useState<string | null>(awemeIdProp || null);
    const isDouyin = Boolean(awemeIdProp || douyinUrl || resolvedAwemeId);

    useEffect(() => {
        if (!open) {
            setVideoInfo(null);
            setResolvedAwemeId(awemeIdProp || null);
            return;
        }

        if (bv) {
            setLoading(true);
            fetchData({
                url: `/proxy/bilibili/video/${bv}`,
                method: 'GET',
                data: { ua: navigator.userAgent },
                setData: (data: any) => {
                    setVideoInfo(data);
                    setLoading(false);
                },
            }).catch(() => {
                messageApi.error(gLang('monthlyLinkVideo.fetchError'));
                setLoading(false);
            });
            return;
        }

        const loadDouyin = async () => {
            setLoading(true);
            let id = awemeIdProp || null;
            try {
                if (!id && douyinUrl) {
                    const cleaned = extractDouyinUrlFromText(douyinUrl) || douyinUrl.trim();
                    await fetchData({
                        url: '/proxy/douyin/convert-link',
                        method: 'GET',
                        data: { url: cleaned, ua: navigator.userAgent },
                        setData: (data: any) => {
                            if (data?.awemeId) {
                                id = data.awemeId;
                            }
                        },
                    });
                }
                if (!id) {
                    setLoading(false);
                    return;
                }
                setResolvedAwemeId(id);
                await fetchData({
                    url: `/proxy/douyin/video/${id}`,
                    method: 'GET',
                    data: { ua: navigator.userAgent },
                    setData: (data: any) => {
                        setVideoInfo(data);
                        setLoading(false);
                    },
                });
            } catch {
                if (!id) {
                    messageApi.error(gLang('monthlyLinkVideo.fetchError'));
                }
                setLoading(false);
            }
        };

        if (awemeIdProp || douyinUrl) {
            void loadDouyin();
            return;
        }

        setVideoInfo(null);
    }, [open, bv, awemeIdProp, douyinUrl]);

    const awemeId = resolvedAwemeId || awemeIdProp;
    const modalTitle = isDouyin
        ? gLang('monthlyLinkVideo.douyinTitle')
        : gLang('monthlyLinkVideo.title');

    return (
        <>
            <ResponsiveModal
                size="standard"
                title={modalTitle}
                open={open}
                onCancel={onCancel}
                footer={null}
            >
                {loading ? (
                    <Spin />
                ) : videoInfo ? (
                    <>
                        <Descriptions column={1}>
                            <Descriptions.Item label={gLang('monthlyLinkVideo.labels.title')}>
                                {videoInfo.title || '-'}
                            </Descriptions.Item>
                            <Descriptions.Item
                                label={
                                    isDouyin
                                        ? gLang('monthlyLinkVideo.labels.author')
                                        : gLang('monthlyLinkVideo.labels.up')
                                }
                            >
                                {videoInfo.up || '-'}
                            </Descriptions.Item>
                            {!isDouyin && (
                                <Descriptions.Item
                                    label={gLang('monthlyLinkVideo.labels.playCount')}
                                >
                                    {videoInfo.playCount}
                                </Descriptions.Item>
                            )}
                            {!isDouyin && (
                                <Descriptions.Item
                                    label={gLang('monthlyLinkVideo.labels.likeCount')}
                                >
                                    {videoInfo.likeCount}
                                </Descriptions.Item>
                            )}
                            {isDouyin ? (
                                <Descriptions.Item label={gLang('monthlyLinkVideo.labels.awemeId')}>
                                    {videoInfo.awemeId || awemeId}
                                </Descriptions.Item>
                            ) : (
                                <Descriptions.Item label={gLang('monthlyLinkVideo.labels.bvid')}>
                                    {videoInfo.bvid}
                                </Descriptions.Item>
                            )}
                            {videoInfo.pubdate ? (
                                <Descriptions.Item label={gLang('monthlyLinkVideo.labels.pubdate')}>
                                    {videoInfo.pubdate}
                                </Descriptions.Item>
                            ) : null}
                            {videoInfo.pubdate ? (
                                isCurrentMonth(videoInfo.pubdate) ? (
                                    <Descriptions.Item>
                                        <span style={{ color: 'green' }}>
                                            {gLang('monthlyLinkVideo.currentMonth')}
                                        </span>
                                    </Descriptions.Item>
                                ) : (
                                    <Descriptions.Item>
                                        <span style={{ color: 'red' }}>
                                            {gLang('monthlyLinkVideo.notCurrentMonth')}
                                        </span>
                                    </Descriptions.Item>
                                )
                            ) : null}
                        </Descriptions>
                        <div style={{ marginTop: 20, textAlign: 'center' }}>
                            {isDouyin ? (
                                <iframe
                                    title="douyin-player"
                                    src={
                                        videoInfo.playerUrl ||
                                        `https://open.douyin.com/player/video?vid=${awemeId}&autoplay=0`
                                    }
                                    allowFullScreen
                                    referrerPolicy="unsafe-url"
                                    style={{
                                        width: '100%',
                                        aspectRatio: '9 / 16',
                                        maxWidth: '360px',
                                        maxHeight: '640px',
                                        borderRadius: '8px',
                                        border: 'none',
                                    }}
                                />
                            ) : (
                                <iframe
                                    title="bilibili-player"
                                    src={`//player.bilibili.com/player.html?isOutside=true&bvid=${bv}&p=1`}
                                    allowFullScreen
                                    style={{
                                        width: '100%',
                                        aspectRatio: '16 / 9',
                                        maxWidth: '800px',
                                        borderRadius: '8px',
                                        border: 'none',
                                    }}
                                />
                            )}
                        </div>
                    </>
                ) : isDouyin && awemeId ? (
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ marginBottom: 12 }}>
                            {gLang('monthlyLinkVideo.metaFallback')}
                        </div>
                        <iframe
                            title="douyin-player"
                            src={`https://open.douyin.com/player/video?vid=${awemeId}&autoplay=0`}
                            allowFullScreen
                            referrerPolicy="unsafe-url"
                            style={{
                                width: '100%',
                                aspectRatio: '9 / 16',
                                maxWidth: '360px',
                                maxHeight: '640px',
                                borderRadius: '8px',
                                border: 'none',
                            }}
                        />
                    </div>
                ) : (
                    <div>{gLang('monthlyLinkVideo.noData')}</div>
                )}
            </ResponsiveModal>
        </>
    );
};

export default MonthlyLinkVideoModal;
