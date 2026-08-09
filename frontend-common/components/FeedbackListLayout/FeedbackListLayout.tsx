// 反馈列表布局组件 - 统一的列表展示样式

import React from 'react';
import { FeedbackListItemDto } from '@ecuc/shared/types/ticket.types';
import { buildEnterMotionStyle } from '@common/utils/motion';

export interface FeedbackListLayoutProps<T extends FeedbackListItemDto> {
    /** 列表数据 */
    items: T[];
    /** 渲染单个列表项 */
    renderItem: (item: T, index: number) => React.ReactNode;
    /** 间距大小 (px) */
    gap?: number;
    /** 动画延迟基数 */
    animationDelay?: number;
    /** 是否启用动画 */
    enableAnimation?: boolean;
}

/**
 * 反馈列表布局组件
 *
 * 提供统一的列表布局样式和动画效果
 *
 * @example
 * ```tsx
 * <FeedbackListLayout
 *   items={filteredList}
 *   renderItem={(ticket) => (
 *     <FeedbackListItem ticket={ticket} to={`/feedback/${ticket.tid}`} />
 *   )}
 * />
 * ```
 */
export const FeedbackListLayout = <T extends FeedbackListItemDto>({
    items,
    renderItem,
    gap = 12,
    animationDelay = 0.015,
    enableAnimation = true,
}: FeedbackListLayoutProps<T>) => {
    // 动画样式生成函数
    const getAnimationStyle = (index: number): React.CSSProperties => {
        if (!enableAnimation) return {};

        return buildEnterMotionStyle(index, {
            staggerVar: `${Math.round(animationDelay * 1000)}ms`,
        });
    };

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap,
            }}
        >
            {items.map((item, index) => (
                <div key={item.tid} style={getAnimationStyle(index)}>
                    {renderItem(item, index)}
                </div>
            ))}
        </div>
    );
};
