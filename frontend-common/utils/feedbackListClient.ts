// 反馈列表客户端筛选与排序（用于全量拉取后的本地过滤，如订阅列表）

import { FeedbackListItemDto, TicketStatus } from '@ecuc/shared/types/ticket.types';
import type { FeedbackOrder, FeedbackSortBy } from '@common/hooks/useFeedbackFilters';

export type FeedbackStatusFilter = 'open' | 'closed' | 'ended';

/** 工单状态映射为反馈中心筛选状态 */
export const ticketStatusToFeedbackStatusFilter = (
    status: TicketStatus
): FeedbackStatusFilter => {
    if (
        status === TicketStatus.WaitingAssign ||
        status === TicketStatus.WaitingReply ||
        status === TicketStatus.WaitingStaffReply ||
        status === TicketStatus.Entrust
    ) {
        return 'open';
    }

    if (
        status === TicketStatus.AutoReject ||
        status === TicketStatus.Reject ||
        status === TicketStatus.UserCancel
    ) {
        return 'closed';
    }

    if (status === TicketStatus.AutoAccept || status === TicketStatus.Accept) {
        return 'ended';
    }

    return 'open';
};

const matchesFeedbackStatusFilter = (
    ticket: FeedbackListItemDto,
    filterStatus?: string | string[]
): boolean => {
    if (filterStatus == null) return true;
    const statuses = Array.isArray(filterStatus) ? filterStatus : [filterStatus];
    if (statuses.length === 0) return true;
    const ticketStatus = ticketStatusToFeedbackStatusFilter(ticket.status);
    return statuses.some(s => s === ticketStatus);
};

const matchesFeedbackTypeFilter = (
    ticket: FeedbackListItemDto,
    filterType?: string
): boolean => {
    if (filterType == null || filterType === '') return true;
    return ticket.feedbackType === filterType;
};

/** 公开标签：选中任一则匹配（与 /feedback/list 一致） */
const matchesPublicTagFilter = (
    ticket: FeedbackListItemDto,
    publicTagIds?: number[]
): boolean => {
    if (publicTagIds == null || publicTagIds.length === 0) return true;
    const ticketTagIds = ticket.publicTags.map(t => t.id);
    return publicTagIds.some(id => ticketTagIds.includes(id));
};

/**
 * 综合热度算法（heatDecay）
 *
 * 公式：score = reply_count / (hours_since_last_activity + 2) ^ 1.5
 *
 * 参数：
 *   - gravity = 1.5  衰减指数，24h 无活动约衰减 65%
 *   - offset  = 2    小时偏移，防除零 + 给新帖冷启动机会
 *
 * last_activity = lastReplyTime ?? createTime（最后回复时间，无回复则用创建时间）
 *
 * 后端 SQL 版本见 feedback.repository.ts queryFeedbackList() 的 heatDecay 排序分支。
 */
const heatDecayScore = (item: FeedbackListItemDto, nowMs: number): number => {
    const lastActivity = item.lastReplyTime ?? item.create_time;
    const hoursSince = Math.max(0, (nowMs - new Date(lastActivity).getTime()) / 3_600_000);
    return (item.replyCount ?? 0) / Math.pow(hoursSince + 2, 1.5);
};

/** 对反馈列表项排序 */
export const sortFeedbackListItems = (
    items: FeedbackListItemDto[],
    sortBy: FeedbackSortBy,
    order: FeedbackOrder
): FeedbackListItemDto[] => {
    const sorted = [...items];
    const dir = order === 'asc' ? 1 : -1;
    sorted.sort((a, b) => {
        let cmp = 0;
        switch (sortBy) {
            case 'createTime':
                cmp = new Date(a.create_time).getTime() - new Date(b.create_time).getTime();
                break;
            case 'lastReplyTime':
                cmp =
                    new Date(a.lastReplyTime ?? a.create_time).getTime() -
                    new Date(b.lastReplyTime ?? b.create_time).getTime();
                break;
            case 'completeTime':
                cmp =
                    new Date(a.complete_time ?? 0).getTime() -
                    new Date(b.complete_time ?? 0).getTime();
                break;
            case 'heat':
                cmp = (a.replyCount ?? 0) - (b.replyCount ?? 0);
                break;
            case 'heatDecay': {
                // 综合热度：回复数 + 时间衰减（24h 无活动约衰减 65%）
                const now = Date.now();
                const scoreA = heatDecayScore(a, now);
                const scoreB = heatDecayScore(b, now);
                cmp = scoreA - scoreB;
                break;
            }
            default:
                cmp = 0;
        }
        return cmp * dir;
    });
    return sorted;
};

/** 筛选并排序反馈列表项 */
export const filterAndSortFeedbackListItems = (
    items: FeedbackListItemDto[],
    options: {
        keyword?: string;
        filterType?: string;
        filterStatus?: string | string[];
        publicTagIds?: number[];
        sortBy: FeedbackSortBy;
        order: FeedbackOrder;
    }
): FeedbackListItemDto[] => {
    const keyword = options.keyword?.trim().toLowerCase();
    const filtered = items.filter(item => {
        if (keyword && !item.title.toLowerCase().includes(keyword)) return false;
        if (!matchesFeedbackTypeFilter(item, options.filterType)) return false;
        if (!matchesFeedbackStatusFilter(item, options.filterStatus)) return false;
        if (!matchesPublicTagFilter(item, options.publicTagIds)) return false;
        return true;
    });
    return sortFeedbackListItems(filtered, options.sortBy, options.order);
};

/** 是否存在非默认筛选条件（用于空状态文案） */
export const hasFeedbackListActiveFilters = (options: {
    keyword?: string;
    filterType?: string;
    filterStatus?: string | string[];
    publicTagIds?: number[];
}): boolean => {
    if (options.keyword?.trim()) return true;
    if (options.filterType) return true;
    if (options.publicTagIds != null && options.publicTagIds.length > 0) return true;
    if (options.filterStatus == null) return false;
    if (Array.isArray(options.filterStatus)) return options.filterStatus.length > 0;
    return options.filterStatus !== '';
};
