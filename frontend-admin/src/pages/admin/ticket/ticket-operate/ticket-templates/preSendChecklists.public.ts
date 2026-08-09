import { TicketType } from '@ecuc/shared/types/ticket.types';

export type ChecklistItem = {
    id: string;
    label: string;
    required?: boolean;
};

export const PRE_SEND_CHECKLISTS: Partial<Record<TicketType, ChecklistItem[]>> = {};

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
    { id: 'demo-content', label: '确认已阅读示例工单内容', required: true },
    { id: 'demo-audience', label: '确认回复中不包含敏感信息', required: true },
];

export const getPreSendChecklist = (type?: TicketType): ChecklistItem[] =>
    (type && PRE_SEND_CHECKLISTS[type]) || DEFAULT_CHECKLIST;
