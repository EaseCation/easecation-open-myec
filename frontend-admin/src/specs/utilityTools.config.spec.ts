import { describe, expect, it, jest } from '@jest/globals';
import {
    getUtilityToolsConfig,
    groupUtilityTools,
    UTILITY_TOOL_GROUP_ORDER,
} from '../pages/admin/config/utilityTools.config';

jest.mock('@ant-design/icons', () => ({
    ProfileOutlined: () => null,
    KeyOutlined: () => null,
    IdcardOutlined: () => null,
    LinkOutlined: () => null,
    VideoCameraOutlined: () => null,
    ExclamationCircleOutlined: () => null,
    RobotOutlined: () => null,
    MessageOutlined: () => null,
    SafetyCertificateOutlined: () => null,
    AuditOutlined: () => null,
    StarOutlined: () => null,
    ThunderboltOutlined: () => null,
    FileSearchOutlined: () => null,
    UsergroupAddOutlined: () => null,
}));

describe('utility tool grouping', () => {
    it('shows the recruitment system only to recruitment ticket staff', () => {
        const recruitmentTool = getUtilityToolsConfig().find(
            tool => tool.key === 'recruitment-system'
        );

        expect(recruitmentTool).toMatchObject({
            group: 'system-identity',
            route: '/recruitment',
            permission: 'ticket.AP',
        });
    });

    it('keeps every configured tool in the shared group and item order', () => {
        const tools = getUtilityToolsConfig();
        const groups = groupUtilityTools(tools);

        expect(groups.map(group => group.key)).toEqual(UTILITY_TOOL_GROUP_ORDER);
        expect(groups.flatMap(group => group.tools.map(tool => tool.key))).toEqual(
            tools.map(tool => tool.key)
        );
        expect(new Set(groups.flatMap(group => group.tools.map(tool => tool.key))).size).toBe(
            tools.length
        );
    });

    it('omits groups with no visible tools without changing remaining order', () => {
        const groups = groupUtilityTools([
            { key: 'feedback', group: 'content-collaboration' as const },
            { key: 'jwt', group: 'system-identity' as const },
        ]);

        expect(groups.map(group => group.key)).toEqual([
            'content-collaboration',
            'system-identity',
        ]);
    });
});
