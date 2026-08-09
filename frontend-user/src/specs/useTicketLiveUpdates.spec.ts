/**
 * useTicketLiveUpdates: merge / diff helpers for live ticket messages.
 */
import { describe, expect, it } from '@jest/globals';
import {
    diffTicketDetails,
    getTicketDetailsCursor,
    mergeTicketLiveUpdates,
} from '@common/hooks/useTicketLiveUpdates';
import {
    Ticket,
    TicketAction,
    TicketPriority,
    TicketStatus,
    TicketType,
} from '@ecuc/shared/types/ticket.types';

const baseTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
    tid: 1001,
    priority: TicketPriority.Normal,
    type: TicketType.Consultation,
    title: 'Test ticket',
    creator_openid: 'NexaId_user',
    initiator: 'EC-1',
    target: '',
    ip: '',
    status: TicketStatus.WaitingStaffReply,
    create_time: '2026-01-01 00:00:00',
    details: [
        {
            id: 10,
            tid: 1001,
            displayTitle: 'Player',
            action: TicketAction.Reply,
            operator: '',
            content: 'Hello',
            attachments: [],
            ip: '',
            create_time: '2026-01-01 00:00:00',
        },
    ],
    ...overrides,
});

describe('mergeTicketLiveUpdates', () => {
    it('appends new messages and updates status', () => {
        const ticket = baseTicket();
        const merged = mergeTicketLiveUpdates(ticket, {
            status: TicketStatus.WaitingReply,
            complete_time: undefined,
            latestDetailId: 12,
            details: [
                {
                    id: 11,
                    tid: 1001,
                    displayTitle: 'Staff',
                    action: TicketAction.Reply,
                    operator: '',
                    content: 'New reply',
                    attachments: [],
                    ip: '',
                    create_time: '2026-01-01 01:00:00',
                },
            ],
        });

        expect(merged.appendedIds).toEqual([11]);
        expect(merged.ticket.status).toBe(TicketStatus.WaitingReply);
        expect(merged.ticket.details?.map(d => d.id)).toEqual([10, 11]);
    });

    it('does not append duplicate detail ids', () => {
        const ticket = baseTicket();
        const merged = mergeTicketLiveUpdates(ticket, {
            status: TicketStatus.WaitingStaffReply,
            latestDetailId: 10,
            details: ticket.details!,
        });

        expect(merged.appendedIds).toEqual([]);
        expect(merged.ticket.details).toHaveLength(1);
    });
});

describe('diffTicketDetails', () => {
    it('detects newly added messages from a full detail payload', () => {
        const previous = baseTicket();
        const next = baseTicket({
            status: TicketStatus.WaitingReply,
            details: [
                ...(previous.details ?? []),
                {
                    id: 11,
                    tid: 1001,
                    displayTitle: 'Staff',
                    action: TicketAction.Reply,
                    operator: '',
                    content: 'New reply',
                    attachments: [],
                    ip: '',
                    create_time: '2026-01-01 01:00:00',
                },
            ],
        });

        const diffed = diffTicketDetails(previous, next);
        expect(diffed.appendedIds).toEqual([11]);
        expect(diffed.ticket.status).toBe(TicketStatus.WaitingReply);
    });
});

describe('getTicketDetailsCursor', () => {
    it('returns 0 when there are no details', () => {
        expect(getTicketDetailsCursor(baseTicket({ details: [] }))).toBe(0);
        expect(getTicketDetailsCursor(undefined)).toBe(0);
    });

    it('returns the max detail id', () => {
        expect(
            getTicketDetailsCursor(
                baseTicket({
                    details: [
                        { ...(baseTicket().details![0]), id: 3 },
                        { ...(baseTicket().details![0]), id: 9 },
                        { ...(baseTicket().details![0]), id: 5 },
                    ],
                })
            )
        ).toBe(9);
    });
});
