// Utility tools configuration
// Centralized configuration for utility tools used in both UtilityTools page and AdminToolsPanel

import {
    ProfileOutlined,
    KeyOutlined,
    IdcardOutlined,
    LinkOutlined,
    VideoCameraOutlined,
    ExclamationCircleOutlined,
    RobotOutlined,
    MessageOutlined,
    SafetyCertificateOutlined,
    AuditOutlined,
    StarOutlined,
    ThunderboltOutlined,
    FileSearchOutlined,
    UsergroupAddOutlined,
} from '@ant-design/icons';
import { gLang } from '@common/language';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import React from 'react';

export type UtilityToolGroup = 'ticket-player' | 'content-collaboration' | 'system-identity';

export interface UtilityToolConfig {
    key: string;
    group: UtilityToolGroup;
    title: string;
    desc: string;
    route?: string;
    Icon: React.ComponentType<{
        style?: React.CSSProperties;
        'aria-hidden'?: boolean;
    }>;
    permission: string | null; // null means no permission required
    colorLight: string;
    colorDark: string;
}

export const UTILITY_TOOL_GROUP_ORDER: readonly UtilityToolGroup[] = [
    'ticket-player',
    'content-collaboration',
    'system-identity',
];

const getUtilityToolGroupLabel = (group: UtilityToolGroup): string => {
    const labelKeys: Record<UtilityToolGroup, string> = {
        'ticket-player': 'utilityTools.groups.ticketPlayer',
        'content-collaboration': 'utilityTools.groups.contentCollaboration',
        'system-identity': 'utilityTools.groups.systemIdentity',
    };

    return gLang(labelKeys[group]);
};

export function groupUtilityTools<T extends Pick<UtilityToolConfig, 'group'>>(tools: T[]) {
    return UTILITY_TOOL_GROUP_ORDER.map(group => ({
        key: group,
        label: getUtilityToolGroupLabel(group),
        tools: tools.filter(tool => tool.group === group),
    })).filter(group => group.tools.length > 0);
}

/**
 * Get utility tools configuration
 * @returns Array of utility tool configurations
 */
