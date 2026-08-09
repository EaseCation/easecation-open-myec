// 反馈回复正文折叠：主楼不折叠，评论达到字数阈值后可点击展开

import React, { useState } from 'react';
import Button from 'antd/es/button';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import { useTheme } from '@common/contexts/ThemeContext';

/** 评论达到该字数（含）时默认折叠 */
export const FEEDBACK_REPLY_COLLAPSE_CHAR_THRESHOLD = 180;

/** 折叠态可视区域最大高度（约 4 行正文） */
const COLLAPSED_MAX_HEIGHT_PX = 96;

/** 估算反馈正文字数（优先 content，否则从 HTML 去标签） */
export function getFeedbackPlainTextLength(
    content?: string | null,
    html?: string | null
): number {
    const text = (content || '').trim();
    if (text.length > 0) return text.length;
    if (!html) return 0;
    return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().length;
}

export interface CollapsibleFeedbackBodyProps {
    /** 纯文本字数，用于判断是否折叠 */
    plainTextLength: number;
    /** 是否允许折叠（主楼传 false） */
    collapsible?: boolean;
    children: React.ReactNode;
}

const CollapsibleFeedbackBody: React.FC<CollapsibleFeedbackBodyProps> = ({
    plainTextLength,
    collapsible = true,
    children,
}) => {
    const { getThemeColor } = useTheme();
    const [expanded, setExpanded] = useState(false);

    const shouldCollapse =
        collapsible && plainTextLength >= FEEDBACK_REPLY_COLLAPSE_CHAR_THRESHOLD;
    const isCollapsed = shouldCollapse && !expanded;

    const fadeBackground = getThemeColor({
        light: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 72%, rgba(255,255,255,1) 100%)',
        dark: 'linear-gradient(180deg, rgba(20,20,20,0) 0%, rgba(20,20,20,0.92) 72%, rgba(20,20,20,1) 100%)',
    });

    return (
        <>
            <div
                style={{
                    position: 'relative',
                    minWidth: 0,
                    maxWidth: '100%',
                    maxHeight: isCollapsed ? COLLAPSED_MAX_HEIGHT_PX : undefined,
                    overflowX: isCollapsed ? 'hidden' : 'auto',
                    overflowY: isCollapsed ? 'hidden' : undefined,
                }}
            >
                {children}
                {isCollapsed ? (
                    <div
                            aria-hidden
                            style={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                bottom: 0,
                                height: 40,
                                background: fadeBackground,
                                pointerEvents: 'none',
                            }}
                        />
                ) : null}
            </div>
            {shouldCollapse ? (
                <Button
                    type="link"
                    size="small"
                    icon={expanded ? <UpOutlined /> : <DownOutlined />}
                    onClick={() => setExpanded(prev => !prev)}
                    style={{ padding: '4px 0 0', height: 'auto', fontSize: 'var(--ec-font-sm)' }}
                >
                    {expanded ? gLang('feedback.collapseContent') : gLang('feedback.expandContent')}
                </Button>
            ) : null}
        </>
    );
};

export default CollapsibleFeedbackBody;
