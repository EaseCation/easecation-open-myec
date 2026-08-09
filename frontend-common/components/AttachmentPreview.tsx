import React, { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { Button, Flex, Image, Spin } from 'antd';
import { gLang } from '../language';
import { VideoPlayerComponent } from './Common';
import { instantImagePreviewConfig } from './ImagePreview/previewConfig';
import { generateTemporaryUrl } from '../utils/uploadUtils';

const OSS_HOST = 'https://ec-user-center.oss-cn-hangzhou.aliyuncs.com/';

const isHttpUrl = (value: string): boolean => /^https?:\/\//i.test(value);

const toPreviewSource = async (attachment: string): Promise<string> => {
    if (!attachment) return '';
    if (!isHttpUrl(attachment)) {
        return generateTemporaryUrl(`${OSS_HOST}${attachment}`);
    }
    if (attachment.startsWith(OSS_HOST)) {
        return generateTemporaryUrl(attachment);
    }
    return attachment;
};

const getDisplayName = (attachment: string): string => {
    const fileName = attachment.substring(attachment.lastIndexOf('/') + 1) || attachment;
    const match = fileName.match(/^(\d{14})_(.+)$/);
    if (!match) return fileName;
    const dateTime = dayjs(match[1], 'YYYYMMDDHHmmss').format('YYYY-MM-DD HH:mm:ss');
    return `[${dateTime}] ${match[2]}`;
};

export interface AttachmentPreviewProps {
    attachments?: string[] | null;
    thumbSize?: number;
}

export const AttachmentPreview: React.FC<AttachmentPreviewProps> = ({
    attachments,
    thumbSize = 50,
}) => {
    const normalizedAttachments = useMemo(
        () => (attachments || []).filter((item): item is string => typeof item === 'string' && item.trim() !== ''),
        [attachments]
    );
    const [urls, setUrls] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState<boolean>(normalizedAttachments.length > 0);

    useEffect(() => {
        let mounted = true;
        const fetchUrls = async () => {
            if (normalizedAttachments.length === 0) {
                setUrls({});
                setLoading(false);
                return;
            }
            setLoading(true);
            const results = await Promise.all(
                normalizedAttachments.map(async attachment => {
                    try {
                        return [attachment, await toPreviewSource(attachment)] as const;
                    } catch {
                        return [attachment, isHttpUrl(attachment) ? attachment : ''] as const;
                    }
                })
            );
            if (!mounted) return;
            setUrls(Object.fromEntries(results));
            setLoading(false);
        };

        fetchUrls();
        return () => {
            mounted = false;
        };
    }, [normalizedAttachments]);

    if (normalizedAttachments.length === 0) return null;

    return (
        <Flex wrap gap="small">
            <Image.PreviewGroup preview={instantImagePreviewConfig}>
                {normalizedAttachments.map(attachment => {
                    const lowerAttachment = attachment.toLowerCase();
                    if (loading) {
                        return <Spin key={attachment} />;
                    }
                    if (lowerAttachment.match(/\.(mp4|mov|webm)(\?.*)?$/)) {
                        return (
                            <VideoPlayerComponent
                                key={attachment}
                                src={urls[attachment] || ''}
                                width={thumbSize}
                                height={thumbSize}
                            />
                        );
                    }
                    if (lowerAttachment.match(/\.(jpg|jpeg|png|gif|bmp|webp|svg)(\?.*)?$/)) {
                        return (
                            <Image
                                key={attachment}
                                width={thumbSize}
                                height={thumbSize}
                                src={urls[attachment] || ''}
                            />
                        );
                    }
                    return (
                        <Button
                            type="dashed"
                            key={attachment}
                            style={{
                                whiteSpace: 'normal',
                                wordBreak: 'break-all',
                                height: 'auto',
                                lineHeight: 'normal',
                                padding: '8px',
                            }}
                            onClick={() => window.open(urls[attachment] || attachment, '_blank')}
                        >
                            {gLang('common.download')} {getDisplayName(attachment)}
                        </Button>
                    );
                })}
            </Image.PreviewGroup>
        </Flex>
    );
};

export default AttachmentPreview;
