import { TicketType } from '@ecuc/shared/types/ticket.types';
import { TemplateClosingType } from './templateClosings';

export type ProcessingConclusion = {
    id: string;
    label: string;
    outcome?: string;
    templatePrefixes: string[];
    closingType: TemplateClosingType;
    nextAction: string;
};

export type ProcessingRoute = {
    id: string;
    title: string;
    ticketTypes: TicketType[];
    templatePrefixes: string[];
    steps: string[];
    conclusions: ProcessingConclusion[];
};

const PUBLIC_DEMO_ROUTE: ProcessingRoute = {
    id: 'public_demo',
    title: '公开演示处理路径',
    ticketTypes: [],
    templatePrefixes: ['DEMO'],
    steps: ['阅读示例内容', '选择演示模板', '预览回复'],
    conclusions: [
        {
            id: 'demo',
            label: '生成演示回复',
            outcome: 'pending',
            templatePrefixes: ['DEMO'],
            closingType: 'normal',
            nextAction: '仅在 mock 环境预览',
        },
    ],
};

export const PROCESSING_ROUTES: ProcessingRoute[] = [PUBLIC_DEMO_ROUTE];

export const getRouteById = (routeId: string): ProcessingRoute =>
    PROCESSING_ROUTES.find(route => route.id === routeId) ?? PUBLIC_DEMO_ROUTE;

export const getRouteForTicketType = (type?: TicketType): ProcessingRoute =>
    PROCESSING_ROUTES.find(route => type && route.ticketTypes.includes(type)) ?? PUBLIC_DEMO_ROUTE;
