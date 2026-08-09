import { TicketType } from '@ecuc/shared/types/ticket.types';

export const CHANNEL_TRAINING_GUIDE: Partial<Record<TicketType, string>> = {};

const PUBLIC_DEMO_GUIDE =
    '公开演示版仅展示模板工作流，不包含 EaseCation 的内部核查标准、培训材料或升级规则。';

export const getChannelTrainingGuide = (type?: TicketType): string =>
    (type && CHANNEL_TRAINING_GUIDE[type]) || PUBLIC_DEMO_GUIDE;
