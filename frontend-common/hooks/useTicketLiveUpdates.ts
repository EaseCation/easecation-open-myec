import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { fetchData } from '@common/axiosConfig';
import {
    Ticket,
    TicketLiveUpdatesDto,
    TicketStatus,
} from '@ecuc/shared/types/ticket.types';

/** 终态工单不再轮询 */
export const TICKET_LIVE_UPDATE_TERMINAL_STATUSES: readonly TicketStatus[] = [
    TicketStatus.Accept,
    TicketStatus.Reject,
    TicketStatus.AutoAccept,
    TicketStatus.AutoReject,
    TicketStatus.UserCancel,
];

const DEFAULT_INTERVAL_MS = 4000;
/** 略长于 emphasis 入场，避免动画被提前清掉 */
const FRESH_ANIMATION_MS = 900;

type LiveUpdatesResponse = TicketLiveUpdatesDto & {
    EPF_code?: number;
};

type TicketDetailResponse = Ticket & {
    EPF_code?: number;
};

export const getTicketDetailsCursor = (ticket?: Ticket | null): number => {
    const ids = ticket?.details?.map(detail => Number(detail.id) || 0) ?? [];
    return ids.length > 0 ? Math.max(...ids) : 0;
};

const toDetailId = (value: unknown): number => Number(value) || 0;

/**
 * 将增量同步结果合并进现有工单，返回追加的明细 id。
 */
export const mergeTicketLiveUpdates = (
    ticket: Ticket,
    updates: TicketLiveUpdatesDto
): { ticket: Ticket; appendedIds: number[] } => {
    const existingIds = new Set((ticket.details ?? []).map(detail => toDetailId(detail.id)));
    const appended = (updates.details ?? []).filter(
        detail => !existingIds.has(toDetailId(detail.id))
    );
    return {
        ticket: {
            ...ticket,
            status: updates.status,
            complete_time: updates.complete_time ?? ticket.complete_time,
            details: [...(ticket.details ?? []), ...appended],
        },
        appendedIds: appended.map(detail => toDetailId(detail.id)),
    };
};

/**
 * 用全量详情做本地 diff：已有接口即可工作，不依赖尚未上线的增量 API。
 */
export const diffTicketDetails = (
    previous: Ticket,
    next: Ticket
): { ticket: Ticket; appendedIds: number[] } => {
    const existingIds = new Set((previous.details ?? []).map(detail => toDetailId(detail.id)));
    const appendedIds = (next.details ?? [])
        .map(detail => toDetailId(detail.id))
        .filter(id => id > 0 && !existingIds.has(id));
    return { ticket: next, appendedIds };
};

type UseTicketLiveUpdatesOptions = {
    /** 轮询间隔，默认 4s */
    intervalMs?: number;
    /** 是否启用，默认 true */
    enabled?: boolean;
};

const isSuccessfulEpf = (payload: { EPF_code?: number } | null | undefined): boolean =>
    !payload?.EPF_code || payload.EPF_code === 200;

/**
 * 用户端工单详情：后台轮询最新消息，像聊天一样追加，不触发整页 Spin。
 * 优先走增量接口；若环境尚未部署该接口，则回退到静默全量详情 + 本地 diff。
 */
