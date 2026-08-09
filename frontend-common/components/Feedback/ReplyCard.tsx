// 社区风格的回复卡片组件

import React from 'react';
import Card from 'antd/es/card';
import { App } from 'antd';
import Typography from 'antd/es/typography';
import Space from 'antd/es/space';
import Tag from 'antd/es/tag';
import Image from 'antd/es/image';
import Flex from 'antd/es/flex';
import Button from 'antd/es/button';
import Divider from 'antd/es/divider';
import Spin from 'antd/es/spin';
import {
    CrownOutlined,
    DeleteOutlined,
    EllipsisOutlined,
    LockOutlined,
    TrophyOutlined,
} from '@ant-design/icons';
import { TicketDetail, TicketAction } from '@ecuc/shared/types/ticket.types';
import { HTMLComponent, VideoPlayerComponent } from '@common/components/Common';
import { instantImagePreviewConfig } from '@common/components/ImagePreview/previewConfig';
import { generateTemporaryUrl } from '@common/utils/uploadUtils';
import { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import { gLang } from '@common/language';
import { formatSmartTime } from '@common/components/TimeConverter';
import useIsPC from '@common/hooks/useIsPC';
import { useTheme } from '@common/contexts/ThemeContext';
import CollapsibleFeedbackBody, { getFeedbackPlainTextLength } from './CollapsibleFeedbackBody';

const { Text } = Typography;

const FEEDBACK_REPLY_CONTENT_STYLE = `
.feedback-reply-content {
    min-width: 0;
    max-width: 100%;
    overflow-x: auto;
    overflow-wrap: anywhere;
    word-break: break-word;
}

.feedback-reply-content :where(p, div, span, li, h1, h2, h3, h4, h5, h6, td, th, a) {
    overflow-wrap: anywhere;
    word-break: break-word;
}

.feedback-reply-content img,
.feedback-reply-content video,
.feedback-reply-content iframe {
    max-width: 100%;
    height: auto;
}

.feedback-reply-content a {
    overflow-wrap: anywhere;
    word-break: break-all;
}

.feedback-reply-content table {
    border-collapse: collapse;
    width: 100%;
    max-width: 100%;
    margin: 8px 0;
    display: block;
    overflow-x: auto;
}

.feedback-reply-content th,
.feedback-reply-content td {
    border: 1px solid #d9d9d9;
    padding: 6px 8px;
    text-align: left;
}

.feedback-reply-content th {
    background: rgba(0, 0, 0, 0.02);
    font-weight: 600;
}

.feedback-reply-content pre {
    margin: 8px 0;
    padding: 12px;
    overflow-x: auto;
    max-width: 100%;
    background: rgba(0, 0, 0, 0.04);
    border-radius: 6px;
    border: 1px solid #f0f0f0;
}

.feedback-reply-content code {
    font-family: monospace;
    font-size: var(--ec-font-sm);
    background: rgba(0, 0, 0, 0.06);
    padding: 2px 6px;
    border-radius: 4px;
    overflow-wrap: anywhere;
    word-break: break-all;
}

.feedback-reply-content pre code {
    background: transparent;
    padding: 0;
}

.feedback-reply-content del {
    text-decoration: line-through;
}

.feedback-reply-content hr {
    border: 0;
    border-top: 1px solid var(--feedback-divider-color, #f0f0f0);
    margin: 12px 0;
}

.feedback-reply-content blockquote {
    margin: 12px 0;
    padding-left: 12px;
    border-left: 3px solid var(--feedback-blockquote-border-color, #d9d9d9);
    color: var(--feedback-blockquote-text-color, rgba(0, 0, 0, 0.65));
}

.feedback-reply-content blockquote > :first-child {
    margin-top: 0;
}

.feedback-reply-content blockquote > :last-child {
    margin-bottom: 0;
}

[data-theme="dark"] .feedback-reply-content th,
[data-theme="dark"] .feedback-reply-content td {
    border-color: #434343;
}

[data-theme="dark"] .feedback-reply-content th {
    background: rgba(255, 255, 255, 0.04);
}

[data-theme="dark"] .feedback-reply-content pre {
    background: rgba(0, 0, 0, 0.25);
    border-color: #303030;
}

[data-theme="dark"] .feedback-reply-content code {
    background: rgba(255, 255, 255, 0.08);
}

[data-theme="dark"] .feedback-reply-content pre code {
    background: transparent;
}

.feedback-vip-name {
    position: relative;
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    padding: 0 2px;
    border-radius: 4px;
}


.feedback-vip-name-text {
    position: relative;
    z-index: var(--ec-z-raised);
    color: var(--feedback-vip-color);
    text-shadow: var(--feedback-vip-text-shadow);
}
`;

interface ReplyCardProps {
    details: TicketDetail[];
    startFloorNumber: number;
    /** 楼中楼：detail id -> 楼层号，用于显示「回复 #N楼」 */
    detailIdToFloor?: Record<number, number>;
    /** 是否允许回复（楼中楼时展示回复按钮） */
    canReply?: boolean;
    /** 业务方可按单条 detail 控制是否展示回复按钮 */
    canReplyToDetail?: (detail: TicketDetail, level: number) => boolean;
    /** 点击「回复」时回调，传入被回复的 detail id */
    onReplyTo?: (detailId: number) => void;
    /** 管理端：设为精华，传入该条回复的 detail id */
    onSetFeatured?: (detailId: number) => void;
    /** 管理端：编辑该条 detail，传入该条回复的 detail id，由父组件打开编辑模态框 */
    onEditDetail?: (detailId: number) => void;
    /** 用户侧：撤回 30 秒内发表的反馈发言 */
    onRevokeDetail?: (detailId: number) => void;
    marginBottom?: number;
    /** 使用 contentHtml（管理端 URL）代替 contentHtmlUser（用户端 URL） */
    useAdminHtml?: boolean;
    /** 业务方可在作者、楼层、时间等基础信息旁补充标签 */
    renderMetaExtra?: (detail: TicketDetail, level: number) => React.ReactNode;
    /** 业务方可在正文前插入引用、关联对象等上下文 */
    renderBeforeContent?: (detail: TicketDetail) => React.ReactNode;
    /** 业务方可为单条回复外层添加样式类 */
    renderItemClassName?: (detail: TicketDetail, level: number) => string | undefined;
    /** 业务方可覆盖顶级回复楼号；返回 null 表示不展示楼号 */
    getFloorNumber?: (
        detail: TicketDetail,
        level: number,
        defaultFloorNumber: number
    ) => number | null;
    /** 覆盖回复按钮文案 */
    replyButtonLabel?: string;
}

// 附件预览组件
const AttachmentPreview: React.FC<{ attachments: string[] }> = ({ attachments }) => {
    const [urls, setUrls] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchUrls = async () => {
            setLoading(true);
            const urlPromises = (attachments || []).map(async attachment => {
                try {
                    const fullUrl = attachment.startsWith('http')
                        ? attachment
                        : `https://ec-user-center.oss-cn-hangzhou.aliyuncs.com/${attachment}`;
                    const tempUrl = await generateTemporaryUrl(fullUrl);
                    return { [attachment]: tempUrl };
                } catch {
                    // 即使生成临时URL失败，也使用完整的OSS URL作为备用
                    return {
                        [attachment]: attachment.startsWith('http')
                            ? attachment
                            : `https://ec-user-center.oss-cn-hangzhou.aliyuncs.com/${attachment}`,
                    };
                }
            });

            const results = await Promise.all(urlPromises);
            const finalUrlMap = results.reduce((acc, urlObj) => ({ ...acc, ...urlObj }), {});
            setUrls(finalUrlMap);
            setLoading(false);
        };
        fetchUrls();
    }, [attachments]);

    return (
        <Flex wrap gap="small" style={{ marginTop: 16 }}>
            <Image.PreviewGroup preview={instantImagePreviewConfig}>
                {attachments?.map(attachment => {
                    const lowerAttachment = attachment.toLowerCase();
                    const attachmentSize = 80;
                    if (loading) {
                        return <Spin key={attachment} size="small" />;
                    } else if (lowerAttachment.match(/\.(mp4|mov|webm)$/)) {
                        return (
                            <VideoPlayerComponent
                                key={attachment}
                                src={urls[attachment] || ''}
                                width={attachmentSize}
                                height={attachmentSize}
                            />
                        );
                    } else if (lowerAttachment.match(/\.(jpg|jpeg|png|gif|bmp|webp|svg)$/)) {
                        return (
                            <Image
                                key={attachment}
                                width={attachmentSize}
                                height={attachmentSize}
                                src={urls[attachment] || ''}
                                style={{ borderRadius: 4 }}
                            />
                        );
                    } else {
                        return (
                            <Button
                                type="dashed"
                                key={attachment}
                                size="small"
                                onClick={() => window.open(urls[attachment] || '', '_blank')}
                            >
                                {(() => {
                                    const fileName = attachment.substring(
                                        attachment.lastIndexOf('/') + 1
                                    );
                                    const pattern = /^(\d{14})_(.+)$/;
                                    const match = fileName.match(pattern);
                                    if (match) {
                                        const dateTime = dayjs(match[1], 'YYYYMMDDHHmmss').format(
                                            'MM-DD HH:mm'
                                        );
                                        return `[${dateTime}] ${match[2]}`;
                                    }
                                    return fileName.length > 20
                                        ? fileName.substring(0, 20) + '...'
                                        : fileName;
                                })()}
                            </Button>
                        );
                    }
                })}
            </Image.PreviewGroup>
        </Flex>
    );
};