export const getUtilityToolsConfig = (): UtilityToolConfig[] => {
    return [
        // 工单快捷操作 - requires authorize.normal
        {
            key: 'shortcut',
            group: 'ticket-player',
            title: gLang('adminMain.shortcut'),
            desc: gLang('utilityTools.shortcut.desc'),
            route: '/shortcut',
            Icon: ProfileOutlined,
            permission: 'authorize.normal',
            colorLight: '#1890ff',
            colorDark: '#69c0ff',
        },
        // 工单抽卡质检
        {
            key: 'ticket-quality',
            group: 'ticket-player',
            title: gLang('ticketQuality.tabs.draw'),
            desc: gLang('utilityTools.ticketQuality.desc'),
            route: '/ticket-quality',
            Icon: AuditOutlined,
            permission: 'authorize.normal',
            colorLight: '#13c2c2',
            colorDark: '#5cdbd3',
        },
        // 客服评分统计
        {
            key: 'ticket-rating-summary',
            group: 'ticket-player',
            title: gLang('utilityTools.ticketRating.title'),
            desc: gLang('utilityTools.ticketRating.desc'),
            route: '/ticket/ratings',
            Icon: StarOutlined,
            permission: 'authorize.normal',
            colorLight: '#faad14',
            colorDark: '#ffd666',
        },
        // 信誉分管理
        {
            key: 'reputation',
            group: 'ticket-player',
            title: gLang('utilityTools.reputation.title'),
            desc: gLang('utilityTools.reputation.desc'),
            route: '/reputation',
            Icon: SafetyCertificateOutlined,
            permission: 'authorize.normal',
            colorLight: '#52c41a',
            colorDark: '#95de64',
        },
        {
            key: 'replay-shared-query',
            group: 'ticket-player',
            title: gLang('utilityTools.replayAssistant.title'),
            desc: gLang('utilityTools.replayAssistant.desc'),
            route: '/replay-shared-query',
            Icon: FileSearchOutlined,
            permission: 'authorize.normal',
            colorLight: '#1677ff',
            colorDark: '#69b1ff',
        },
        // 公开裁议管理
        {
            key: 'judgement',
            group: 'ticket-player',
            title: gLang('utilityTools.judgement.title'),
            desc: gLang('utilityTools.judgement.desc'),
            route: '/judgement',
            Icon: ThunderboltOutlined,
            permission: 'authorize.normal',
            colorLight: '#f08f5f',
            colorDark: '#faad14',
        },
        // 反馈管理 - no specific permission required
        {
            key: 'feedback-manage',
            group: 'content-collaboration',
            title: gLang('feedback.manageTitle'),
            desc: gLang('utilityTools.feedbackManage.desc'),
            route: '/feedback',
            Icon: MessageOutlined,
            permission: null,
            colorLight: '#1890ff',
            colorDark: '#69c0ff',
        },
        // 媒体管理中心 - requires ticket.media
        {
            key: 'media',
            group: 'content-collaboration',
            title: gLang('adminMain.ticket.media'),
            desc: gLang('utilityTools.media.desc'),
            route: '/media',
            Icon: VideoCameraOutlined,
            permission: 'ticket.media',
            colorLight: '#eb2f96',
            colorDark: '#ff85c0',
        },
        // WIKI绑定管理 - requires ticket.WB
        {
            key: 'wiki-bindings',
            group: 'content-collaboration',
            title: gLang('mediaAdmin.wikiBindings'),
            desc: gLang('utilityTools.wikiBindings.desc'),
            route: '/wiki-bindings',
            Icon: LinkOutlined,
            permission: 'ticket.WB',
            colorLight: '#faad14',
            colorDark: '#ffb74d',
        },
        // 客服昵称设置 - requires authorize.normal
        {
            key: 'staff-alias',
            group: 'system-identity',
            title: gLang('adminMain.tools.staffAlias'),
            desc: gLang('utilityTools.staffAlias.desc'),
            route: '/staff-alias',
            Icon: IdcardOutlined,
            permission: 'authorize.normal',
            colorLight: '#52c41a',
            colorDark: '#7ed321',
        },
        // AI中心 - requires authorize.super
        {
            key: 'ai-center',
            group: 'system-identity',
            title: gLang('adminMain.tools.aiCenter'),
            desc: gLang('utilityTools.aiCenter.desc'),
            route: '/ai-center',
            Icon: RobotOutlined,
            permission: 'authorize.super',
            colorLight: '#13c2c2',
            colorDark: '#36cfc9',
        },
        // 招新系统 - requires recruitment ticket access
        {
            key: 'recruitment-system',
            group: 'system-identity',
            title: gLang('recruitmentSystem.title'),
            desc: gLang('utilityTools.recruitmentSystem.desc'),
            route: '/recruitment',
            Icon: UsergroupAddOutlined,
            permission: 'ticket.AP',
            colorLight: '#1677ff',
            colorDark: '#69b1ff',
        },
        // 高风险操作审批 - no permission required
        {
            key: 'risk-approval',
            group: 'system-identity',
            title: gLang('adminMain.risk.title'),
            desc: gLang('utilityTools.riskApproval.desc'),
            route: '/risk-approval',
            Icon: ExclamationCircleOutlined,
            permission: null,
            colorLight: '#faad14',
            colorDark: '#ffb74d',
        },
        // 查看JWT令牌 - no permission required
        {
            key: 'jwt',
            group: 'system-identity',
            title: gLang('adminMain.jwt.viewToken'),
            desc: gLang('utilityTools.jwt.desc'),
            Icon: KeyOutlined,
            permission: null,
            colorLight: '#722ed1',
            colorDark: '#b37feb',
        },
    ];
};
/**
 * Get color for utility tool with theme support
 */
export const getUtilityToolColor = (
    tool: UtilityToolConfig,
    getThemeColor: (options: any) => string
): string => {
    return getThemeColor({
        light: tool.colorLight,
        dark: tool.colorDark,
        custom: {
            blackOrange: CUSTOM_THEME_PALETTES.blackOrange.accent,
            whiteMinimal: CUSTOM_THEME_PALETTES.whiteMinimal.accent,
        },
    });
};