export function useTicketLiveUpdates(
    tid: string | undefined,
    ticket: Ticket | undefined,
    setTicket: Dispatch<SetStateAction<Ticket | undefined>>,
    options: UseTicketLiveUpdatesOptions = {}
): { freshDetailIds: ReadonlySet<number> } {
    const { intervalMs = DEFAULT_INTERVAL_MS, enabled = true } = options;
    const afterIdRef = useRef(0);
    const statusRef = useRef<TicketStatus | undefined>(undefined);
    const ticketRef = useRef<Ticket | undefined>(ticket);
    const pollingRef = useRef(false);
    /** 增量接口不可用时，后续轮询直接走全量，避免反复打 404 */
    const preferFullDetailRef = useRef(false);
    const [freshDetailIds, setFreshDetailIds] = useState<ReadonlySet<number>>(() => new Set());

    ticketRef.current = ticket;

    useEffect(() => {
        afterIdRef.current = 0;
        statusRef.current = undefined;
        preferFullDetailRef.current = false;
        setFreshDetailIds(new Set());
    }, [tid]);

    useEffect(() => {
        afterIdRef.current = Math.max(afterIdRef.current, getTicketDetailsCursor(ticket));
        statusRef.current = ticket?.status;
    }, [ticket]);

    useEffect(() => {
        if (freshDetailIds.size === 0) return;

        const ids = [...freshDetailIds];
        const lastId = ids[ids.length - 1];
        let cancelled = false;

        const scrollToFresh = () => {
            if (cancelled) return;
            const el = document.getElementById(`feedback-detail-${lastId}`);
            if (!el) return;
            el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        };

        const raf1 = window.requestAnimationFrame(() => {
            window.requestAnimationFrame(scrollToFresh);
        });
        const fallbackTimer = window.setTimeout(scrollToFresh, 80);
        const clearTimer = window.setTimeout(() => {
            setFreshDetailIds(new Set());
        }, FRESH_ANIMATION_MS);

        return () => {
            cancelled = true;
            window.cancelAnimationFrame(raf1);
            window.clearTimeout(fallbackTimer);
            window.clearTimeout(clearTimer);
        };
    }, [freshDetailIds]);

    useEffect(() => {
        if (!enabled || !tid || !ticket) return;
        if (TICKET_LIVE_UPDATE_TERMINAL_STATUSES.includes(ticket.status)) return;

        let cancelled = false;

        const markFresh = (ids: number[]) => {
            if (ids.length === 0) return;
            setFreshDetailIds(prev => {
                const next = new Set(prev);
                ids.forEach(id => next.add(id));
                return next;
            });
        };

        const applyTicketUpdate = (nextTicket: Ticket, appendedIds: number[]) => {
            ticketRef.current = nextTicket;
            statusRef.current = nextTicket.status;
            afterIdRef.current = Math.max(
                afterIdRef.current,
                getTicketDetailsCursor(nextTicket),
                ...appendedIds
            );
            setTicket(nextTicket);
            markFresh(appendedIds);
        };

        const pollFullDetail = async (): Promise<boolean> => {
            const prevTicket = ticketRef.current;
            if (!prevTicket) return false;

            const full = await fetchData<TicketDetailResponse>({
                url: '/ticket/detail',
                method: 'GET',
                data: { tid },
                silentError: true,
            });
            if (cancelled || !full || !isSuccessfulEpf(full) || typeof full.tid !== 'number') {
                return false;
            }

            const { ticket: nextTicket, appendedIds } = diffTicketDetails(prevTicket, full);
            const statusChanged = nextTicket.status !== prevTicket.status;
            if (appendedIds.length === 0 && !statusChanged) {
                afterIdRef.current = Math.max(
                    afterIdRef.current,
                    getTicketDetailsCursor(nextTicket)
                );
                return true;
            }

            applyTicketUpdate(nextTicket, appendedIds);
            return true;
        };

        const pollIncremental = async (): Promise<boolean> => {
            const prevTicket = ticketRef.current;
            if (!prevTicket) return false;

            const updates = await fetchData<LiveUpdatesResponse>({
                url: '/ticket/detail/updates',
                method: 'GET',
                data: { tid, afterId: afterIdRef.current },
                silentError: true,
            });
            if (cancelled || !updates || !isSuccessfulEpf(updates)) {
                return false;
            }
            // 旧环境没有该路由时，可能返回 HTML/非结构化 JSON
            if (typeof updates.latestDetailId !== 'number' || !updates.status) {
                return false;
            }

            const statusChanged =
                statusRef.current !== undefined && updates.status !== statusRef.current;
            const merged = mergeTicketLiveUpdates(prevTicket, updates);
            const hasAppended = merged.appendedIds.length > 0;
            const cursorAdvanced = updates.latestDetailId > afterIdRef.current;

            if (!hasAppended && !statusChanged && !cursorAdvanced) {
                return true;
            }

            afterIdRef.current = Math.max(afterIdRef.current, updates.latestDetailId);
            if (hasAppended || statusChanged) {
                applyTicketUpdate(merged.ticket, merged.appendedIds);
            }

            // 状态变化时再静默全量一次，补齐认错/裁议等侧栏字段
            if (statusChanged) {
                await pollFullDetail();
            }
            return true;
        };

        const poll = async () => {
            if (cancelled || pollingRef.current) return;
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

            pollingRef.current = true;
            try {
                if (!preferFullDetailRef.current) {
                    try {
                        const ok = await pollIncremental();
                        if (ok) return;
                        preferFullDetailRef.current = true;
                    } catch {
                        preferFullDetailRef.current = true;
                    }
                }
                await pollFullDetail();
            } catch {
                // 静默失败，下一轮继续
            } finally {
                pollingRef.current = false;
            }
        };

        void poll();
        const timer = window.setInterval(() => {
            void poll();
        }, intervalMs);

        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                void poll();
            }
        };
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            cancelled = true;
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [enabled, intervalMs, setTicket, tid, ticket?.status, ticket?.tid]);

    return { freshDetailIds };
}
