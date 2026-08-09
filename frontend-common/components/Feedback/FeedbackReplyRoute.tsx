// 反馈回复路由分发组件
// PC 端：使用 FeedbackReply 组件
// 移动端：使用 FeedbackReplyMobile 组件

import React from 'react';
import useIsPC from '@common/hooks/useIsPC';
import FeedbackReply from './FeedbackReply';
import FeedbackReplyMobile from './FeedbackReplyMobile';
import { Ticket } from '@ecuc/shared/types/ticket.types';

interface FeedbackReplyRouteProps {
    ticket: Ticket;
    onReply: (values: any, parent_detail_id?: number) => void;
    onCancelReply: () => void;
    replyingToDetailId: number | null;
    isFormDisabled: boolean;
    animationDelay: number;
    cardIndex: React.MutableRefObject<number>;
    mainPost: any;
    replies: any[];
    uploadedFiles?: string[];
    setUploadedFiles?: (files: string[]) => void;
    isUploading?: boolean;
    setIsUploading?: (uploading: boolean) => void;
    placeholder?: string;
    submitLabel?: string;
    composerExtra?: React.ReactNode;
    validateBeforeSubmit?: (values: any, parent_detail_id?: number) => boolean;
    detailsRequired?: boolean;
    hideAttachments?: boolean;
    hideDetails?: boolean;
    /** fixed：悬浮底栏；inline：文档流内嵌 */
    composerLayout?: 'fixed' | 'inline';
    /** 外层卡片已展示回复对象时，隐藏表单顶部的重复提示 */
    hideReplyTargetLabel?: boolean;
}

const FeedbackReplyRoute: React.FC<FeedbackReplyRouteProps> = ({
    ticket,
    onReply,
    onCancelReply,
    replyingToDetailId,
    isFormDisabled,
    animationDelay,
    cardIndex,
    mainPost,
    replies,
    placeholder,
    submitLabel,
    composerExtra,
    validateBeforeSubmit,
    detailsRequired,
    hideAttachments,
    hideDetails,
    composerLayout = 'fixed',
    hideReplyTargetLabel,
}) => {
    const isPC = useIsPC();

    // 内嵌模式统一走 PC 回复框，避免移动端 fixed 底栏遮挡内容
    if (composerLayout === 'inline') {
        return (
            <FeedbackReply
                ticket={ticket}
                onReply={onReply}
                onCancelReply={onCancelReply}
                replyingToDetailId={replyingToDetailId}
                isFormDisabled={isFormDisabled}
                animationDelay={animationDelay}
                cardIndex={cardIndex}
                mainPost={mainPost}
                replies={replies}
                placeholder={placeholder}
                submitLabel={submitLabel}
                composerExtra={composerExtra}
                validateBeforeSubmit={validateBeforeSubmit}
                detailsRequired={detailsRequired}
                hideAttachments={hideAttachments}
                hideDetails={hideDetails}
                composerLayout="inline"
                hideReplyTargetLabel={hideReplyTargetLabel}
            />
        );
    }

    // 如果是在移动端，都使用简化的回复框
    if (!isPC) {
        return (
            <FeedbackReplyMobile
                ticket={ticket}
                onReply={onReply}
                onCancelReply={onCancelReply}
                replyingToDetailId={replyingToDetailId}
                isFormDisabled={isFormDisabled}
                animationDelay={animationDelay}
                cardIndex={cardIndex}
                mainPost={mainPost}
                replies={replies}
                placeholder={placeholder}
                submitLabel={submitLabel}
                composerExtra={composerExtra}
                validateBeforeSubmit={validateBeforeSubmit}
                detailsRequired={detailsRequired}
                hideAttachments={hideAttachments}
                hideDetails={hideDetails}
            />
        );
    }

    // PC 端使用标准回复框
    return (
        <FeedbackReply
            ticket={ticket}
            onReply={onReply}
            onCancelReply={onCancelReply}
            replyingToDetailId={replyingToDetailId}
            isFormDisabled={isFormDisabled}
            animationDelay={animationDelay}
            cardIndex={cardIndex}
            mainPost={mainPost}
            replies={replies}
            placeholder={placeholder}
            submitLabel={submitLabel}
            composerExtra={composerExtra}
            validateBeforeSubmit={validateBeforeSubmit}
            detailsRequired={detailsRequired}
            hideAttachments={hideAttachments}
            hideDetails={hideDetails}
            composerLayout={composerLayout}
            hideReplyTargetLabel={hideReplyTargetLabel}
        />
    );
};

export default FeedbackReplyRoute;
