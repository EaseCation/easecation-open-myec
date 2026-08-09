// 社区风格的反馈列表项组件（支持 /feedback/list 与 /feedback/subscriptions 统一返回的 FeedbackListItemDto）

import React from 'react';
import { Card, Typography, Space, Tag, Checkbox } from 'antd';
import { TeamOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import { FeedbackListItemDto } from '@ecuc/shared/types/ticket.types';
import { useTheme } from '@common/contexts/ThemeContext';
import { ltransFeedbackStatusBarColor } from '@common/languageTrans';
import { formatSmartTime } from '@common/components/TimeConverter';
import { gLang } from '@common/language';
import FeedbackTagGroup from '@common/components/Feedback/FeedbackTagGroup';

const { Text } = Typography;

interface FeedbackListItemProps {
    ticket: FeedbackListItemDto;
    to: string;
    /** 是否展示解决时间（近期解决 tab 使用） */
    showCompleteTime?: boolean;
    /** 管理模式下点击卡片切换选中，不跳转详情 */
    selectable?: boolean;
    selected?: boolean;
    onSelectChange?: (selected: boolean) => void;
}

const FeedbackListItem: React.FC<FeedbackListItemProps> = ({
    ticket,
    to,
    showCompleteTime,
    selectable,
    selected,
    onSelectChange,
}) => {
    const { getThemeColor } = useTheme();
    const title = ticket.title.replace(/^反馈:\s*/, '');
    const lastReplyTime = ticket.lastReplyTime ?? ticket.create_time;
    const hasReply = lastReplyTime !== ticket.create_time;
    const replyCount = hasReply ? (ticket.replyCount ?? 0) : 0;
    const statusColor = ltransFeedbackStatusBarColor(ticket.status);
    const showBar = ticket.status !== 'O';
    const isSelected = Boolean(selectable && selected);
    const selectionTransition =
        'border-color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard)';

    const defaultBorderColor = getThemeColor({ light: '#f0f0f0', dark: '#303030' });
    const defaultBackground = getThemeColor({ light: '#ffffff', dark: '#141414' });
    const selectedBorderColor = '#1677ff';
    const selectedBackground = getThemeColor({ light: '#e6f4ff', dark: '#111a2c' });

    const card = (
        <Card
            hoverable={!selectable}
            style={{
                borderRadius: 8,
                overflow: 'hidden',
                ...(selectable
                    ? {
                          border: `2px solid ${isSelected ? selectedBorderColor : defaultBorderColor}`,
                          background: isSelected ? selectedBackground : defaultBackground,
                          boxShadow: isSelected ? '0 4px 14px rgba(22, 119, 255, 0.18)' : 'none',
                          transition: selectionTransition,
                      }
                    : {
                          border: `1px solid ${defaultBorderColor}`,
                          transition:
                              'box-shadow var(--motion-duration-fast) var(--motion-ease-standard), transform var(--motion-duration-fast) var(--motion-ease-standard)',
                      }),
            }}
            bodyStyle={{ padding: '12px 16px' }}
            onMouseEnter={
                selectable
                    ? undefined
                    : e => {
                          e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                      }
            }
            onMouseLeave={
                selectable
                    ? undefined
                    : e => {
                          e.currentTarget.style.boxShadow = '';
                          e.currentTarget.style.transform = '';
                      }
            }
        >
            <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                {showBar && (
                    <div
                        style={{
                            width: 3,
                            borderRadius: 99,
                            background: statusColor,
                            flexShrink: 0,
                            alignSelf: 'stretch',
                        }}
                    />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                        style={{
                            marginBottom: 6,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                        }}
                    >
                        <Text strong style={{ fontSize: 'var(--ec-font-md)', lineHeight: 1.5 }}>
                            {title}
                        </Text>
                        <FeedbackTagGroup
                            publicTags={ticket.publicTags}
                            progressTag={ticket.progressTag}
                            showProgress
                        />
                        {ticket.feedbackType === 'BUG' ? (
                            <Tag color="red">{gLang('feedback.typeBug')}</Tag>
                        ) : ticket.feedbackType === 'SUGGESTION' ? (
                            <Tag color="green">{gLang('feedback.typeSuggestion')}</Tag>
                        ) : null}
                        {ticket.isPoll && <Tag color="gold">{gLang('poll.feedbackTag')}</Tag>}
                    </div>
                    <Space wrap size="small" style={{ fontSize: 'var(--ec-font-xs)' }}>
                        {showCompleteTime && ticket.complete_time ? (
                            <Text type="secondary">
                                {gLang('feedback.resolvedAt')}{' '}
                                {formatSmartTime(ticket.complete_time)}
                            </Text>
                        ) : ticket.create_time ? (
                            <Text type="secondary">
                                {gLang('feedback.createdAt')} {formatSmartTime(ticket.create_time)}
                            </Text>
                        ) : null}
                        <>
                            {ticket.create_time && <Text type="secondary">·</Text>}
                            <Text type="secondary">
                                {gLang('feedback.reply').replace('{count}', String(replyCount))}
                            </Text>
                        </>
                        {ticket.subscriptionCount > 0 && (
                            <>
                                <Text type="secondary">·</Text>
                                <Text type="secondary">
                                    <TeamOutlined
                                        style={{ fontSize: 'var(--ec-font-xs)', marginRight: 3 }}
                                    />
                                    {ticket.subscriptionCount}
                                </Text>
                            </>
                        )}
                        {lastReplyTime && lastReplyTime !== ticket.create_time && (
                            <>
                                <Text type="secondary">·</Text>
                                <Text type="secondary">
                                    {gLang('feedback.lastReplyAt')} {formatSmartTime(lastReplyTime)}
                                </Text>
                            </>
                        )}
                    </Space>
                </div>
            </div>
        </Card>
    );

    if (!selectable) {
        return (
            <Link to={to} style={{ textDecoration: 'none', display: 'block' }}>
                {card}
            </Link>
        );
    }

    const handleToggleSelect = () => {
        onSelectChange?.(!selected);
    };

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={handleToggleSelect}
            onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleToggleSelect();
                }
            }}
            style={{
                display: 'flex',
                alignItems: 'stretch',
                gap: 12,
                cursor: 'pointer',
                outline: 'none',
                borderRadius: 8,
                transition: 'transform var(--motion-duration-fast) var(--motion-ease-standard)',
            }}
            onMouseDown={e => {
                if (e.button === 0) e.currentTarget.style.transform = 'scale(0.992)';
            }}
            onMouseUp={e => {
                e.currentTarget.style.transform = 'scale(1)';
            }}
            onMouseLeave={e => {
                e.currentTarget.style.transform = 'scale(1)';
            }}
        >
            <Checkbox
                checked={selected}
                onChange={e => onSelectChange?.(e.target.checked)}
                onClick={e => e.stopPropagation()}
                style={{
                    alignSelf: 'center',
                    flexShrink: 0,
                    transition: 'transform var(--motion-duration-fast) var(--motion-ease-standard)',
                }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>{card}</div>
        </div>
    );
};

export default FeedbackListItem;