const ReplyCard: React.FC<ReplyCardProps> = ({
    details,
    startFloorNumber,
    canReply,
    canReplyToDetail,
    onReplyTo,
    onSetFeatured,
    onEditDetail,
    onRevokeDetail,
    marginBottom,
    useAdminHtml,
    renderMetaExtra,
    renderBeforeContent,
    renderItemClassName,
    getFloorNumber,
    replyButtonLabel,
}) => {
    const { getThemeColor } = useTheme();
    const dividerColor = getThemeColor({ light: '#f0f0f0', dark: '#303030' });
    const blockquoteBorderColor = getThemeColor({ light: '#d9d9d9', dark: '#434343' });
    const blockquoteTextColor = getThemeColor({
        light: 'rgba(0, 0, 0, 0.65)',
        dark: 'rgba(255, 255, 255, 0.65)',
    });
    const { modal } = App.useApp();
    const isPC = useIsPC();
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const hasRevokeCountdown = details.some(detail => {
            const deadline = detail.canRevokeUntil ? dayjs(detail.canRevokeUntil).valueOf() : 0;
            return deadline > Date.now();
        });
        if (!hasRevokeCountdown) return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [details]);

    const getVipNameStyle = (vipLevel?: number): React.CSSProperties | null => {
        if (!vipLevel || vipLevel < 1 || vipLevel > 4) return null;
        const palette: Record<
            number,
            { color: string; line: string; glow: string; shadow: string }
        > = {
            1: {
                color: getThemeColor({ light: '#0f766e', dark: '#5eead4' }),
                line: 'linear-gradient(90deg, #14b8a6, #38bdf8)',
                glow: '0 0 8px rgba(20, 184, 166, 0.35)',
                shadow: '0 0 8px rgba(20, 184, 166, 0.25)',
            },
            2: {
                color: getThemeColor({ light: '#b45309', dark: '#fbbf24' }),
                line: 'linear-gradient(90deg, #f59e0b, #facc15)',
                glow: '0 0 10px rgba(245, 158, 11, 0.42)',
                shadow: '0 0 9px rgba(250, 204, 21, 0.28)',
            },
            3: {
                color: getThemeColor({ light: '#c026d3', dark: '#f0abfc' }),
                line: 'linear-gradient(90deg, #ec4899, #a78bfa, #38bdf8)',
                glow: '0 0 12px rgba(236, 72, 153, 0.45)',
                shadow: '0 0 10px rgba(167, 139, 250, 0.32)',
            },
            4: {
                color: getThemeColor({ light: '#be123c', dark: '#fb7185' }),
                line: 'linear-gradient(90deg, #f43f5e, #f97316, #facc15)',
                glow: '0 0 14px rgba(244, 63, 94, 0.5)',
                shadow: '0 0 11px rgba(249, 115, 22, 0.35)',
            },
        };
        const item = palette[vipLevel];
        return {
            ['--feedback-vip-color' as string]: item.color,
            ['--feedback-vip-line' as string]: item.line,
            ['--feedback-vip-glow' as string]: item.glow,
            ['--feedback-vip-text-shadow' as string]: item.shadow,
        } as React.CSSProperties;
    };
    // 递归渲染评论和回复
    const renderCommentWithReplies = (
        comment: TicketDetail,
        index: number,
        isLast: boolean,
        level: number = 0
    ) => {
        const floorNumber = startFloorNumber + index;
        const displayFloorNumber = getFloorNumber
            ? getFloorNumber(comment, level, floorNumber)
            : floorNumber;
        const hasOperator = !!comment.operator;
        const isNote = comment.action === TicketAction.Note;
        const revokeDeadline = comment.canRevokeUntil ? dayjs(comment.canRevokeUntil).valueOf() : 0;
        const canRevoke = Boolean(onRevokeDetail && revokeDeadline > now);
        const vipNameStyle = getVipNameStyle(comment.vipLevel);
        // 获取当前评论的所有回复
        const replies = details.filter(d => d.parentDetailId === comment.id);

        // 计算缩进大小 - 所有回复使用相同的缩进
        const baseIndent = startFloorNumber === 1 ? 0 : 16;
        const replyIndent = baseIndent + (isPC ? 24 : 16); // 移动端使用更小的缩进

        const dividerStyle = { margin: '0', borderColor: dividerColor };

        return (
            <React.Fragment key={comment.id}>
                <div
                    id={`feedback-floor-${comment.id}`}
                    className={renderItemClassName?.(comment, level)}
                    style={{
                        minWidth: 0,
                        paddingLeft: level === 0 ? baseIndent : replyIndent,
                        marginLeft: startFloorNumber === 1 ? 0 : -16,
                        paddingRight: startFloorNumber === 1 ? 0 : 16,
                        paddingTop:
                            level === 0
                                ? startFloorNumber === 1 || index === 0
                                    ? 0
                                    : 16
                                : isPC
                                  ? 6
                                  : 4,
                        paddingBottom:
                            level === 0
                                ? startFloorNumber === 1 || isLast
                                    ? 0
                                    : 16
                                : isPC
                                  ? 6
                                  : 4,
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            marginBottom: level === 0 ? (isPC ? 8 : 6) : isPC ? 4 : 3,
                            flexWrap: 'wrap',
                            gap: level === 0 ? (isPC ? 8 : 6) : isPC ? 4 : 3,
                        }}
                    >
                        <Space wrap>
                            {isNote && (
                                <Tag color="default" style={{ margin: 0 }}>
                                    <LockOutlined style={{ marginRight: 4, fontSize: 'var(--ec-font-xs)' }} />
                                    {gLang('feedback.replyAsNote')}
                                </Tag>
                            )}
                            {hasOperator && !isNote && (
                                <Tag
                                    icon={<CrownOutlined />}
                                    color="blue"
                                    style={{
                                        margin: 0,
                                        background: getThemeColor({
                                            light: '#1677ff',
                                            dark: '#1668dc',
                                        }),
                                        color: '#fff',
                                    }}
                                >
                                    {comment.operator}
                                </Tag>
                            )}
                            {comment.displayTitle &&
                                (vipNameStyle && !isNote ? (
                                    <span className="feedback-vip-name" style={vipNameStyle}>
                                        <Text
                                            strong
                                            className="feedback-vip-name-text"
                                            style={{ fontSize: level === 0 ? 14 : 13 }}
                                        >
                                            {comment.displayTitle}
                                        </Text>
                                        <Tag
                                            color={comment.vipLevel === 4 ? 'volcano' : 'gold'}
                                            style={{
                                                marginInlineStart: 6,
                                                marginInlineEnd: 0,
                                                lineHeight: '18px',
                                                fontSize: 'var(--ec-font-xs)',
                                            }}
                                        >
                                            VIP{comment.vipLevel}
                                        </Tag>
                                    </span>
                                ) : (
                                    <Text
                                        strong={!isNote}
                                        style={{
                                            fontSize: level === 0 ? 14 : 13,
                                            color: isNote
                                                ? getThemeColor({
                                                      light: 'rgba(0, 0, 0, 0.45)',
                                                      dark: 'rgba(255, 255, 255, 0.45)',
                                                  })
                                                : undefined,
                                            opacity: isNote ? 0.85 : 1,
                                        }}
                                    >
                                        {comment.displayTitle}
                                    </Text>
                                ))}
                            {comment.seedRankTitle && !isNote && (
                                <Tag
                                    icon={<TrophyOutlined />}
                                    color="gold"
                                    style={{ margin: 0, maxWidth: '100%' }}
                                >
                                    {comment.seedRankTitle}
                                </Tag>
                            )}
                            {/* 只有顶级评论显示楼数 */}
                            {level === 0 && displayFloorNumber != null && (
                                <Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                                    #{displayFloorNumber}
                                    {gLang('feedback.floorSuffix')}
                                </Text>
                            )}
                            {/* 回复显示回复对象 */}
                            {level > 0 && (
                                <Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                                    {(() => {
                                        // 找到被回复的评论
                                        const repliedComment = details.find(
                                            d => d.id === comment.parentDetailId
                                        );
                                        if (!repliedComment) return '';

                                        // 只显示被回复对象的用户名
                                        return gLang('feedback.replyToUser').replace(
                                            '{user}',
                                            repliedComment.displayTitle || ''
                                        );
                                    })()}
                                </Text>
                            )}
                            {canReply &&
                                onReplyTo &&
                                (canReplyToDetail?.(comment, level) ?? true) && (
                                    <Button
                                        type="link"
                                        size="small"
                                        style={{ padding: 0, height: 'auto', fontSize: 'var(--ec-font-xs)' }}
                                        onClick={() => onReplyTo(comment.id)}
                                    >
                                        {replyButtonLabel || gLang('feedback.replyThis')}
                                    </Button>
                                )}
                            {canRevoke && (
                                <Button
                                    type="link"
                                    size="small"
                                    danger
                                    icon={<DeleteOutlined />}
                                    style={{ padding: 0, height: 'auto', fontSize: 'var(--ec-font-xs)' }}
                                    onClick={() => onRevokeDetail?.(comment.id)}
                                >
                                    {gLang('feedback.revokeReply')}
                                </Button>
                            )}
                            {onSetFeatured &&
                                !comment.operator?.includes?.(gLang('feedbackReply.highlight')) && (
                                    <Button
                                        type="link"
                                        size="small"
                                        style={{ padding: 0, height: 'auto', fontSize: 'var(--ec-font-xs)' }}
                                        onClick={() => {
                                            modal.confirm({
                                                title: gLang('feedback.setFeatured'),
                                                content: gLang('feedback.setFeaturedConfirm'),
                                                okText: gLang('common.confirm'),
                                                cancelText: gLang('common.cancel'),
                                                onOk: () => onSetFeatured(comment.id),
                                            });
                                        }}
                                    >
                                        {gLang('feedback.setFeatured')}
                                    </Button>
                                )}
                            {onEditDetail && (
                                <Button
                                    type="link"
                                    size="small"
                                    icon={<EllipsisOutlined />}
                                    style={{ padding: 0, height: 'auto', fontSize: 'var(--ec-font-xs)' }}
                                    onClick={() => onEditDetail(comment.id)}
                                />
                            )}
                            {renderMetaExtra?.(comment, level)}
                        </Space>
                        {comment.create_time && (
                            <Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                                {formatSmartTime(comment.create_time)}
                            </Text>
                        )}
                    </div>

                    {renderBeforeContent?.(comment)}

                    {/* 回复内容：主楼不折叠；评论 >=180 字默认折叠，点击展开 */}
                    <CollapsibleFeedbackBody
                        plainTextLength={getFeedbackPlainTextLength(
                            comment.content,
                            useAdminHtml ? comment.contentHtml : comment.contentHtmlUser
                        )}
                        collapsible={startFloorNumber > 1}
                    >
                        <div
                            style={{
                                marginTop: level === 0 ? (isPC ? 16 : 12) : isPC ? 8 : 6,
                                lineHeight: 1.6,
                                minWidth: 0,
                                maxWidth: '100%',
                                overflowWrap: 'anywhere',
                                wordBreak: 'break-word',
                                color: isNote
                                    ? getThemeColor({
                                          light: 'rgba(0, 0, 0, 0.45)',
                                          dark: 'rgba(255, 255, 255, 0.45)',
                                      })
                                    : undefined,
                                opacity: isNote ? 0.85 : 1,
                            }}
                        >
                            {(() => {
                                const html = useAdminHtml
                                    ? comment.contentHtml
                                    : comment.contentHtmlUser;
                                return html != null && html !== '' ? (
                                    <HTMLComponent content={html} />
                                ) : (
                                    <>
                                        {(comment.content || '')
                                            .split('\n')
                                            .map((line, lineIndex, lines) => (
                                                <React.Fragment key={lineIndex}>
                                                    <HTMLComponent content={line} />
                                                    {lineIndex < lines.length - 1 && <br />}
                                                </React.Fragment>
                                            ))}
                                    </>
                                );
                            })()}
                        </div>
                    </CollapsibleFeedbackBody>

                    {/* 附件 */}
                    {comment.attachments && comment.attachments.length > 0 && (
                        <AttachmentPreview attachments={comment.attachments} />
                    )}
                </div>

                {/* 渲染回复 */}
                {replies.map((reply, replyIndex) => {
                    const replyIsLast = replyIndex === replies.length - 1 && isLast;
                    return (
                        <React.Fragment key={reply.id}>
                            {renderCommentWithReplies(reply, 0, replyIsLast, level + 1)}
                        </React.Fragment>
                    );
                })}

                {/* 顶级评论之间的分割线 */}
                {level === 0 && !isLast && <Divider style={dividerStyle} />}
            </React.Fragment>
        );
    };

    const renderReplyContent = () => {
        // 只处理顶级评论
        const topLevelDetails = details.filter(detail => detail.parentDetailId == null);

        return topLevelDetails.map((detail, index) => {
            const isLast = index === topLevelDetails.length - 1;
            return renderCommentWithReplies(detail, index, isLast, 0);
        });
    };

    return (
        <>
            <style>{FEEDBACK_REPLY_CONTENT_STYLE}</style>
            <Card
                style={{
                    marginBottom: marginBottom ?? 16,
                    borderRadius: 8,
                    border: startFloorNumber === 1 ? 'none' : `1px solid ${dividerColor}`,
                    boxShadow: startFloorNumber === 1 ? 'none' : undefined,
                    minWidth: 0,
                    overflow: 'hidden',
                }}
                bodyStyle={{ padding: startFloorNumber === 1 ? '0' : '16px' }}
            >
                <div
                    className="feedback-reply-content"
                    style={
                        {
                            ['--feedback-divider-color' as string]: dividerColor,
                            ['--feedback-blockquote-border-color' as string]: blockquoteBorderColor,
                            ['--feedback-blockquote-text-color' as string]: blockquoteTextColor,
                        } as React.CSSProperties
                    }
                >
                    {renderReplyContent()}
                </div>
            </Card>
        </>
    );
};

export default ReplyCard;
