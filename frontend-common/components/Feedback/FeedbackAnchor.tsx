// PC端反馈页面的锚点目录组件

import React from 'react';
import Card from 'antd/es/card';
import Anchor from 'antd/es/anchor';
import Affix from 'antd/es/affix';
import { gLang } from '@common/language';
import { buildEnterMotionStyle } from '@common/utils/motion';

const { Link: AnchorLink } = Anchor;

interface FeedbackAnchorProps {
    officialReplies: Array<{
        id: number;
        floor: number;
        title: string;
    }>;
    cardIndex: React.MutableRefObject<number>;
    animationDelay: number;
}

const FeedbackAnchor: React.FC<FeedbackAnchorProps> = ({
    officialReplies,
    cardIndex,
    animationDelay,
}) => {
    if (officialReplies.length === 0) {
        return null;
    }

    return (
        <div style={{ alignSelf: 'flex-start', flexShrink: 0, width: 220 }}>
            <Affix offsetTop={20}>
                <div
                    style={buildEnterMotionStyle(cardIndex.current++, {
                        staggerVar: `${Math.round(animationDelay * 1000)}ms`,
                    })}
                >
                    <Card
                        title={gLang('feedback.officialReplyIndex')}
                        style={{ width: 220, borderRadius: 8 }}
                        size="small"
                    >
                        {/* 外层已用 Affix 固定目录，关闭 Anchor 内置 Affix 避免双重定位 */}
                        <Anchor affix={false} targetOffset={16}>
                            {officialReplies.map(reply => (
                                <AnchorLink
                                    key={reply.id}
                                    href={`#feedback-floor-${reply.id}`}
                                    title={`#${reply.floor} ${reply.title}`}
                                />
                            ))}
                        </Anchor>
                    </Card>
                </div>
            </Affix>
        </div>
    );
};

export default FeedbackAnchor;
