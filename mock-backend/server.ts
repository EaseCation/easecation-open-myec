import path from 'path';
import { mkdir, writeFile } from 'fs/promises';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { isAdminRecruitmentAgeEligible } from '../shared/utils/admin-recruitment';
import {
    createPublicTicketTemplates,
    formatMockStaffDisplayName,
    formatMockStaffNickname,
    isMockAdminRequest,
    toMockPlayerTicketListItem,
    toMockTicketForAdmin,
    toMockTicketForPlayer,
} from './public-contract';

dotenv.config({ path: path.join(__dirname, '.env') });

const PORT = Number(process.env.MOCK_BACKEND_PORT || process.env.PORT || 9000);
const HOST = process.env.MOCK_BACKEND_HOST || '127.0.0.1';
const FRONTEND_USER_URL = process.env.MOCK_FRONTEND_USER_URL || 'http://localhost:9101';
const FRONTEND_ADMIN_URL = process.env.MOCK_FRONTEND_ADMIN_URL || 'http://localhost:9102';
const MOCK_WECHAT_QR_TTL_MS = 3 * 60 * 1000;

type MockWeChatQrSession = {
    state: string;
    returnTo: string;
    expiresAt: number;
    readyAt: number;
    completed: boolean;
};

const mockWeChatQrSessions = new Map<string, MockWeChatQrSession>();

// 工具函数
const nowIso = () => new Date().toISOString();
const nowText = () => nowIso().slice(0, 19).replace('T', ' ');
const clone = value => JSON.parse(JSON.stringify(value));
const toInt = (value, fallback = 0) => {
    const parsed = Number.parseInt(String(value), 10);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const UTC_PLUS_8_OFFSET_MS = 8 * 60 * 60 * 1000;
const parseUtcPlus8DateTime = value => {
    if (typeof value !== 'string') return null;
    const text = value.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text);
    if (!match) return null;

    const [, yearText, monthText, dayText, hourText, minuteText, secondText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const hour = Number(hourText);
    const minute = Number(minuteText);
    const second = Number(secondText);
    const utcMs = Date.UTC(year, month - 1, day, hour, minute, second) - UTC_PLUS_8_OFFSET_MS;
    const utcPlus8 = new Date(utcMs + UTC_PLUS_8_OFFSET_MS);

    if (
        utcPlus8.getUTCFullYear() !== year ||
        utcPlus8.getUTCMonth() + 1 !== month ||
        utcPlus8.getUTCDate() !== day ||
        utcPlus8.getUTCHours() !== hour ||
        utcPlus8.getUTCMinutes() !== minute ||
        utcPlus8.getUTCSeconds() !== second
    ) {
        return null;
    }

    return { value: text, utcMs };
};
const parseUtcPlus8TimeRange = source => {
    const startTime = parseUtcPlus8DateTime(source?.startTime);
    const endTime = parseUtcPlus8DateTime(source?.endTime);
    if (!startTime || !endTime || startTime.utcMs > endTime.utcMs) return null;
    return { startTime, endTime };
};
const respondInvalidUtcPlus8TimeRange = res => {
    res.status(400).json({
        EPF_code: 4007,
        EPF_description:
            'startTime 和 endTime 必须为 UTC+8 YYYY-MM-DD HH:mm:ss，且开始时间不得晚于结束时间',
    });
};
const parseIntArray = value => {
    const values = Array.isArray(value) ? value : value == null ? [] : [value];
    return Array.from(
        new Set(
            values
                .map(item => Number.parseInt(String(item), 10))
                .filter(item => Number.isFinite(item) && item > 0)
        )
    );
};

const ok = (extra = {}) => ({
    EPF_code: 200,
    EPF_description: '成功',
    ...extra,
});

const permissionDenied = message => ({
    EPF_code: 403,
    EPF_description: message || '无权限访问',
    message: message || '无权限访问',
});

const base64UrlEncode = text =>
    Buffer.from(text, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');

const parseJsonSafely = (text, fallback = null) => {
    try {
        return JSON.parse(text);
    } catch {
        return fallback;
    }
};

const normalizeMockTagName = value => String(value || '').trim();
const normalizeMockTagKey = value => normalizeMockTagName(value).toLowerCase();

const app = express();
const mockOssRoot = path.join(__dirname, '.tmp', 'mock-oss');

const getMockOssPath = (key: string): string => {
    const normalized = String(key || '').replace(/^\/+/, '');
    if (!normalized || normalized.includes('\0') || normalized.split('/').includes('..')) {
        throw new Error('Invalid mock OSS key');
    }
    const filePath = path.resolve(mockOssRoot, normalized);
    if (!filePath.startsWith(mockOssRoot + path.sep)) {
        throw new Error('Invalid mock OSS key');
    }
    return filePath;
};

const allowedOrigins = new Set([FRONTEND_USER_URL, FRONTEND_ADMIN_URL]);
app.use(
    cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.has(origin)) {
                callback(null, true);
                return;
            }
            callback(new Error('Origin is not allowed by the mock backend'));
        },
    })
);
app.use((error, _req, res, next) => {
    if (error instanceof Error && error.message === 'Origin is not allowed by the mock backend') {
        res.status(403).json(permissionDenied(error.message));
        return;
    }
    next(error);
});

app.put('/mock-oss/upload', express.raw({ type: () => true, limit: '10mb' }), async (req, res) => {
    try {
        const key = String(req.query.key || '');
        const filePath = getMockOssPath(key);
        await mkdir(path.dirname(filePath), { recursive: true });
        await writeFile(filePath, req.body as Buffer);
        res.json(ok({ key }));
    } catch (error: any) {
        res.status(400).json(permissionDenied(error.message || 'Mock upload failed'));
    }
});

app.get('/mock-oss/object', (req, res) => {
    try {
        res.sendFile(getMockOssPath(String(req.query.key || '')));
    } catch (error: any) {
        res.status(400).json(permissionDenied(error.message || 'Mock object failed'));
    }
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, _res, next) => {
    // 简单请求日志，方便定位前端请求情况
    console.log(`[mock-backend] ${req.method} ${req.path}`);
    next();
});

// 基础数据定义
const MOCK_USER = {
    openid: 'easecation_mock_2015',
    userid: 2015,
    nickname: 'Mock客服',
    permission: [
        'authorize.super',
        'authorize.normal',
        'sen.admin',
        'ticket.media',
        'ticket.WB',
        'shop',
    ],
};

// 与真实 /ec/detail 一致的完整结构，供 /ec/detail 及 list/basic 等复用
const MOCK_PLAYER = {
    ecid: 'MockPlayerOne',
    name: 'MockPlayerOne',
    level: 99,
    credits: 9527,
    diamonds: 1145,
    coin: 64000,
    vip: { level: 4, expiry: '长期' },
    media: { level: 2, expiry: '2099-12-31 23:59:59' },
    admin: { level: 0, expiry: '长期' },
    ban_data: null,
    is_frozen: false,
    open_id: MOCK_USER.openid,
    email: 'mock-user@example.com',
    bind_time: '2025-01-01 08:00:00',
    last_login: '2026-02-14T07:07:37.000Z',
    next_level: { need: 1000, current: 430, percentage: 43 },
};

const MOCK_PLAYER2 = {
    ecid: 'MockPlayerTwo',
    name: 'MockPlayerTwo',
    level: 10,
    credits: 1200,
    diamonds: 88,
    coin: 50000,
    vip: { level: 2, expiry: '2026-06-30 23:59:59' },
    media: { level: 0, expiry: '长期' },
    admin: { level: 4, expiry: '长期' },
    ban_data: null,
    is_frozen: false,
    open_id: MOCK_USER.openid,
    email: 'mock-player-two@example.com',
    bind_time: '2024-06-15 10:30:00',
    last_login: '2026-03-01T12:00:00.000Z',
    next_level: { need: 500, current: 120, percentage: 24 },
};

const MOCK_MEDIA_USER = {
    id: 1,
    openID: MOCK_USER.openid,
    status: '3',
    mpa: 'B-EaseCation',
    EBalance: 888,
    QQNumber: '123456789',
    link: 'https://space.bilibili.com/10086',
    ECID: MOCK_PLAYER.ecid,
    expireDate: '2099-12-31 23:59:59',
    lastReviewed: nowText(),
    createTime: '2025-01-01 00:00:00',
};

const MOCK_WORKLOAD_ITEMS = [
    ['standard_process', '按流程模板规范处理工单', 'base', '基础处理'],
    ['effective_reply_15', '有效回复超过 15 字', 'base', '基础处理'],
    ['resolved_or_rejected', '标记已解决或驳回', 'base', '基础处理'],
    [
        'multi_reply_or_long_text',
        '不连续人工回复超过 5 条，或人工回复总字数超过 200 字',
        'base',
        '基础处理',
    ],
    ['review_replay', '查看回放', 'investigation', '调查与操作'],
    ['operate_player', '操作玩家（处罚、解封、模式更改或状态恢复）', 'investigation', '调查与操作'],
    ['migrate_feedback', '迁移到反馈中心或正确反馈帖', 'investigation', '调查与操作'],
    [
        'send_appeal_notice',
        '按申诉流程发送邮件或处罚告知书，并明确回放号、模式或违规行为',
        'investigation',
        '调查与操作',
    ],
    ['verify_in_game', '进入游戏内核实', 'investigation', '调查与操作'],
    [
        'internal_coordination',
        '与全职团队沟通、发起内部讨论或跨部门确认',
        'investigation',
        '调查与操作',
    ],
    ['restore_entitlement', '物品补发、奖励补发或权益恢复', 'investigation', '调查与操作'],
    ['exam_rubric_entry', '录入考试题库并提供评分标准', 'extended', '复杂与长期处理'],
    ['follow_up_over_two_days', '持续跟进超过 2 天的疑难杂症', 'extended', '复杂与长期处理'],
    [
        'judgement_case_preparation',
        '裁决立案并整理回放号、双方信息及行为描述',
        'extended',
        '复杂与长期处理',
    ],
    [
        'judgement_full_proceeding',
        '裁决判案：结合双方证词、陪审意见与证据链；双方应诉后流程最多 7 天',
        'extended',
        '复杂与长期处理',
    ],
].map(([code, label, groupKey, groupLabel], index) => ({
    code,
    label,
    description: null,
    groupKey,
    groupLabel,
    sortOrder: (index + 1) * 10,
    applicableTicketTypes: null,
    captureMode: new Set([
        'standard_process',
        'effective_reply_15',
        'resolved_or_rejected',
        'multi_reply_or_long_text',
        'operate_player',
        'migrate_feedback',
        'restore_entitlement',
        'follow_up_over_two_days',
        'judgement_case_preparation',
    ]).has(code)
        ? 'AUTO'
        : 'MANUAL',
}));

const getMockAutomaticWorkloadCodes = ticket => {
    if (!ticket) return [];
    const codes = ['standard_process', 'effective_reply_15'];
    if (['P', 'R'].includes(ticket.status)) codes.push('resolved_or_rejected');
    if (ticket.type === 'RP') codes.push('operate_player');
    return codes;
};

const FEEDBACK_TITLE_PREFIX = '反馈: ';

const toEditableFeedbackTitle = title =>
    String(title || '')
        .replace(/^反馈:\s*/, '')
        .trim();

const toStoredFeedbackTitle = title => `${FEEDBACK_TITLE_PREFIX}${toEditableFeedbackTitle(title)}`;

// 初始数据定义
const initialFeedback = {
    tid: 9101,
    priority: 95,
    type: 'GU',
    title: toStoredFeedbackTitle('希望增加新手教程引导'),
    creator_openid: MOCK_USER.openid,
    initiator: MOCK_PLAYER.ecid,
    target: 'feedback',
    ip: '127.0.0.1',
    status: 'O',
    create_time: nowText(),
    advisor_uid: '10086',
    isPublic: true,
    publicTags: [
        {
            id: 1,
            name: '建议',
            scope: 'PUBLIC',
        },
    ],
    internalTags: [
        {
            id: 2,
            name: '首页优化',
            scope: 'INTERNAL',
        },
    ],
    feedbackType: 'SUGGESTION',
    lastReplyTime: nowText(),
    replyCount: 2,
    details: [
        {
            id: 91010,
            tid: 9101,
            displayTitle: '玩家',
            vipLevel: 4,
            action: 'R',
            content: '希望首页加一个新手流程卡片，减少上手门槛。',
            contentHtml: '<p>希望首页加一个新手流程卡片，减少上手门槛。</p>',
            contentHtmlUser: '<p>希望首页加一个新手流程卡片，减少上手门槛。</p>',
            attachments: [],
            ip: '127.0.0.1',
            create_time: nowText(),
            canRevokeUntil: new Date(Date.now() + 30000).toISOString(),
            isOfficial: false,
        },
        {
            id: 91011,
            tid: 9101,
            displayTitle: '反馈客服',
            action: 'R',
            operator: '官方',
            content: '建议已记录，后续会评估排期。',
            contentHtml: '<p>建议已记录，后续会评估排期。</p>',
            contentHtmlUser: '<p>建议已记录，后续会评估排期。</p>',
            attachments: [],
            ip: '127.0.0.1',
            create_time: nowText(),
            isOfficial: true,
            canRevokeUntil: null,
        },
    ],
    subscribed: {
        [MOCK_USER.openid]: true,
    },
};

const initialAnnouncements = [
    {
        id: 1,
        title: 'EaseCation 用户中心正式开源！',
        content:
            '亲爱的 EaseCation 玩家与 MC 社区的小伙伴们：\n大家期盼已久的好消息来啦——EaseCation 用户中心正式开源！ 🎉\n虽然我们之前已经为大家开源过不少服务器项目，但这可是我们第一个开源的 Web 平台项目！\n一直以来，我们都希望能给 MC 社区贡献一个稳定、易用、高鲁棒性的工单平台，同时也为热心玩家提供一个参与共建的渠道，所以这次我们决定把用户中心开放给大家。无论你是想帮忙找BUG，还是想提交代码添砖加瓦，我们都非常欢迎。\n不过，目前我们暂时只开源了前端部分。因为现有的后端逻辑和 EC 的其他 Web 服务强耦合在一起，代码实在有些不够优雅。我们决定先在内部进行重构与优化。等这部分工作顺利完成，我们一定会把清爽的后端代码也开源出来！\n我们的目标是为大家带来一个更开放、高度可定制、且完全属于玩家的现代化社区平台。感谢大家一直以来的支持与包容！\n快来我们的[开源仓库](https://github.com/EaseCation/easecation-open-user-center)逛逛吧，期待你的第一个 PR！✨',
        autoShow: true,
        startTime: '2026-01-01 00:00:00',
        endTime: '2099-12-31 23:59:59',
        dieTime: '2099-12-31 23:59:59',
        card: '用户中心已开源',
        carddesc: '用户中心开源啦',
    },
];

const defaultAiConfigs = {
    system_risk_control: {
        key: 'system_risk_control',
        name: '系统风控',
        description: 'mock 配置',
        prompt: '请评估风险并给出建议。',
        enabled: true,
        config: {
            model: 'qwen-plus',
            ticketTypes: ['AG', 'RP', 'GU'],
        },
        updatedAt: nowIso(),
        updatedBy: String(MOCK_USER.userid),
    },
    ticket_auto_entrust: {
        key: 'ticket_auto_entrust',
        name: '自动委托',
        description: 'mock 配置',
        prompt: '根据规则自动分配工单。',
        enabled: false,
        config: {
            rules: [],
        },
        updatedAt: nowIso(),
        updatedBy: String(MOCK_USER.userid),
    },
    channel_limit: {
        key: 'channel_limit',
        name: '渠道限流',
        description: 'mock 配置',
        prompt: '限制高频提交。',
        enabled: true,
        config: {
            rules: [],
        },
        updatedAt: nowIso(),
        updatedBy: String(MOCK_USER.userid),
    },
};

// 构建函数
const buildTicket = (tid, type, title, status = 'O') => ({
    tid,
    priority: type === 'GU' ? 95 : 35,
    type,
    title,
    creator_openid: MOCK_USER.openid,
    initiator: type === 'MM' ? MOCK_MEDIA_USER.id : MOCK_PLAYER.ecid,
    target: type === 'MM' ? MOCK_MEDIA_USER.ECID : type === 'RP' ? MOCK_PLAYER2.ecid : null,
    ip: '127.0.0.1',
    status,
    create_time: nowText(),
    advisor_uid: String(MOCK_USER.userid),
    details: [
        {
            id: tid * 10 + 1,
            tid,
            displayTitle: '玩家',
            action: 'R',
            operator: MOCK_USER.openid,
            content: `你好啊！我碰到了一些问题~请帮我处理一下！`,
            contentHtml: `<p>你好啊！我碰到了一些问题~请帮我处理一下！</p>`,
            contentHtmlUser: `<p>你好啊！我碰到了一些问题~请帮我处理一下！</p>`,
            attachments: [],
            ip: '127.0.0.1',
            create_time: nowText(),
            isOfficial: false,
        },
        {
            id: tid * 10 + 2,
            tid,
            displayTitle: '官方回复',
            action: 'R',
            operator: 'staff',
            content: '已收到，我们会尽快处理。',
            contentHtml: '<p>已收到，我们会尽快处理。</p>',
            contentHtmlUser: '<p>已收到，我们会尽快处理。</p>',
            attachments: [],
            ip: '127.0.0.1',
            create_time: nowText(),
            isOfficial: true,
        },
    ],
});

const buildRelatedReportWarnings = ticket => {
    if (!ticket || ticket.type !== 'AG' || !ticket.initiator) return [];
    return state.tickets
        .filter(item => item.type === 'RP')
        .filter(item => item.target === ticket.initiator)
        .filter(item => ['P', 'R', 'A', 'B'].includes(item.status))
        .filter(item => item.tid !== ticket.tid)
        .slice(0, 5)
        .map(item => ({
            tid: item.tid,
            title: item.title,
            initiator: item.initiator,
            target: item.target,
            status: item.status,
            create_time: item.create_time,
            complete_time:
                'complete_time' in item && item.complete_time
                    ? item.complete_time
                    : item.create_time,
        }));
};

const state = {
    tickets: [
        buildTicket(1001, 'AG', '误判申诉：封禁复核', 'W'),
        {
            ...buildTicket(1002, 'RP', '举报违规玩家', 'P'),
            target: MOCK_PLAYER.ecid,
            complete_time: nowText(),
        },
        buildTicket(1003, 'MM', '媒体月审申请', 'X'),
        buildTicket(1004, 'WB', 'WIKI 绑定问题', 'P'),
    ],
    feedbacks: [clone(initialFeedback)],
    playerNotes: {} as Record<string, any[]>,
    openidNotes: {} as Record<string, any[]>,
    frozenOpenids: [] as string[],
    feedbackSettings: {
        account: MOCK_PLAYER.ecid,
        notifications: ['wechat', 'inGame'],
        inGameAccounts: [MOCK_PLAYER.ecid],
        openid: MOCK_USER.openid,
        wechatOpenIdPrefix: 'oWac56',
    },
    feedbackTags: [
        {
            id: 1,
            name: '建议',
            scope: 'PUBLIC',
            status: 'ACTIVE',
            aliasOfTagId: null,
            create_time: nowIso(),
            update_time: nowIso(),
        },
        {
            id: 2,
            name: '首页优化',
            scope: 'INTERNAL',
            status: 'ACTIVE',
            aliasOfTagId: null,
            create_time: nowIso(),
            update_time: nowIso(),
        },
    ],
    announcements: clone(initialAnnouncements),
    scripts: [
        {
            id: 1,
            title: '示例脚本',
            description: '自动回复模板',
            isPublic: true,
            content:
                'function runTicketScript(ticket){ return [{url:"/ticket/admin",data:{tid:ticket.tid,action:"note",details:"mock quick op"}}]; }',
            ownerId: String(MOCK_USER.userid),
            createdAt: nowIso(),
        },
    ],
    staffAliases: [
        {
            id: 1,
            uid: String(MOCK_USER.userid),
            alias: formatMockStaffDisplayName(MOCK_USER.userid, MOCK_USER.nickname),
            is_default: true,
            in_random_pool: true,
            updated_at: nowText(),
            updated_by: String(MOCK_USER.userid),
        },
    ],
    staffRandomSetting: {
        enabled: true,
        selected_alias_ids: [1],
    },
    tlgift: {
        balances: {
            [MOCK_USER.openid]: 1200,
        },
        aliases: [
            { alias: 'me', openid: MOCK_USER.openid },
            { alias: 'test', openid: 'mock_openid_20001' },
        ],
        items: [
            {
                id: 'mock-item-1',
                title: '原石礼包 A',
                price: 30,
                total_limit: 1000,
                person_limit: 10,
                user_limit: 30,
                total_remaining: 1000,
                user_remaining: 30,
                sales: 0,
                json: '[{"category":"tlgift","idItem":"gift_a","data":1}]',
            },
            {
                id: 'mock-item-2',
                title: '原石礼包 B',
                price: 68,
                total_limit: 500,
                person_limit: 5,
                user_limit: 10,
                total_remaining: 500,
                user_remaining: 10,
                sales: 0,
                json: '[{"category":"tlgift","idItem":"gift_b","data":1}]',
            },
        ],
        logs: [
            {
                id: 1,
                openid: MOCK_USER.openid,
                type: 'adjust',
                amount: 1200,
                product_id: null,
                ecid: null,
                operator: 'system',
                quantity: null,
                created_at: nowText(),
            },
        ],
    },
    riskApprovals: [
        {
            id: 1,
            submitTime: nowIso(),
            createdBy: MOCK_USER.openid,
            playerNickname: '违规玩家A',
            playerECID: 'EC2333',
            operation: 'ban',
            hours: 24,
            attachments: ['user-center-upload/mock-proof.png'],
            reason: '疑似外挂',
            adminNote: '命中风控规则，建议封禁 24 小时。',
            operationType: 'internal',
            communityNickname: null,
            targetLocation: null,
            agrees: 1,
            rejects: 0,
            status: 'Pending',
            votesNeeded: 3,
            requiredAgrees: 2,
            senAdminCount: 3,
            hasVoted: false,
            votes: [
                {
                    user: '10001',
                    decision: 'agree',
                    reason: '证据充分',
                    at: nowIso(),
                },
            ],
        },
    ],
    entrusts: [
        {
            id: 1,
            tid: 1002,
            advisor_uid: 20001,
            status: '0',
            target: String(MOCK_USER.userid),
            origin_status: 'O',
            introduce: '请你帮忙先看一下这个举报单',
            create_time: nowText(),
        },
    ],
    shortcuts: [
        {
            id: 1,
            type: 'A',
            title: '标准回复',
            uid: String(MOCK_USER.userid),
            content: '您好，我们已收到您的反馈，请稍候。',
        },
    ],
    ticketRatings: {} as Record<number, any>,
    ticketWorkloads: {} as Record<number, any>,
    workloadSettlements: [] as any[],
    wikiBindings: [
        {
            ecid: MOCK_PLAYER.ecid,
            user_id: 233,
            user_name: 'MockWikiUser',
            bind_status: 'O',
            bound_at: nowText(),
            unbound_at: null,
            openid: MOCK_USER.openid,
        },
    ],
    mediaEpointLogs: [
        {
            id: 1,
            media_id: 1,
            request_id: 'mock-req-1',
            source: 'admin',
            change_type: 'grant',
            amount: 100,
            balance_after: 888,
            target_openid: MOCK_USER.openid,
            operator_openid: 'staff_10086',
            operator: 'staff_10086',
            extra: {
                reason: '补偿发放',
                tid: 1003,
            },
            created_at: nowText(),
        },
    ],
    aiConfigs: clone(defaultAiConfigs),
    ticketTemplates: createPublicTicketTemplates(),
};

const findTicketByTid = tid =>
    state.tickets.find(ticket => ticket.tid === tid) ||
    state.feedbacks.find(ticket => ticket.tid === tid);

const buildFeedbackListItem = ticket => ({
    tid: ticket.tid,
    status: ticket.status,
    type: ticket.type,
    title: ticket.title,
    priority: ticket.priority,
    create_time: ticket.create_time,
    publicTags: clone(ticket.publicTags || []),
    internalTags: clone(ticket.internalTags || []),
    developerTags: clone(ticket.developerTags || []),
    progressTag: clone(ticket.progressTag || null),
    feedbackType: ticket.feedbackType || 'SUGGESTION',
    lastReplyTime: ticket.lastReplyTime || ticket.create_time,
    replyCount: ticket.replyCount || (ticket.details || []).length - 1,
});

const buildYearSummaryPayload = (ecid, year, type) => {
    const sections = {
        'basic-info': {
            ecid,
            name: 'MockPlayer',
            displayName: 'MockPlayer',
            // 迁移账号的注册基线是 UTC+8 的 2020-01-01，对外统一返回 UTC ISO。
            registerDate: '2019-12-31T16:00:00.000Z',
            skinData: null,
            geometryData: null,
        },
        'login-stats': {
            firstLoginDate: `${year}-12-02T02:20:00.000Z`,
            loginDays: 187,
            loginCount: 284,
            earliestLoginTime: `${year}-12-02T02:20:00.000Z`,
            earliestLoginDate: `${year}-12-02`,
            latestLoginTime: `${year + 1}-11-20T15:10:00.000Z`,
            latestLoginDate: `${year + 1}-11-20`,
            totalOnlineSeconds: 1684800,
            longestOnlineDate: `${year + 1}-06-21`,
            longestOnlineSeconds: 21600,
            completedSessionOnly: true,
        },
        'game-stats': {
            gameModeStats: [
                { game: 'bedwars', ENTER: 320, WIN: 131, KILL: 825, ASSISTING: 246 },
                { game: 'buhc', ENTER: 200, WIN: 82, KILL: 512, ASSISTING: 155 },
            ],
            totalGames: 520,
            totalWins: 213,
            totalKills: 1337,
            totalAssists: 401,
            replayStats: {
                replayTotalCount: null,
                replayMostPlayedMap: null,
                replayOverwatchCount: null,
            },
        },
        'rank-data': {
            s8VersusRank: {
                game: 'versus',
                scoreType: 's8',
                season: 's8',
                score: 2875,
                lastUpdate: `${year + 1}-07-20T10:00:00.000Z`,
                rankLevel: { levelName: '钻石', subLevel: 2, star: 3 },
            },
            s8CasualRank: {
                game: 'casual',
                scoreType: 's8',
                season: 's8',
                score: 1820,
                lastUpdate: `${year + 1}-07-20T10:00:00.000Z`,
                rankLevel: { levelName: '金', subLevel: 2, star: 3 },
            },
        },
        'currency-data': {
            currentEcCoin: 12345,
            currentDiamond: 1145,
            currentPoint: null,
            rechargeCount: null,
        },
        'social-data': {
            friendCount: null,
            teamCount: null,
            mostTeammateEcid: null,
            mostTeammateName: null,
        },
        'ticket-stats': {
            totalTickets: 12,
            typeCounts: { AG: 2, RP: 5, SP: 1, GU: 4 },
            rewardCount: 2,
            unbanCount: 1,
        },
        'calculate-title': {
            title: null,
            claimed: false,
            unavailableReason: '年度称号所需事实暂不可用: teammateGames',
        },
    };
    const aiEvaluation = '你是一位稳定输出、善于协作的玩家，期待你在新的一年继续发光。';

    if (!type || type === 'all') {
        return {
            sections,
            aiEvaluation,
        };
    }

    return {
        sections,
        aiEvaluation: type === 'ai-evaluation' ? aiEvaluation : undefined,
    };
};

// ---------------------------- 通用基础接口 ----------------------------

app.get('/healthz', (_req, res) => {
    res.json(ok({ service: 'easecation-user-center-mock-backend', timestamp: nowIso() }));
});

app.get('/api/app-manifest', (_req, res) => {
    res.json({
        version: '1.0.0-mock',
        files: [
            {
                path: '/assets/app-mock.enc.js',
                hash: 'sha256:0000000000000000000000000000000000000000000000000000000000000000',
                key: '0000000000000000000000000000000000000000000000000000000000000000',
                isEntry: true,
            },
        ],
    });
});

app.get('/callback/sts', (_req, res) => {
    res.status(410).json({
        status: 'disabled',
        message: 'Mock backend uses signed upload/read URLs instead of exposing STS credentials.',
    });
});

app.post('/callback/oss/upload-url', (req, res) => {
    const fileName = String(req.body?.fileName || '').trim();
    const objectKey = `user-center-upload/${fileName}`;
    const key = encodeURIComponent(objectKey);
    res.json({
        objectKey,
        uploadUrl: `http://localhost:${PORT}/mock-oss/upload?key=${key}`,
        publicUrl: `http://localhost:${PORT}/mock-oss/object?key=${key}`,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        method: 'PUT',
        headers: {
            'Content-Type': req.body?.contentType || 'application/octet-stream',
        },
    });
});

app.get('/callback/oss/signed-url', (req, res) => {
    const raw = String(req.query.url || req.query.key || '');
    let objectKey = raw;
    try {
        objectKey = decodeURIComponent(new URL(raw).pathname.replace(/^\/+/, ''));
    } catch {
        objectKey = raw.replace(/^\/+/, '');
    }
    res.json({
        objectKey,
        url: `http://localhost:${PORT}/mock-oss/object?key=${encodeURIComponent(objectKey)}`,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
});

app.get('/callback/wechat/login', (req, res) => {
    const returnTo = String(req.query.return_to || '/');
    const target = `${FRONTEND_USER_URL}/login/callback?token=${encodeURIComponent('mock-jwt-token')}&refresh_token=${encodeURIComponent('mock-refresh-token')}&return_to=${encodeURIComponent(returnTo)}`;
    res.redirect(target);
});

app.post('/callback/wechat/qr/start', (req, res) => {
    const sessionId = `mock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const state = Math.random().toString(36).slice(2);
    const now = Date.now();
    const returnTo =
        typeof req.body?.return_to === 'string' && req.body.return_to.startsWith('/')
            ? req.body.return_to
            : '/';

    mockWeChatQrSessions.set(sessionId, {
        state,
        returnTo,
        expiresAt: now + MOCK_WECHAT_QR_TTL_MS,
        readyAt: now + 3000,
        completed: false,
    });

    const params = new URLSearchParams({
        session_id: sessionId,
        state,
    });

    res.json({
        sessionId,
        scanUrl: `http://localhost:${PORT}/callback/wechat/qr/authorize?${params.toString()}`,
        expiresInSeconds: MOCK_WECHAT_QR_TTL_MS / 1000,
    });
});

app.get('/callback/wechat/qr/authorize', (req, res) => {
    const sessionId = String(req.query.session_id || '');
    const state = String(req.query.state || '');
    const session = mockWeChatQrSessions.get(sessionId);

    if (!session || session.expiresAt <= Date.now() || session.state !== state) {
        res.status(400).send('微信二维码已过期，请回到电脑端重新打开。');
        return;
    }

    session.completed = true;
    res.send('微信授权已完成，请回到电脑端继续登录。');
});

app.post('/callback/wechat/qr/poll', (req, res) => {
    const sessionId = String(req.body?.sessionId || req.body?.session_id || '');
    const session = mockWeChatQrSessions.get(sessionId);

    if (!session || session.expiresAt <= Date.now()) {
        mockWeChatQrSessions.delete(sessionId);
        res.json({ status: 'expired' });
        return;
    }

    if (!session.completed && Date.now() < session.readyAt) {
        res.json({ status: 'pending' });
        return;
    }

    mockWeChatQrSessions.delete(sessionId);
    res.json({
        status: 'completed',
        token: 'mock-jwt-token',
        refresh_token: 'mock-refresh-token',
        return_to: session.returnTo,
    });
});

app.get('/callback/qq/login', (req, res) => {
    const returnTo = String(req.query.return_to || '/');
    const target = `${FRONTEND_USER_URL}/login/callback?token=${encodeURIComponent('mock-jwt-token')}&refresh_token=${encodeURIComponent('mock-refresh-token')}&return_to=${encodeURIComponent(returnTo)}`;
    res.redirect(target);
});

app.get('/callback/ec/code', (_req, res) => {
    res.redirect(`${FRONTEND_USER_URL}/account`);
});

app.get('/callback/ec/unbind', (_req, res) => {
    res.redirect(`${FRONTEND_USER_URL}/account`);
});

app.get('/callback/ec/isBind', (_req, res) => {
    res.json(ok({ isBind: true }));
});

// ---------------------------- 用户相关 ----------------------------

app.get('/user/login-page', (_req, res) => {
    res.json(ok({ redirectUrl: null }));
});

app.get('/user/login', (req, res) => {
    const state = req.query?.state ? String(req.query.state) : '';
    const target = `${FRONTEND_ADMIN_URL}/login/callback?token=${encodeURIComponent('mock-jwt-token')}&refresh_token=${encodeURIComponent('mock-refresh-token')}${state ? `&state=${encodeURIComponent(state)}` : ''}`;
    res.redirect(target);
});

app.get('/user/info', (_req, res) => {
    res.json(clone(MOCK_USER));
});

app.post('/user/e2e/bootstrap-auth', (req, res) => {
    const role = req.body?.role === 'admin' ? 'admin' : 'user';
    const base = role === 'admin' ? FRONTEND_ADMIN_URL : FRONTEND_USER_URL;
    const returnTo =
        typeof req.body?.returnTo === 'string' && req.body.returnTo.startsWith('/')
            ? req.body.returnTo
            : role === 'admin'
              ? '/ticket/query'
              : '/ticket';
    const state = base64UrlEncode(JSON.stringify({ return_to: returnTo }));
    const token = role === 'admin' ? 'mock-admin-jwt-token' : 'mock-user-jwt-token';

    res.json(
        ok({
            role,
            token,
            expire: Math.floor(Date.now() / 1000) + 7200,
            redirectUrl: `${base}/login/callback?token=${encodeURIComponent(token)}&state=${encodeURIComponent(state)}`,
            returnTo,
            openid: role === 'admin' ? `NexaId_${MOCK_USER.userid}` : MOCK_USER.openid,
            userid: String(MOCK_USER.userid),
            permission: role === 'admin' ? clone(MOCK_USER.permission) : [],
            ecid: role === 'user' ? MOCK_PLAYER.ecid : undefined,
        })
    );
});

app.post('/user/refresh', (_req, res) => {
    res.json(
        ok({
            token: 'mock-jwt-token',
            refresh_token: 'mock-refresh-token',
            data: { token: 'mock-jwt-token' },
        })
    );
});

app.post('/user/logout', (_req, res) => {
    res.json(ok({ message: '已登出(mock)' }));
});

app.post('/user/cross-domain-switch', (req, res) => {
    const type = req.body?.type === 'admin' ? 'admin' : 'user';
    const path = String(req.body?.path || '/');
    const base = type === 'admin' ? FRONTEND_ADMIN_URL : FRONTEND_USER_URL;
    const state = base64UrlEncode(JSON.stringify({ return_to: path }));
    const redirectUrl = `${base}/login/callback?token=${encodeURIComponent('mock-jwt-token')}&refresh_token=${encodeURIComponent('mock-refresh-token')}&state=${encodeURIComponent(state)}&crossDomainSwitch=true`;
    res.json(ok({ redirectUrl }));
});

app.get('/user/console-player-url', (req, res) => {
    const ecid = String(req.query?.ecid || '').trim();
    if (!ecid) {
        res.status(400).json({ EPF_code: 2001, EPF_description: '缺少参数', field: 'ecid' });
        return;
    }
    const base = 'https://example.com/console';
    const url = `${base.replace(/\/$/, '')}/player/${encodeURIComponent(ecid)}`;
    res.json(ok({ url }));
});

app.get('/user/userBindList', (req, res) => {
    const openid = String(req.query.openid || MOCK_USER.openid);
    const bindRows = [
        {
            ecid: MOCK_PLAYER.ecid,
            openid,
            status: 'O',
            create_time: '2025-01-01 08:00:00',
            unbind_time: null,
        },
        {
            ecid: 'EC20001',
            openid,
            status: 'F',
            create_time: '2025-02-01 08:00:00',
            unbind_time: null,
        },
    ];
    res.json(ok({ result: bindRows }));
});

app.post('/user/updateBindByOpenid', (_req, res) => {
    res.json(ok({ message: '已更新绑定状态(mock)' }));
});

app.post('/user/updateAllBindByOpenid', (_req, res) => {
    res.json(ok({ message: '已批量更新绑定状态(mock)' }));
});

app.get('/user/email-security', (req, res) => {
    res.json(
        ok({
            data: {
                ecid: String(req.query.ecid),
                email_enabled: String(req.query.ecid) === MOCK_PLAYER.ecid,
                create_time: '2025-10-20T12:34:54.000Z',
                update_time: '2026-02-27T18:25:22.000Z',
                number: 5,
            },
        })
    );
});

app.post('/user/email-security', (_req, res) => {
    res.json(ok({ message: '安全邮箱设置成功(mock)' }));
});

app.get('/user/punishment', (req, res) => {
    const openid = String(req.query.openid || MOCK_USER.openid);
    res.json(
        ok({
            openid,
            is_frozen: state.frozenOpenids.includes(openid) ? 1 : 0,
            is_muted: 0,
            mute_expires_at: null,
            experience: 0,
            checkin_count: 0,
            last_checkin_date: null,
        })
    );
});

app.post('/user/punishment', (_req, res) => {
    res.json(ok({ message: '处罚记录已更新(mock)' }));
});

app.post('/user/punishment/freeze', (req, res) => {
    const openid = String(req.body?.openid || MOCK_USER.openid);
    if (!state.frozenOpenids.includes(openid)) state.frozenOpenids.push(openid);
    res.json(ok({ message: '冻结成功(mock)' }));
});

app.post('/user/punishment/unfreeze', (req, res) => {
    const openid = String(req.body?.openid || MOCK_USER.openid);
    state.frozenOpenids = state.frozenOpenids.filter(item => item !== openid);
    res.json(ok({ message: '解冻成功(mock)' }));
});

app.post('/user/punishment/mute', (_req, res) => {
    res.json(ok({ message: '禁言成功(mock)' }));
});

app.post('/user/punishment/unmute', (_req, res) => {
    res.json(ok({ message: '解除禁言成功(mock)' }));
});

app.get('/user/openid-notes', (req, res) => {
    const openid = String(req.query.openid || MOCK_USER.openid);
    res.json(ok({ notes: clone(state.openidNotes[openid] || []) }));
});

app.post('/user/openid-notes', (req, res) => {
    const openid = String(req.body?.openid || MOCK_USER.openid);
    const note = String(req.body?.note || '').trim();
    if (!note) {
        res.status(400).json(permissionDenied('备注不能为空'));
        return;
    }
    const notes = state.openidNotes[openid] || [];
    notes.unshift({
        note_id: Date.now(),
        openid,
        note_scope: 'openid',
        note,
        create_time: nowText(),
    });
    state.openidNotes[openid] = notes;
    res.json(ok({ message: 'OPENID 备注添加成功(mock)' }));
});

// ---------------------------- 周报(weekly-report)相关 ----------------------------

const MOCK_HEAD_ICON_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
);

app.get('/ec/weekly-report/head-icon', (req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).send(MOCK_HEAD_ICON_PNG);
});

app.get('/ec/weekly-report/summary', (req, res) => {
    if (!parseUtcPlus8TimeRange(req.query)) {
        respondInvalidUtcPlus8TimeRange(res);
        return;
    }

    res.json(
        ok({
            data: {
                stats: {
                    totalGames: 28,
                    totalWins: 17,
                    totalKills: 124,
                    totalAssists: 36,
                    totalDeaths: 11,
                    winRate: 61,
                    avgKills: 4.4,
                    kda: 11.27,
                    bestKills: 14,
                    maxWinStreak: 6,
                    topGame: 'bedwars',
                    gameStats: [
                        { game: 'bedwars', games: 18, wins: 12, kills: 86, wr: 67 },
                        { game: 'skywars', games: 10, wins: 5, kills: 38, wr: 50 },
                    ],
                },
                bestDay: {
                    date: '2026-6-21',
                    games: 9,
                    wins: 7,
                    kills: 48,
                    assists: 12,
                    beds: 5,
                    topGame: 'bedwars',
                },
            },
        })
    );
});

app.get('/ec/weekly-report/player-data', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const found = EC_DETAIL_MOCKS.find(p => p.ecid === ecid) || MOCK_PLAYER;
    res.json(ok({ data: { displayName: found.name, coin: found.coin, diamond: found.diamonds } }));
});

app.get('/ec/weekly-report/leaderboard-summary', (_req, res) => {
    res.json(
        ok({
            data: {
                rankedCount: 2,
                validCount: 2,
                best: { rank: 7, score: 124, total: 300, boardLabel: 'BedWars · 击杀' },
                topRanks: [
                    { rank: 7, boardLabel: 'BedWars · 击杀' },
                    { rank: 18, boardLabel: 'BedWars · 胜场' },
                ],
            },
        })
    );
});

app.get('/ec/weekly-report/wallet-summary', (_req, res) => {
    res.json(
        ok({
            data: {
                creditBalance: 188,
                freeCreditRemaining: 66,
                soonestLot: { amount: 28, days: 3 },
                lots: [
                    {
                        currency: 'free_credits',
                        totalAmount: 40,
                        remainingAmount: 28,
                        expireAt: nowIso(),
                    },
                    {
                        currency: 'free_credits',
                        totalAmount: 38,
                        remainingAmount: 38,
                        expireAt: null,
                    },
                ],
            },
        })
    );
});

app.get('/ec/weekly-report/teaming', (req, res) => {
    if (!parseUtcPlus8TimeRange(req.query)) {
        respondInvalidUtcPlus8TimeRange(res);
        return;
    }

    res.json(
        ok({
            data: {
                available: true,
                logs: [
                    { date: nowIso(), title: 'MockMate', members: ['mock_mate_1'] },
                    { date: nowIso(), title: 'Builder', members: ['mock_mate_2'] },
                ],
                logCount: 2,
                bestMate: { ecid: 'mock_mate_1', name: 'MockMate', count: 1 },
            },
        })
    );
});

app.get('/ec/weekly-report/rank-summary', (_req, res) => {
    res.json(
        ok({
            data: {
                current: {
                    casual: {
                        currentScore: 1820,
                        currentLevel: { levelName: '金', subLevel: 2, star: 3 },
                        progress: { toNextStar: 40, toNextSubLevel: 180, toNextLevel: 460 },
                    },
                    versus: {
                        currentScore: 2160,
                        currentLevel: { levelName: '钻石', subLevel: 2, star: 3 },
                        progress: { toNextStar: 40, toNextSubLevel: 180, toNextLevel: 460 },
                    },
                },
                periodScoresByMode: {
                    casual: [
                        {
                            period: 'WEEK',
                            score: 240,
                            rankLevel: { levelName: '金', subLevel: 1, star: 2 },
                        },
                        {
                            period: 'FOREVER',
                            score: 1820,
                            rankLevel: { levelName: '金', subLevel: 2, star: 3 },
                        },
                    ],
                    versus: [
                        {
                            period: 'WEEK',
                            score: 320,
                            rankLevel: { levelName: '金', subLevel: 1, star: 2 },
                        },
                        {
                            period: 'FOREVER',
                            score: 2160,
                            rankLevel: { levelName: '钻石', subLevel: 2, star: 3 },
                        },
                    ],
                },
                historicalSeasons: [
                    {
                        season: 'SEASON_S10',
                        dataCompleteness: 'full',
                        casual: {
                            score: 1820,
                            rankLevel: { levelName: '金', subLevel: 1, star: 4 },
                        },
                        versus: {
                            score: 2160,
                            rankLevel: { levelName: '钻石', subLevel: 2, star: 2 },
                        },
                    },
                ],
                availablePeriods: ['WEEK', 'FOREVER'],
            },
        })
    );
});

// ---------------------------- 玩家(ec)相关 ----------------------------

app.get('/ec/list', (_req, res) => {
    res.json([
        {
            ecid: MOCK_PLAYER.ecid,
            name: MOCK_PLAYER.name,
            vip: MOCK_PLAYER.vip.level,
            media: MOCK_PLAYER.media.level,
        },
        {
            ecid: MOCK_PLAYER2.ecid,
            name: MOCK_PLAYER2.name,
            vip: MOCK_PLAYER2.vip.level,
            media: MOCK_PLAYER2.media.level,
        },
    ]);
});

app.get('/ec/basic', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const found = EC_DETAIL_MOCKS.find(p => p.ecid === ecid);
    const detail = found
        ? {
              ...clone(found),
              ticket_notes: clone(state.playerNotes[ecid] || []),
              current_ban: [],
          }
        : {
              ecid,
              name: `Player-${ecid}`,
              level: 50,
              credits: 1000,
              diamonds: 100,
              coin: 10000,
              vip: { level: 0, expiry: '长期' },
              media: { level: 0, expiry: '长期' },
              admin: { level: 0, expiry: '长期' },
              ban_data: null,
              is_frozen: false,
              open_id: '',
              email: '',
              bind_time: '',
              last_login: nowIso(),
              next_level: { need: 1000, current: 500, percentage: 50 },
              ticket_notes: clone(state.playerNotes[ecid] || []),
              current_ban: [],
          };
    res.json(ok({ data: detail }));
});

const EC_DETAIL_MOCKS = [MOCK_PLAYER, MOCK_PLAYER2];
app.get('/ec/detail', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const found = EC_DETAIL_MOCKS.find(p => p.ecid === ecid);
    const detail = found
        ? clone(found)
        : {
              ecid,
              name: `Player-${ecid}`,
              level: 50,
              credits: 1000,
              diamonds: 100,
              coin: 10000,
              vip: { level: 0, expiry: '长期' },
              media: { level: 0, expiry: '长期' },
              admin: { level: 0, expiry: '长期' },
              ban_data: null,
              is_frozen: false,
              open_id: '',
              email: '',
              bind_time: '',
              last_login: nowIso(),
              next_level: { need: 1000, current: 500, percentage: 50 },
          };
    res.json(ok(detail));
});

app.get('/ec/search', (req, res) => {
    const keyword = String(req.query.keyword || '').trim();
    const all = [
        {
            ecid: MOCK_PLAYER.ecid,
            name: MOCK_PLAYER.name,
            netease: false,
            level: MOCK_PLAYER.level,
        },
        { ecid: 'netease_123456', name: 'NeteasePlayer', netease: true, level: 18 },
    ];
    const result = keyword
        ? all.filter(
              item =>
                  item.ecid.toLowerCase().includes(keyword.toLowerCase()) ||
                  item.name.toLowerCase().includes(keyword.toLowerCase())
          )
        : all;
    res.json(result);
});

app.get('/ec/scoretop', (_req, res) => {
    res.json(
        ok({
            data: {
                bedwars: {
                    normal: {
                        season: [
                            { name: MOCK_PLAYER.name, score: 9999, rank: 1 },
                            { name: MOCK_PLAYER2.name, score: 8888, rank: 2 },
                        ],
                    },
                },
            },
        })
    );
});

app.get('/ec/binding-info', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    res.json(
        ok({
            data: {
                totalResults: 2,
                inputKind: 'ecid',
                sourceType: null,
                ecidToSourceAccounts: {
                    results: [
                        {
                            displayName: 'MockBindingUser',
                            accountEcid: 'netease8899abcd',
                            originalEcid: ecid,
                            xuid: '8899abcd',
                            sourceType: 'netease',
                        },
                    ],
                },
                sourceAccountToEcid: {
                    results: [
                        {
                            boundEcid: ecid,
                            accountEcid: 'netease8899abcd',
                            displayName: 'MockBindingUser',
                            xuid: '8899abcd',
                            originalInput: ecid,
                            sourceType: 'netease',
                        },
                    ],
                },
            },
        })
    );
});

app.post('/ec/reset-binding', (_req, res) => {
    res.json(ok({ message: '解绑成功(mock)' }));
});

app.post('/ec/update-email', (_req, res) => {
    res.json(ok({ message: '邮箱更新成功(mock)' }));
});

app.post('/ec/change-password', (_req, res) => {
    res.json(ok({ message: '密码修改成功(mock)' }));
});

app.post('/ec/reset-password', (_req, res) => {
    res.json(ok({ message: '密码重置成功(mock)' }));
});

app.post('/ec/unbind-ticket', (_req, res) => {
    res.json(ok({ message: '解绑申请已提交(mock)' }));
});

app.post('/ec/del-respack-cache', (_req, res) => {
    res.json(ok({ message: '资源包缓存清除成功(mock)' }));
});

app.get('/ec/giftVipall', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const found = EC_DETAIL_MOCKS.find(p => p.ecid === ecid);
    const data = found
        ? [
              {
                  from_ecid: ecid,
                  from_level: found.vip.level,
                  from_expiry: found.vip.expiry,
                  to_ecid: ecid,
                  to_max_expiry: '2099-12-31T16:00:00.000Z',
                  vip_level: 0,
                  vip_send_left: '{"v1":2,"v2":0,"v3":0,"v4":0}',
                  create_time: nowIso(),
                  level: found.vip.level,
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/giftvipall', (req, res) => {
    res.json(ok({ v1: 1, v2: 1, v3: 0, v4: 0, canGiftUnexpired: true }));
});

app.get('/ec/giftvip', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const found = EC_DETAIL_MOCKS.find(p => p.ecid === ecid);
    const v1 = found ? Math.min(2, found.vip.level) : 0;
    res.json(ok({ v1, v2: 0, v3: 0, v4: 0 }));
});

app.post('/ec/giftvip', (_req, res) => {
    res.json(ok({ message: '赠送成功(mock)' }));
});

app.get('/ec/overwatch', (_req, res) => {
    res.json(ok({ data: [] }));
});

app.post('/ec/overwatch', (_req, res) => {
    res.json(ok({ message: '已提交 Overwatch 记录(mock)' }));
});

app.post('/ec/action', (req, res) => {
    if (String(req.body?.action || '') === 'note') {
        const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
        const note = String(req.body?.reason || '').trim();
        if (!note) {
            res.status(400).json(permissionDenied('备注不能为空'));
            return;
        }
        const notes = state.playerNotes[ecid] || [];
        notes.unshift({ note_id: Date.now(), ecid, note, create_time: nowText() });
        state.playerNotes[ecid] = notes;
    }
    res.json(ok({ message: '玩家操作执行成功(mock)' }));
});

app.post('/ec/fast-action', (req, res) => {
    const action = String(req.body?.action || '');
    if (action === 'transfer_to_hack') {
        res.json(ok({ message: '已将封禁转为小黑屋(mock)' }));
        return;
    }
    res.json(ok({ message: '快捷操作执行成功(mock)' }));
});

app.post('/ec/punish-copy-mail', (_req, res) => {
    res.json(ok({ message: '处罚抄送邮件发送成功(mock)' }));
});

app.get('/ec/ticket-logs', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === ecid);
    const data = inMock
        ? [
              {
                  log_id: 90001,
                  uid: 18,
                  target: ecid,
                  authorizer: 'TID_1001',
                  action: [{ type: 'report_gift', reported_player: 'OtherPlayer_' }],
                  create_time: nowText(),
              },
              {
                  log_id: 90002,
                  uid: 14,
                  target: ecid,
                  authorizer: 'TID_1002',
                  action: [{ type: '解封', reason: 'mock' }],
                  create_time: nowText(),
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/tickets', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === ecid);
    const openid = inMock ? (ecid === MOCK_PLAYER.ecid ? MOCK_USER.openid : 'mock_openid_2') : '';
    const data = inMock
        ? {
              ticket_bind_records: [
                  { openid, status: 'O', create_time: '2025-01-01 08:00:00', unbind_time: null },
              ],
              tickets: {
                  key: [],
                  regular: state.tickets
                      .slice(0, 2)
                      .map(t => ({ ...clone(t), initiator: ecid, creator_openid: openid })),
              },
          }
        : { ticket_bind_records: [], tickets: { key: [], regular: [] } };
    res.json(ok({ data }));
});

app.get('/ec/auth', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === ecid);
    const data = inMock
        ? [
              {
                  idlog: 900001,
                  nick: ecid,
                  datelog: nowIso(),
                  action: 'LOGIN_SUCCESS',
                  uuid: '00000000-0000-4000-8000-000000000001',
                  device: 'MockDevice',
              },
              {
                  idlog: 900002,
                  nick: ecid,
                  datelog: nowIso(),
                  action: 'LOGIN_SUCCESS',
                  uuid: '00000000-0000-4000-8000-000000000001',
                  device: 'MockDevice',
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/chat', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const logSource = req.query.logSource === 'mysql' ? 'mysql' : 'mongodb';
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === ecid);
    const data = inMock
        ? [
              {
                  logid: logSource === 'mongodb' ? 'mongo-mock-90001' : 90001,
                  time: nowIso(),
                  type: 'LOBBY',
                  posType: 'lobby',
                  posId: 1,
                  sourceNick: ecid,
                  sourceName: ecid,
                  message:
                      logSource === 'mongodb'
                          ? '[Mock] MongoDB 大厅聊天示例消息'
                          : '[Mock] MySQL 大厅聊天示例消息',
              },
              {
                  logid: logSource === 'mongodb' ? 'mongo-mock-90002' : 90002,
                  time: nowIso(),
                  type: 'STAGE',
                  posType: 'bedwars',
                  posId: 2,
                  sourceNick: ecid,
                  sourceName: ecid,
                  message:
                      logSource === 'mongodb'
                          ? '[Mock] MongoDB 对局内聊天示例'
                          : '[Mock] MySQL 对局内聊天示例',
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/mail', (req, res) => {
    const addressee = String(req.query.addressee || req.query.ecid || MOCK_PLAYER.ecid);
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === addressee);
    const data = inMock
        ? [
              {
                  idmail: 90001,
                  addresser: 'MockSystem',
                  addressee,
                  title: 'Mock Mail Title',
                  content: 'Mock content.',
                  gift: null,
                  autoshow: 0,
                  readtime: null,
              },
              {
                  idmail: 90002,
                  addresser: '',
                  addressee,
                  title: 'Mock Notice',
                  content: 'Mock notice content.',
                  gift: null,
                  autoshow: 1,
                  readtime: nowIso(),
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/recording', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === ecid);
    const data = inMock
        ? [
              {
                  id: 900001,
                  record_id: 80001,
                  player: ecid,
                  game: 'bedwars-remake-solo',
                  create_time: nowIso(),
                  upload_time: nowIso(),
                  map: 'stagemaps/bedwars/mock',
                  players: [ecid, 'OtherPlayer'],
              },
              {
                  id: 900002,
                  record_id: 80002,
                  player: ecid,
                  game: 'buhc_sword',
                  create_time: nowIso(),
                  upload_time: nowIso(),
                  map: 'stagemaps/buhc/mock',
                  players: [ecid, 'AnotherPlayer'],
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/replays', (req, res) => {
    const timeRange = parseUtcPlus8TimeRange(req.query);
    if (!timeRange) {
        respondInvalidUtcPlus8TimeRange(res);
        return;
    }
    const current = Math.max(toInt(req.query.current, 1), 1);
    const pageSize = Math.min(Math.max(toInt(req.query.pageSize, 5), 1), 50);
    const gamePrefix = String(req.query.gamePrefix || '')
        .trim()
        .toLowerCase();
    const records = [
        {
            recordId: 990001,
            game: 'bedwars',
            map: 'stagemaps/bedwars/mock',
            mapNameZh: '模拟地图',
            mapNameEn: 'Mock Map',
            createTime: nowIso(),
            uploadTime: nowIso(),
            archiveAvailable: true,
        },
        {
            recordId: 990002,
            game: 'buhc',
            map: 'stagemaps/buhc/mock',
            mapNameZh: '模拟战场',
            mapNameEn: 'Mock Arena',
            createTime: nowIso(),
            uploadTime: nowIso(),
            archiveAvailable: true,
        },
    ].filter(record => !gamePrefix || record.game.startsWith(gamePrefix));
    const start = (current - 1) * pageSize;

    res.json(
        ok({
            data: {
                data: records.slice(start, start + pageSize),
                total: records.length,
                current,
                pageSize,
                totalPages: Math.ceil(records.length / pageSize),
            },
        })
    );
});

app.post('/ec/replays/shared-query', (req, res) => {
    const rawEcids = Array.isArray(req.body?.ecids) ? req.body.ecids : [];
    const ecids = Array.from(
        new Set(rawEcids.map(value => String(value || '').trim()).filter(Boolean))
    );
    if (
        rawEcids.length === 0 ||
        rawEcids.length > 20 ||
        rawEcids.some(value => typeof value !== 'string' || !value.trim())
    ) {
        res.status(400).json({
            EPF_code: 4007,
            EPF_description: 'ecids 必须为 1-20 个非空 ECID',
        });
        return;
    }

    const timeRange = parseUtcPlus8TimeRange(req.body);
    if (!timeRange) {
        respondInvalidUtcPlus8TimeRange(res);
        return;
    }

    const game = String(req.body?.game || '').trim();
    const record = {
        recordId: 990003,
        game: game || 'bedwars',
        map: 'stagemaps/bedwars/shared-mock',
        mapNameZh: '模拟共同回放地图',
        mapNameEn: 'Mock Shared Replay Map',
        createTime: new Date(timeRange.startTime.utcMs).toISOString(),
        uploadTime: new Date(timeRange.startTime.utcMs + 60000).toISOString(),
        archiveAvailable: true,
        matchedEcids: ecids,
    };

    res.json(
        ok({
            data: {
                startTime: timeRange.startTime.value,
                endTime: timeRange.endTime.value,
                game,
                ecids,
                count: 1,
                replayIds: [record.recordId],
                records: [record],
                perEcid: ecids.map(ecid => ({ ecid, count: 1 })),
            },
        })
    );
});

// Gamelog relay (admin): placeholder data only, no real business data
app.get('/ec/gamelog/games', (_req, res) => {
    res.json(ok({ data: ['bedwars-remake', 'buhc_sword', 'mock-game'] }));
});

app.get('/ec/gamelog/matches', (req, res) => {
    const current = toInt(req.query.current, 1);
    const pageSize = toInt(req.query.pageSize, 20);
    const data = [
        {
            _id: 'mock-match-1',
            sessionId: 'mock-session-uuid-001',
            gameType: 'bedwars-remake',
            mapName: 'mock_map',
            gameMode: 'normal',
            startTime: nowIso(),
            endTime: nowIso(),
            totalPlayers: 2,
            roomOwner: 'mock_owner',
            roomType: 'CUSTOM',
        },
    ];
    res.json(ok({ data, pagination: { total: 1, current, pageSize } }));
});

app.get('/ec/gamelog/match-details', (req, res) => {
    const sessionId = String(req.query.sessionId || 'mock-session-uuid-001');
    const payload = {
        match: {
            _id: 'mock-match-1',
            sessionId,
            gameType: 'bedwars-remake',
            mapName: 'mock_map',
            gameMode: 'normal',
            startTime: nowIso(),
            endTime: nowIso(),
            totalPlayers: 2,
            replayId: '99999',
            roomType: 'CUSTOM',
            roomOwner: 'mock_owner',
        },
        players: [
            {
                _id: 'mock-p1',
                sessionId,
                ecId: MOCK_PLAYER.ecid,
                playerAlias: MOCK_PLAYER.name,
                winTeam: true,
                rank: 0,
                kills: 1,
                deaths: 0,
            },
        ],
        log: [
            {
                time: nowIso(),
                events: [{ chat: { ecId: MOCK_PLAYER.ecid, message: '[mock] message' } }],
            },
        ],
    };
    res.json(ok({ data: payload }));
});

app.get('/ec/gamelog/players', (req, res) => {
    const current = toInt(req.query.current, 1);
    const pageSize = toInt(req.query.pageSize, 20);
    const data = [
        {
            _id: 'mock-pl-1',
            sessionId: 'mock-session-uuid-001',
            ecId: MOCK_PLAYER.ecid,
            playerAlias: MOCK_PLAYER.name,
        },
    ];
    res.json(ok({ data, pagination: { total: 1, current, pageSize } }));
});

app.get('/ec/gamelog/pit/sessions', (req, res) => {
    const current = toInt(req.query.current, 1);
    const pageSize = toInt(req.query.pageSize, 20);
    res.json(ok({ data: [], pagination: { total: 0, current, pageSize } }));
});

app.get('/ec/gamelog/pit/session-details', (req, res) => {
    const id = String(req.query.id || 'mock-pit-id');
    res.json(
        ok({
            data: { session: { _id: id, serverName: 'pit', playerAlias: 'mock_player' }, log: [] },
        })
    );
});

app.get('/ec/ban', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const inMock = EC_DETAIL_MOCKS.some(p => p.ecid === ecid);
    const data = inMock
        ? [
              {
                  logid: 90001,
                  type: 'UNBAN',
                  target: ecid,
                  source: 'TID_MOCK',
                  hours: 0,
                  time: nowIso(),
                  banuntil: '',
                  reasontype: '解封操作',
                  reason: 'mock',
              },
              {
                  logid: 90002,
                  type: 'HACK',
                  target: ecid,
                  source: 'WACAuto',
                  hours: 168,
                  time: nowIso(),
                  banuntil: nowIso(),
                  reasontype: '',
                  reason: '（反作弊系统）mock',
              },
          ]
        : [];
    res.json(ok({ data }));
});

app.get('/ec/gift-send-stats', (_req, res) => {
    res.json(ok({ total: 0, today: 0 }));
});

app.get('/ec/bind', (req, res) => {
    const code = String(req.query.code || '');
    res.json(ok({ message: '绑定成功(mock)', code, ecid: MOCK_PLAYER.ecid }));
});

app.get('/ec/gift', (_req, res) => {
    res.json(ok({ v1: 1, v2: 1, v3: 0, v4: 0, canGiftUnexpired: true }));
});

app.post('/ec/gift', (_req, res) => {
    res.json(ok({ message: '赠送成功(mock)' }));
});

app.get('/public/sgmatchscore', (_req, res) => {
    res.json(
        ok({
            data: [
                {
                    time: String(Math.floor(Date.now() / 1000)),
                    uuid: 'mock-match-1',
                    type: 'SG',
                    mapName: 'MockMap',
                    playerCount: 8,
                    maxPlayerCount: 16,
                    scoreboard: [
                        {
                            player: 'player-a',
                            name: 'MockA',
                            kills: 4,
                            killScore: 40,
                            survivalScore: 60,
                            totalScore: 100,
                            winTeam: true,
                            playersRemainWhenDeath: -1,
                        },
                        {
                            player: 'player-b',
                            name: 'MockB',
                            kills: 2,
                            killScore: 20,
                            survivalScore: 30,
                            totalScore: 50,
                            winTeam: false,
                            playersRemainWhenDeath: 2,
                        },
                    ],
                },
            ],
        })
    );
});

// ---------------------------- 工单相关 ----------------------------

app.get('/ticket/list', (req, res) => {
    const scope = String(req.query.scope || 'all');
    const activeStatuses = new Set(['O', 'W', 'C', 'U']);
    const tickets =
        scope === 'active'
            ? state.tickets.filter(ticket => activeStatuses.has(ticket.status))
            : state.tickets;
    const list = tickets.map(toMockPlayerTicketListItem);
    const hasPagination = req.query.page != null || req.query.pageSize != null;
    if (!hasPagination) {
        res.json(list);
        return;
    }
    const page = Math.max(1, toInt(req.query.page, 1));
    const pageSize = Math.min(50, Math.max(1, toInt(req.query.pageSize, 10)));
    const start = (page - 1) * pageSize;
    res.json({
        list: list.slice(start, start + pageSize),
        total: list.length,
        page,
        pageSize,
        hasMore: start + pageSize < list.length,
    });
});

app.get('/ticket/count', (_req, res) => {
    res.json(
        ok({
            count_waiting_total: 4,
            count_waiting_unassigned: 2,
            count_waiting_assigned: 2,
            count_waiting_senior_unassigned: 1,
            count_waiting_entrust: state.entrusts.filter(item => item.status === '0').length,
            next_tid_vip: 1005,
            next_tid_normal: 1006,
            count_waiting_my: {
                my: 1,
                unassigned: 2,
                upgrade: 0,
            },
        })
    );
});

app.get('/ticket/media/count', (_req, res) => {
    res.json(
        ok({
            count_waiting_audit: 1,
            count_waiting_monthly: 1,
            count_waiting_update: 0,
            count_waiting_event: 0,
            count_waiting_my: {
                my: 1,
                unassigned: 1,
                upgrade: 0,
            },
        })
    );
});

app.get('/ticket/chooseList', (req, res) => {
    const type = String(req.query.type || 'game');
    if (type === 'game') {
        res.json([
            { id: MOCK_PLAYER.ecid, display: `${MOCK_PLAYER.name} (${MOCK_PLAYER.ecid})` },
            { id: 'EC20001', display: 'SecondMock (EC20001)' },
        ]);
        return;
    }
    res.json([]);
});

app.get('/ticket/detail', (req, res) => {
    const tid = toInt(req.query.tid, 1001);
    const ticket = findTicketByTid(tid);
    if (ticket) {
        const detail = clone(ticket);
        detail.related_report_warnings = buildRelatedReportWarnings(detail);
        res.json(
            isMockAdminRequest(req.headers, FRONTEND_ADMIN_URL)
                ? toMockTicketForAdmin(detail)
                : toMockTicketForPlayer(detail)
        );
        return;
    }
    const detail = buildTicket(tid, 'OT', `工单 #${tid}`, 'W');
    res.json(
        isMockAdminRequest(req.headers, FRONTEND_ADMIN_URL)
            ? toMockTicketForAdmin(detail)
            : toMockTicketForPlayer(detail)
    );
});

app.get('/ticket/detail/updates', (req, res) => {
    const tid = toInt(req.query.tid, 1001);
    const afterId = toInt(req.query.afterId, 0);
    const ticket = findTicketByTid(tid) || buildTicket(tid, 'OT', `工单 #${tid}`, 'W');
    const details = Array.isArray(ticket.details)
        ? ticket.details.filter(detail => Number(detail.id) > afterId)
        : [];
    const visibleTicket = isMockAdminRequest(req.headers, FRONTEND_ADMIN_URL)
        ? toMockTicketForAdmin({ details })
        : toMockTicketForPlayer({ details });
    const latestDetailId = Math.max(
        afterId,
        ...details.map(detail => Number(detail.id) || 0),
        ...(Array.isArray(ticket.details) ? ticket.details.map(d => Number(d.id) || 0) : [0])
    );
    res.json(
        ok({
            status: ticket.status,
            complete_time: ticket.complete_time,
            details: visibleTicket.details,
            latestDetailId,
        })
    );
});

app.get('/ticket-rating/tickets/:tid', (req, res) => {
    const tid = toInt(req.params.tid);
    res.json(ok({ rating: clone(state.ticketRatings[tid] || null) }));
});

app.get('/ticket-rating/admin/tickets/:tid', (req, res) => {
    const tid = toInt(req.params.tid);
    res.json(ok({ rating: clone(state.ticketRatings[tid] || null) }));
});

app.post('/ticket-rating/tickets/:tid', (req, res) => {
    const tid = toInt(req.params.tid);
    const ticket = findTicketByTid(tid);
    if (!ticket || !['P', 'R', 'A', 'B'].includes(ticket.status)) {
        res.status(400).json({ EPF_code: 4007, EPF_description: '工单结束后才能评分' });
        return;
    }
    if (state.ticketRatings[tid]) {
        res.status(400).json({ EPF_code: 4007, EPF_description: '该工单已经评分' });
        return;
    }
    const rating = {
        id: tid,
        tid,
        advisorUid: String(ticket.advisor_uid),
        score: toInt(req.body?.score),
        comment: String(req.body?.comment || '').trim() || null,
        ratedAt: nowIso(),
    };
    state.ticketRatings[tid] = rating;
    res.status(201).json(ok({ rating: clone(rating) }));
});

const normalizeMockExcludeTypes = value =>
    Array.from(
        new Set(
            (Array.isArray(value) ? value : String(value || '').split(','))
                .map(type => String(type).trim())
                .filter(Boolean)
        )
    ).sort();

const buildMockWorkloadSummary = (start, end, excludeTypes) => {
    const summaries = new Map<string, any>();
    for (const ticket of state.tickets.filter(item => {
        const completeTime = String((item as any).complete_time || '');
        return (
            completeTime >= start &&
            completeTime <= end &&
            ['P', 'R', 'A', 'B', 'D'].includes(item.status) &&
            !excludeTypes.includes(item.type)
        );
    })) {
        const advisorUid = String(ticket.advisor_uid);
        const summary = summaries.get(advisorUid) || {
            advisor_uid: advisorUid,
            ticket_count: 0,
            workload_record_count: 0,
            workload_types: [],
        };
        summary.ticket_count += 1;
        const record = state.ticketWorkloads[ticket.tid];
        if (record) {
            summary.workload_record_count += 1;
        }
        const workloadItems = [
            ...getMockAutomaticWorkloadCodes(ticket).map(code => ({ code, source: 'AUTO' })),
            ...(record?.items || []).map(item => ({ code: item.code, source: 'MANUAL' })),
        ];
        for (const workload of workloadItems) {
            const definition = MOCK_WORKLOAD_ITEMS.find(item => item.code === workload.code);
            if (!definition) continue;
            const existing = summary.workload_types.find(item => item.type === workload.code);
            if (existing) {
                existing.count += 1;
            } else {
                summary.workload_types.push({
                    type: workload.code,
                    label: definition.label,
                    count: 1,
                    source: workload.source,
                });
            }
        }
        summaries.set(advisorUid, summary);
    }
    return Array.from(summaries.values());
};

const isMockTicketSettled = ticket =>
    Boolean(
        ticket &&
        state.workloadSettlements.some(
            settlement =>
                ticket.complete_time >= settlement.start &&
                ticket.complete_time <= settlement.end &&
                !settlement.excludeTypes.includes(ticket.type)
        )
    );

app.get('/api/external/tickets/count-by-advisor', (req, res) => {
    const start = String(req.query.start || '');
    const end = String(req.query.end || '');
    const excludeTypes = normalizeMockExcludeTypes(req.query.excludeTypes);
    const exactSettlement = state.workloadSettlements.find(
        settlement =>
            settlement.start === start &&
            settlement.end === end &&
            JSON.stringify(settlement.excludeTypes) === JSON.stringify(excludeTypes)
    );
    if (String(req.query.output || 'ticket_count') === 'workload') {
        if (exactSettlement) {
            res.json(ok({ output_type: 'workload', data: clone(exactSettlement.data) }));
            return;
        }
        res.json(
            ok({
                output_type: 'workload',
                data: buildMockWorkloadSummary(start, end, excludeTypes),
            })
        );
        return;
    }
    res.json(
        ok({
            output_type: 'ticket_count',
            data: buildMockWorkloadSummary(start, end, excludeTypes).map(item => ({
                advisor_uid: item.advisor_uid,
                count: item.ticket_count,
            })),
        })
    );
});

app.post('/api/external/tickets/workload-settlements', (req, res) => {
    const start = String(req.body?.start || '');
    const end = String(req.body?.end || '');
    const excludeTypes = normalizeMockExcludeTypes(req.body?.excludeTypes);
    const exactSettlement = state.workloadSettlements.find(
        settlement =>
            settlement.start === start &&
            settlement.end === end &&
            JSON.stringify(settlement.excludeTypes) === JSON.stringify(excludeTypes)
    );
    if (exactSettlement) {
        res.status(201).json(ok({ settlement: clone(exactSettlement) }));
        return;
    }
    if (
        state.workloadSettlements.some(
            settlement => settlement.start <= end && settlement.end >= start
        )
    ) {
        res.status(400).json({ EPF_code: 4007, EPF_description: '该结算周期与已有结算周期重叠' });
        return;
    }
    const settlement = {
        id: state.workloadSettlements.length + 1,
        start,
        end,
        excludeTypes,
        lockedByApiKeyId: 'mock-hr-key',
        lockedAt: nowIso(),
        data: buildMockWorkloadSummary(start, end, excludeTypes),
    };
    state.workloadSettlements.push(settlement);
    res.status(201).json(ok({ settlement: clone(settlement) }));
});

app.get('/ticket-workload/items', (_req, res) => {
    res.json(ok({ items: clone(MOCK_WORKLOAD_ITEMS) }));
});

app.get('/ticket-workload/tickets/:tid', (req, res) => {
    const tid = toInt(req.params.tid);
    const ticket = findTicketByTid(tid);
    const locked = isMockTicketSettled(ticket);
    res.json(
        ok({
            record: state.ticketWorkloads[tid]
                ? clone({ ...state.ticketWorkloads[tid], locked })
                : null,
            automaticItemCodes: getMockAutomaticWorkloadCodes(ticket),
            locked,
        })
    );
});

app.put('/ticket-workload/tickets/:tid', (req, res) => {
    const tid = toInt(req.params.tid);
    const ticket = findTicketByTid(tid);
    if (!ticket) {
        res.status(404).json({ EPF_code: 8005, EPF_description: '工单不存在' });
        return;
    }
    if (isMockTicketSettled(ticket)) {
        res.status(403).json({
            EPF_code: 4003,
            EPF_description: '该工单已进入结算，工作量记录不能再修改',
        });
        return;
    }
    const selectedCodes = Array.isArray(req.body?.itemCodes) ? req.body.itemCodes.map(String) : [];
    const automaticCodes = selectedCodes.filter(code =>
        MOCK_WORKLOAD_ITEMS.some(item => item.code === code && item.captureMode === 'AUTO')
    );
    if (automaticCodes.length > 0) {
        res.status(400).json({
            EPF_code: 4007,
            EPF_description: `自动统计项目不能手动提交: ${automaticCodes.join(', ')}`,
        });
        return;
    }
    const selectedItems = MOCK_WORKLOAD_ITEMS.filter(
        item => item.captureMode === 'MANUAL' && selectedCodes.includes(item.code)
    );
    const timestamp = nowIso();
    const record = {
        id: tid,
        tid,
        advisorUid: String(ticket.advisor_uid),
        note: String(req.body?.note || '').trim() || null,
        items: selectedItems,
        recordedAt: state.ticketWorkloads[tid]?.recordedAt || timestamp,
        updatedAt: timestamp,
        locked: false,
    };
    state.ticketWorkloads[tid] = record;
    res.json(
        ok({
            record: clone(record),
            automaticItemCodes: getMockAutomaticWorkloadCodes(ticket),
            locked: false,
        })
    );
});

app.post('/ticket/new', (req, res) => {
    const type = String(req.body?.type || 'OT');
    const account = String(req.body?.account || '').trim();

    if (type === 'AP' && !isAdminRecruitmentAgeEligible(req.body?.recruitmentBirthDate)) {
        res.status(400).json({
            EPF_code: 4007,
            EPF_description: '招新申请人必须年满 16 周岁',
        });
        return;
    }

    if (type === 'JY' && !account) {
        res.json({ EPF_code: 2001, message: '策划信箱工单必须选择一个已绑定的 ECID' });
        return;
    }

    const fallbackTitle = String(req.body?.title || '新建工单(mock)');
    const title =
        type === 'RP'
            ? `${String(req.body?.gameMode || '未知模式')} ${String(req.body?.target || '')}`.trim()
            : fallbackTitle;
    const details = String(req.body?.details || '');
    const files = Array.isArray(req.body?.files) ? req.body.files : [];
    const newTid = Math.max(...state.tickets.map(ticket => ticket.tid)) + 1;
    const newTicket = buildTicket(newTid, type, title, 'O');
    newTicket.initiator = account || newTicket.initiator;
    newTicket.details = [
        {
            id: Date.now() % 100000,
            tid: newTid,
            displayTitle: '玩家',
            action: 'R',
            operator: MOCK_USER.openid,
            content: details,
            contentHtml: `<p>${details}</p>`,
            contentHtmlUser: `<p>${details}</p>`,
            attachments: files,
            ip: '127.0.0.1',
            create_time: new Date().toISOString(),
            isOfficial: false,
        },
    ];
    state.tickets.unshift(newTicket);
    res.json(ok({ tid: newTid, ticket: newTicket }));
});

app.post('/ticket/action', (_req, res) => {
    res.json(ok({ detail_id: Date.now() % 100000, message: '工单操作成功(mock)' }));
});

app.post('/ticket/admin', (_req, res) => {
    res.json(ok({ detail_id: Date.now() % 100000, message: '管理员操作成功(mock)' }));
});

app.post('/ticket/admin/mark-special-channel-abuse', (req, res) => {
    const tid = toInt(req.body?.tid);
    const ticket = findTicketByTid(tid);
    const openid = String(ticket?.creator_openid || MOCK_USER.openid);
    if (!state.frozenOpenids.includes(openid)) state.frozenOpenids.push(openid);
    const notes = state.openidNotes[openid] || [];
    notes.unshift({
        note_id: Date.now(),
        openid,
        note_scope: 'openid',
        note: '滥用通道，可拒绝服务',
        create_time: nowText(),
    });
    state.openidNotes[openid] = notes;
    res.json(ok({ openid, message: '已标记为滥用通道(mock)' }));
});

app.get('/ticket/admin', (_req, res) => {
    res.json(ok({ message: '管理员操作成功(mock)' }));
});

app.get('/ticket/aiReply', (req, res) => {
    const stream = String(req.query.stream || 'false') === 'true';
    const tid = toInt(req.query.tid, 1001);
    const prompt = String(req.query.prompt || '').trim();

    if (!stream) {
        res.json(
            ok({
                reply: `这是工单 #${tid} 的 AI mock 回复。${prompt ? `\n附加提示：${prompt}` : ''}`,
            })
        );
        return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
    }

    const thoughtPayload = {
        output: {
            thoughts: [
                {
                    response: JSON.stringify({
                        nodeName: '意图分析',
                        nodeStatus: 'success',
                        nodeType: 'thinking',
                        nodeExecTime: '15ms',
                        output: '已完成工单上下文分析。',
                    }),
                },
            ],
        },
    };

    const finalPayload = {
        output: {
            text: JSON.stringify({
                output: `这是工单 #${tid} 的 AI mock 回复。${prompt ? `\n附加提示：${prompt}` : ''}`,
            }),
            finish_reason: 'stop',
        },
    };

    res.write(`data: ${JSON.stringify(thoughtPayload)}\n\n`);
    res.write(`data: ${JSON.stringify(finalPayload)}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
});

app.get('/ticket/adminMy', (_req, res) => {
    const notMediaTickets = state.tickets.filter(
        ticket => !['MM', 'AB', 'MU', 'ME'].includes(ticket.type)
    );
    res.json(
        ok({
            inProgress: notMediaTickets.filter(ticket => ['O', 'W', 'X'].includes(ticket.status)),
            done: notMediaTickets.filter(ticket => ['P', 'R', 'D'].includes(ticket.status)),
        })
    );
});

app.get('/ticket/media/adminMy', (_req, res) => {
    const mediaTickets = state.tickets.filter(ticket =>
        ['MM', 'AB', 'MU', 'ME'].includes(ticket.type)
    );
    res.json(
        ok({
            inProgress: mediaTickets.filter(ticket => ['O', 'W', 'X'].includes(ticket.status)),
            done: mediaTickets.filter(ticket => ['P', 'R', 'D'].includes(ticket.status)),
        })
    );
});

app.get('/ticket/query', (req, res) => {
    const page = toInt(req.query.page, 1);
    const pageSize = toInt(req.query.pageSize, 20);
    const start = (page - 1) * pageSize;
    const result = state.tickets.slice(start, start + pageSize);
    res.json(
        ok({
            result,
            total: state.tickets.length,
            hasMore: start + pageSize < state.tickets.length,
        })
    );
});

app.get('/ticket/query/media', (req, res) => {
    const page = toInt(req.query.page, 1);
    const pageSize = toInt(req.query.pageSize, 20);
    const mediaTickets = state.tickets.filter(ticket =>
        ['MM', 'AB', 'MU', 'ME'].includes(ticket.type)
    );
    const start = (page - 1) * pageSize;
    const result = mediaTickets.slice(start, start + pageSize);
    res.json(
        ok({
            result,
            total: mediaTickets.length,
            hasMore: start + pageSize < mediaTickets.length,
        })
    );
});

app.get('/ticket/assign', (req, res) => {
    const type = String(req.query.type || 'my');
    if (type === 'my' || type === 'myMedia') {
        res.json(ok({ tid: state.tickets[0]?.tid || 1001, status: 1 }));
        return;
    }
    res.json(ok({ tid: state.tickets[1]?.tid || 1002, status: 1 }));
});

app.get('/ticket/drop', (_req, res) => {
    res.json(ok({ message: '已放弃当前工单(mock)' }));
});

app.post('/ticket/jyRematch', (_req, res) => {
    res.json(ok({ message: '已触发重匹配(mock)' }));
});

app.post('/ticket/ecidTicket', (_req, res) => {
    res.json(ok({ message: 'ECID 工单已创建(mock)' }));
});

app.post('/ticket/media/monthly', (_req, res) => {
    res.json(ok({ message: '月审工单提交成功(mock)' }));
});

app.post('/ticket/listByOpenId', (req, res) => {
    const openid = String(req.body?.openid || MOCK_USER.openid);
    const list = state.tickets.map(ticket => ({ ...ticket, creator_openid: openid }));
    res.json(clone(list));
});

app.post('/ticket/listByOpenIdAndType', (req, res) => {
    const type = String(req.body?.type || 'AG');
    const list = state.tickets.filter(ticket => ticket.type === type);
    res.json(clone(list));
});

app.get('/ticket/today-stats', (_req, res) => {
    res.json(
        ok({
            total: 12,
            byType: { AG: 5, RP: 3, SP: 2, MM: 2 },
            hourly: Array.from({ length: 24 }, (_, index) => (index % 5 === 0 ? 1 : 0)),
            auto_closed: 2,
            in_game_submitted: 7,
        })
    );
});

app.get('/ticket/today-stats/hour', (_req, res) => {
    res.json(
        ok({
            hours: Array.from({ length: 24 }, (_, index) => ({ hour: index, count: index % 3 })),
        })
    );
});

app.get('/ticket/process-time-stats', (_req, res) => {
    res.json(
        ok({
            avgFirstReplyMinutes: 12,
            avgCloseMinutes: 78,
            p90CloseMinutes: 210,
        })
    );
});

app.get('/ticket/adminRecruitmentTime', (_req, res) => {
    res.json(ok({ canRecruit: true, start: '09:00', end: '23:00' }));
});

app.post('/ticket/generate-share-token', (req, res) => {
    const tid = toInt(req.body?.tid, 1001);
    const token = 'mocktoken';
    const baseUrl = process.env.MOCK_FRONTEND_USER_URL || 'http://localhost:9101';
    const url = `${baseUrl.replace(/\/$/, '')}/tksnapshot/${tid}?token=${token}`;
    res.json(ok({ token, url }));
});

// ---------------------------- 媒体相关 ----------------------------

app.get('/media/list', (_req, res) => {
    res.json(
        ok({
            is_media_member: true,
            media_group: MOCK_MEDIA_USER.status,
            media_expiry: '2099-12-31 23:59:59',
            media: clone(MOCK_MEDIA_USER),
        })
    );
});

app.get('/media/info', (_req, res) => {
    res.json(
        ok({
            is_media_member: true,
            media_group: MOCK_MEDIA_USER.status,
            media_expiry: '2099-12-31 23:59:59',
            result: clone(MOCK_MEDIA_USER),
            valid: clone(MOCK_MEDIA_USER),
        })
    );
});

app.get('/media/listAdmin', (_req, res) => {
    res.json([
        clone(MOCK_MEDIA_USER),
        {
            ...clone(MOCK_MEDIA_USER),
            id: 2,
            openID: 'mock_openid_20001',
            ECID: 'EC20001',
            status: '2',
            mpa: 'D',
            EBalance: 320,
            link: 'https://www.douyin.com/user/mock20001',
        },
    ]);
});

app.get('/media/detail', (req, res) => {
    const openid = String(req.query.openid || MOCK_USER.openid);
    res.json(
        ok({
            ...clone(MOCK_MEDIA_USER),
            openID: openid,
            tickets: {
                key: [],
                regular: clone(state.tickets.slice(0, 2)),
            },
        })
    );
});

app.post('/media/getgroup', (_req, res) => {
    res.json(
        ok({
            shopgroup1: '创作者交流群 1',
            shopgrouplink1: 'https://qm.qq.com/mock-group-1',
            shopgroup2: '创作者交流群 2',
            shopgrouplink2: 'https://qm.qq.com/mock-group-2',
            status3group: '卓越创作者群',
            status3grouplink: 'https://qm.qq.com/mock-group-3',
        })
    );
});

app.post('/media/applyBind', (_req, res) => {
    res.json(ok({ message: '媒体申请已提交(mock)' }));
});

app.post('/media/update', (_req, res) => {
    res.json(ok({ message: '媒体信息更新成功(mock)' }));
});

app.post('/media/updateECID', (_req, res) => {
    res.json(ok({ message: '媒体 ECID 更新成功(mock)' }));
});

app.get('/media/getMediaInfoByOpenId', (req, res) => {
    const openid = String(req.query.openId || req.query.openid || MOCK_USER.openid);
    const result = { ...clone(MOCK_MEDIA_USER), openID: openid };
    res.json(ok({ result }));
});

app.get('/media/getMediaInfo', (_req, res) => {
    res.json(ok(clone(MOCK_MEDIA_USER)));
});

app.post('/media/giveEpoints', (_req, res) => {
    res.json(ok({ message: 'E 点发放成功(mock)' }));
});

app.post('/media/giveMonthlyGift', (_req, res) => {
    res.json(ok({ message: '月度礼包发放成功(mock)' }));
});

app.get('/media/epoints/logs', (req, res) => {
    const page = toInt(req.query.page, 1);
    const pageSize = toInt(req.query.pageSize, 10);
    const start = (page - 1) * pageSize;
    const list = state.mediaEpointLogs.slice(start, start + pageSize);
    res.json(
        ok({
            data: {
                list,
                total: state.mediaEpointLogs.length,
                page,
                pageSize,
            },
        })
    );
});

// ---------------------------- 商品相关 ----------------------------

type ShopSpinPreview = {
    remaining_chances?: number;
    shared_today?: number;
    daily_share_limit?: number;
    chance_per_share?: number;
    rewards?: unknown[];
};

type ShopLotteryConfig = {
    draw_at?: string;
    drawn_at?: string;
    winner_count?: number;
    winners?: unknown[];
};

type ShopProduct = {
    id: number;
    title: string;
    json: string;
    price: number;
    detail: string;
    total_limit: number;
    monthly_limit: number;
    global_limit: number;
    permanent_limit: number;
    is_vip: number;
    is_hidden: number;
    sales_monthly: number;
    limit_sales: number;
    current_month_sales: number;
    sales: number;
    base_price: number;
    extra_config: {
        product_mode?: string;
        shop_scope?: string;
        lottery?: ShopLotteryConfig;
        spin_lottery?: {
            chance_per_share?: number;
            daily_share_limit?: number;
            rewards?: Array<{
                id?: string;
                label?: string;
                category?: string;
                idItem?: string;
                data?: number;
                probability?: number;
            }>;
        } | null;
        [key: string]: unknown;
    } | null;
    spin_preview?: ShopSpinPreview;
};

const getShopScope = (product: ShopProduct) =>
    product.extra_config?.shop_scope === 'feedback_draw' ? 'feedback_draw' : 'creator';

const filterShopProductsByScope = (scope: string) =>
    shopProducts.filter(product => getShopScope(product) === scope);

let mockFeedbackDrawChances = 1;

const withFeedbackDrawPreview = (product: ShopProduct): ShopProduct => ({
    ...product,
    spin_preview: {
        remaining_chances: mockFeedbackDrawChances,
        shared_today: 0,
        daily_share_limit: Number(product.extra_config?.spin_lottery?.daily_share_limit || 1),
        chance_per_share: Number(product.extra_config?.spin_lottery?.chance_per_share || 1),
        rewards: clone(product.extra_config?.spin_lottery?.rewards || []),
    },
});

const shopProducts: ShopProduct[] = [
    {
        id: 101,
        title: '称号：开源先锋',
        json: '[{"category":"prefix","idItem":"open_source","data":1}]',
        price: 30,
        detail: '用于展示开源参与者身份。',
        total_limit: 0,
        monthly_limit: 5,
        global_limit: 20,
        permanent_limit: 0,
        is_vip: 0,
        is_hidden: 0,
        sales_monthly: 2,
        limit_sales: 1,
        current_month_sales: 1,
        sales: 12,
        base_price: 30,
        extra_config: null,
    },
    {
        id: 102,
        title: '外观：星辰斗篷',
        json: '[{"category":"ornament","idItem":"star_cape","data":1}]',
        price: 88,
        detail: '限定外观，支持商城演示。',
        total_limit: 50,
        monthly_limit: 2,
        global_limit: 3,
        permanent_limit: 50,
        is_vip: 1,
        is_hidden: 0,
        sales_monthly: 8,
        limit_sales: 0,
        current_month_sales: 0,
        sales: 20,
        base_price: 88,
        extra_config: {
            product_mode: 'lottery',
            shop_scope: 'creator',
            lottery: {
                draw_at: '2026-04-15T12:00:00.000Z',
                winner_count: 2,
            },
        },
    },
    {
        id: 103,
        title: '土豆种子抽卡：惊喜补给',
        json: '[{"category":"prefix","idItem":"open_source","data":1}]',
        price: 20,
        detail: '使用反馈中心土豆种子抽取创作者商城奖励。',
        total_limit: 0,
        monthly_limit: 0,
        global_limit: 0,
        permanent_limit: 0,
        is_vip: 0,
        is_hidden: 0,
        sales_monthly: 0,
        limit_sales: 0,
        current_month_sales: 0,
        sales: 0,
        base_price: 20,
        extra_config: {
            product_mode: 'spin_lottery',
            shop_scope: 'feedback_draw',
            spin_lottery: {
                chance_per_share: 1,
                daily_share_limit: 1,
                rewards: [
                    {
                        id: 'prefix:open_source:1',
                        label: '称号：开源先锋',
                        category: 'prefix',
                        idItem: 'open_source',
                        data: 1,
                        probability: 100,
                    },
                ],
            },
        },
    },
];

app.get('/item/search', (req, res) => {
    const keyword = String(req.query.keyword || '')
        .trim()
        .toLowerCase();
    const creatorProducts = filterShopProductsByScope('creator');
    const data = keyword
        ? creatorProducts.filter(item => item.title.toLowerCase().includes(keyword))
        : creatorProducts;
    res.json(ok({ data: clone(data) }));
});

app.get('/item/searchById', (req, res) => {
    const id = toInt(req.query.id, 101);
    const creatorProducts = filterShopProductsByScope('creator');
    const found = creatorProducts.find(item => item.id === id) || creatorProducts[0];
    res.json(ok({ data: clone(found) }));
});

app.get('/item/feedback-draw/search', (_req, res) => {
    const data = filterShopProductsByScope('feedback_draw').filter(
        item =>
            Number(item.is_hidden || 0) !== 1 && item.extra_config?.product_mode === 'spin_lottery'
    );
    res.json(ok({ data: clone(data.map(withFeedbackDrawPreview)) }));
});

app.get('/item/feedback-draw/searchById', (req, res) => {
    const id = toInt(req.query.id, 103);
    const found = filterShopProductsByScope('feedback_draw').find(item => item.id === id) || null;
    const data = found ? withFeedbackDrawPreview(found) : null;
    res.json(ok({ data: clone(data) }));
});

app.post('/item/feedback-draw/:ID/share', (_req, res) => {
    mockFeedbackDrawChances += 1;
    res.json(ok({ data: { remainingChances: mockFeedbackDrawChances } }));
});

app.post('/item/feedback-draw/:ID/draw', (req, res) => {
    const id = toInt(req.params.ID, 103);
    const product = filterShopProductsByScope('feedback_draw').find(item => item.id === id);
    const rewards = product?.extra_config?.spin_lottery?.rewards || [];
    const reward = rewards[0] || null;
    mockFeedbackDrawChances = Math.max(0, mockFeedbackDrawChances - 1);
    res.json(
        ok({
            data: {
                reward,
                seedBalance: 100,
                remainingChances: mockFeedbackDrawChances,
                ecid: MOCK_PLAYER.ecid,
            },
        })
    );
});

app.post('/item/purchase', (req, res) => {
    const itemId = toInt(req.body?.itemId, 101);
    const quantity = toInt(req.body?.quantity, 1);
    const product = shopProducts.find(item => item.id === itemId) || shopProducts[0];
    res.json(
        ok({
            orderId: `mock-order-${Date.now()}`,
            itemId,
            quantity,
            total: quantity * Number(product.price || 0),
        })
    );
});

app.post('/item/spin/:ID/share', (req, res) => {
    const itemId = toInt(req.params.ID, 101);
    const product = shopProducts.find(item => item.id === itemId) || shopProducts[0];
    const current = Number(product?.spin_preview?.remaining_chances || 0);
    if (product) {
        product.spin_preview = {
            ...(product.spin_preview || {}),
            remaining_chances: current + 1,
            shared_today: Number(product.spin_preview?.shared_today || 0) + 1,
            daily_share_limit: Number(product.spin_preview?.daily_share_limit || 1),
            chance_per_share: Number(product.spin_preview?.chance_per_share || 1),
            rewards: clone(product.spin_preview?.rewards || []),
        };
    }
    res.json(ok({ data: { remainingChances: current + 1 } }));
});

app.post('/item/spin/:ID/draw', (req, res) => {
    const itemId = toInt(req.params.ID, 101);
    const product = shopProducts.find(item => item.id === itemId) || shopProducts[0];
    const rewards = clone(product?.spin_preview?.rewards || []);
    const reward = rewards[0] || null;
    const current = Number(product?.spin_preview?.remaining_chances || 1);
    if (product) {
        product.spin_preview = {
            ...(product.spin_preview || {}),
            remaining_chances: Math.max(0, current - 1),
            shared_today: Number(product.spin_preview?.shared_today || 0),
            daily_share_limit: Number(product.spin_preview?.daily_share_limit || 1),
            chance_per_share: Number(product.spin_preview?.chance_per_share || 1),
            rewards,
        };
    }
    res.json(ok({ data: { reward, remainingChances: Math.max(0, current - 1) } }));
});

app.get('/item/purchase-logs/my', (req, res) => {
    const page = toInt(req.query.page, 1);
    const pageSize = toInt(req.query.pageSize, 10);
    const list = [
        {
            id: 1,
            item_id: 101,
            ecid: MOCK_PLAYER.ecid,
            item_title: '称号：开源先锋',
            quantity: 1,
            total_price: 30,
            product_mode: 'normal',
            created_at: nowIso(),
        },
        {
            id: 2,
            item_id: 102,
            ecid: MOCK_PLAYER.ecid,
            item_title: '外观：星辰斗篷',
            quantity: 1,
            total_price: 88,
            product_mode: 'lottery',
            lottery_status: 'pending',
            lottery_result: null,
            created_at: nowIso(),
        },
        {
            id: 3,
            item_id: 103,
            ecid: MOCK_PLAYER.ecid,
            item_title: '抽奖：春日礼盒',
            quantity: 1,
            total_price: 20,
            product_mode: 'lottery',
            lottery_status: 'drawn',
            lottery_result: 'won',
            created_at: nowIso(),
        },
    ];
    res.json(
        ok({
            data: {
                list,
                total: list.length,
                page,
                pageSize,
            },
        })
    );
});

app.get('/item/manager/stats/weekly', (_req, res) => {
    res.json(
        ok({
            totalPurchases: 12,
            totalEBalanceSpent: 520,
            topItem: {
                itemId: 101,
                quantity: 8,
                totalSpent: 240,
                title: '称号：开源先锋',
            },
        })
    );
});

app.get('/item/manager/search', (req, res) => {
    const keyword = String(req.query.keyword || '')
        .trim()
        .toLowerCase();
    const scope = String(req.query.scope || '') === 'feedback_draw' ? 'feedback_draw' : 'creator';
    const scopedProducts = filterShopProductsByScope(scope);
    const data = keyword
        ? scopedProducts.filter(item => item.title.toLowerCase().includes(keyword))
        : scopedProducts;
    res.json(ok({ data: clone(data) }));
});

app.post('/item/lottery/:ID/draw', (req, res) => {
    const id = toInt(req.params.ID, 0);
    const item = shopProducts.find(product => product.id === id);
    if (!item) {
        res.json(ok({ data: { winners: [] } }));
        return;
    }
    const winners = [
        {
            openid: 'mock-openid-1',
            quantity: 2,
            wonAt: nowIso(),
        },
    ];
    item.extra_config = {
        ...(item.extra_config || {}),
        lottery: {
            ...(item.extra_config?.lottery || {}),
            drawn_at: nowIso(),
            winners,
        },
    };
    item.is_hidden = 1;
    res.json(ok({ data: { winners } }));
});

app.post('/item/addItem', (req, res) => {
    const payload = req.body || {};
    const newId = Math.max(...shopProducts.map(item => item.id)) + 1;
    shopProducts.push({
        id: newId,
        title: String(payload.title || `新商品-${newId}`),
        json: String(payload.json || '[]'),
        price: Number(payload.price || 1),
        detail: String(payload.detail || 'mock 新商品'),
        total_limit: Number(payload.total_limit || 0),
        monthly_limit: Number(payload.monthly_limit || 0),
        global_limit: Number(payload.global_limit || 0),
        permanent_limit: Number(payload.permanent_limit || 0),
        is_vip: Number(payload.is_vip || 0),
        is_hidden: Number(payload.is_hidden || 0),
        sales_monthly: 0,
        limit_sales: 0,
        current_month_sales: 0,
        sales: 0,
        base_price: Number(payload.price || 1),
        extra_config: payload.extra_config || null,
    });
    res.json(ok({ id: newId }));
});

app.put('/item/update/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    const idx = shopProducts.findIndex(item => item.id === id);
    if (idx >= 0) {
        shopProducts[idx] = { ...shopProducts[idx], ...req.body, id };
    }
    res.json(ok({ id }));
});

app.post('/item/update/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    const idx = shopProducts.findIndex(item => item.id === id);
    if (idx >= 0) {
        shopProducts[idx] = { ...shopProducts[idx], ...req.body, id };
    }
    res.json(ok({ id }));
});

app.delete('/item/delete', (req, res) => {
    const id = toInt(req.query.id, 0);
    const idx = shopProducts.findIndex(item => item.id === id);
    if (idx >= 0) {
        shopProducts.splice(idx, 1);
    }
    res.json(ok({ id }));
});

app.get('/item/delete', (req, res) => {
    const id = toInt(req.query.id, 0);
    const idx = shopProducts.findIndex(item => item.id === id);
    if (idx >= 0) {
        shopProducts.splice(idx, 1);
    }
    res.json(ok({ id }));
});

app.get('/item/types', (_req, res) => {
    res.json(
        ok({
            data: {
                ornament: [
                    {
                        category: 'ornament',
                        processedId: 'wings.mock',
                        originalId: 'ornament.wings.mock',
                        name: '模拟翅膀',
                        image: 'http://oss.easecation.net/ornament/wings.x-xky.png',
                    },
                ],
                key: [
                    {
                        category: 'key',
                        processedId: 'main.mock',
                        originalId: 'key.main.mock',
                        name: '模拟钥匙',
                        image: 'http://oss.easecation.net/key/main.act_2024_panda.png',
                    },
                ],
            },
        })
    );
});

// ---------------------------- 反馈相关 ----------------------------

const getMockTagUsageCount = tagId =>
    state.feedbacks.filter(ticket =>
        [
            ...(ticket.publicTags || []),
            ...(ticket.internalTags || []),
            ...(ticket.developerTags || []),
            ...(ticket.progressTag ? [ticket.progressTag] : []),
        ].some(tag => tag.id === tagId)
    ).length;

const findMockTagById = tagId =>
    state.feedbackTags.find(tag => Number(tag.id) === Number(tagId)) || null;

const resolveMockPrimaryTag = tag => {
    if (!tag) return null;
    if (!tag.aliasOfTagId) return tag;
    return findMockTagById(tag.aliasOfTagId) || tag;
};

const getMockTagAliases = tagId =>
    state.feedbackTags
        .filter(tag => Number(tag.aliasOfTagId || 0) === Number(tagId))
        .map(tag => tag.name);

const getMockTagOptions = (scope, keyword = '', includeArchived = false) => {
    const normalizedKeyword = normalizeMockTagKey(keyword);
    return state.feedbackTags
        .filter(tag => tag.scope === scope)
        .filter(tag => includeArchived || tag.status === 'ACTIVE')
        .filter(tag => {
            if (!normalizedKeyword) return true;
            const primaryTag = resolveMockPrimaryTag(tag);
            const keywords = [tag.name, primaryTag?.name].filter(Boolean);
            return keywords.some(name => normalizeMockTagKey(name).includes(normalizedKeyword));
        })
        .map(tag => resolveMockPrimaryTag(tag))
        .filter(tag => tag && tag.scope === scope)
        .filter((tag, index, list) => list.findIndex(item => item.id === tag.id) === index)
        .map(tag => ({
            id: tag.id,
            name: tag.name,
            scope: tag.scope,
            aliases: getMockTagAliases(tag.id),
        }));
};

const ensureMockTag = (name, scope, aliasOfTagId = null) => {
    const normalizedKey = normalizeMockTagKey(name);
    const existing = state.feedbackTags.find(
        tag => tag.scope === scope && normalizeMockTagKey(tag.name) === normalizedKey
    );
    if (existing) {
        existing.name = normalizeMockTagName(name);
        existing.status = 'ACTIVE';
        existing.aliasOfTagId = aliasOfTagId;
        existing.update_time = nowIso();
        return existing;
    }
    const nextId = Math.max(0, ...state.feedbackTags.map(tag => Number(tag.id) || 0)) + 1;
    const created = {
        id: nextId,
        name: normalizeMockTagName(name),
        scope,
        status: 'ACTIVE',
        aliasOfTagId,
        create_time: nowIso(),
        update_time: nowIso(),
    };
    state.feedbackTags.push(created);
    return created;
};

const mapMockTagSummary = tag => ({
    id: tag.id,
    name: tag.name,
    scope: tag.scope,
    aliases: getMockTagAliases(tag.id),
});

const normalizeMockTagIdsByScope = (tagIds = [], scope) =>
    parseIntArray(tagIds)
        .map(findMockTagById)
        .map(resolveMockPrimaryTag)
        .filter(tag => tag && tag.scope === scope)
        .filter((tag, index, list) => list.findIndex(item => item.id === tag.id) === index);

const applyMockTagIdsToTicket = (
    ticket,
    publicTagIds = [],
    internalTagIds = [],
    developerTagIds = [],
    progressTagId = null
) => {
    ticket.publicTags = normalizeMockTagIdsByScope(publicTagIds, 'PUBLIC').map(mapMockTagSummary);
    ticket.internalTags = normalizeMockTagIdsByScope(internalTagIds, 'INTERNAL').map(
        mapMockTagSummary
    );
    ticket.developerTags = normalizeMockTagIdsByScope(developerTagIds, 'DEVELOPER').map(
        mapMockTagSummary
    );
    ticket.progressTag =
        normalizeMockTagIdsByScope(progressTagId ? [progressTagId] : [], 'PROGRESS')[0] || null;
};

const MOCK_FEEDBACK_STATUS_MAP = {
    open: ['O', 'W', 'X', 'E'],
    closed: ['B', 'R', 'D'],
    ended: ['A', 'P'],
};

const normalizeMockFeedbackStatus = status => {
    if (MOCK_FEEDBACK_STATUS_MAP.open.includes(status)) return 'open';
    if (MOCK_FEEDBACK_STATUS_MAP.closed.includes(status)) return 'closed';
    if (MOCK_FEEDBACK_STATUS_MAP.ended.includes(status)) return 'ended';
    return '';
};

const parseMockStatusFilters = raw => {
    if (raw == null) return [];
    const values = Array.isArray(raw) ? raw : [raw];
    return values
        .map(value => String(value).trim().toLowerCase())
        .filter(value => ['open', 'closed', 'ended'].includes(value));
};

const normalizeMockAdvancedFilters = raw => {
    const parsed = typeof raw === 'string' ? parseJsonSafely(raw, []) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
        .filter(item => item && typeof item === 'object')
        .map(item => ({
            column: String(item.column || '').trim(),
            operator: String(item.operator || '').trim(),
            value: item.value ?? null,
        }))
        .filter(item => item.column && item.operator);
};

const normalizeMockAdvancedFilterValues = value => {
    if (Array.isArray(value)) return value;
    if (value == null || value === '') return [];
    return [value];
};

const getMockAdvancedFilterTagList = (item, column) => {
    if (column === 'tags' || column === 'publicTags') {
        return item.publicTags || [];
    }
    if (column === 'internalTags') {
        return item.internalTags || [];
    }
    if (column === 'developerTags') {
        return item.developerTags || [];
    }
    if (column === 'progressTag') {
        return item.progressTag ? [item.progressTag] : [];
    }
    return [];
};

const applyMockAdvancedFilters = (items, filters) =>
    items.filter(item =>
        filters.every(filter => {
            const column = String(filter.column || '').trim();
            const operator = String(filter.operator || '').trim();
            const values = normalizeMockAdvancedFilterValues(filter.value);
            const firstValue = values[0];

            if (!column || !operator) {
                return true;
            }

            if (column === 'status') {
                const normalizedItemStatus = normalizeMockFeedbackStatus(item.status);
                const statuses = values
                    .map(value => String(value).trim().toLowerCase())
                    .filter(value => ['open', 'closed', 'ended'].includes(value));

                if (operator === 'isEmpty') {
                    return !normalizedItemStatus;
                }
                if (operator === 'isNotEmpty') {
                    return Boolean(normalizedItemStatus);
                }
                if (operator === 'equals' || operator === 'contains') {
                    return statuses.includes(normalizedItemStatus);
                }
                if (operator === 'notEquals' || operator === 'notContains') {
                    return !statuses.includes(normalizedItemStatus);
                }
                return true;
            }

            if (
                ['tags', 'publicTags', 'internalTags', 'developerTags', 'progressTag'].includes(
                    column
                )
            ) {
                const tagIds = getMockAdvancedFilterTagList(item, column).map(tag =>
                    Number(tag.id)
                );
                const expectedIds = parseIntArray(values);

                if (operator === 'equals') {
                    return expectedIds.every(tagId => tagIds.includes(tagId));
                }
                if (operator === 'notEquals') {
                    return !expectedIds.every(tagId => tagIds.includes(tagId));
                }
                if (operator === 'contains') {
                    return expectedIds.some(tagId => tagIds.includes(tagId));
                }
                if (operator === 'notContains') {
                    return expectedIds.every(tagId => !tagIds.includes(tagId));
                }
                if (operator === 'isEmpty') {
                    return tagIds.length === 0;
                }
                if (operator === 'isNotEmpty') {
                    return tagIds.length > 0;
                }
                return true;
            }

            const itemValue = item[column];
            const isEmptyValue =
                itemValue == null ||
                itemValue === '' ||
                (Array.isArray(itemValue) && itemValue.length === 0);

            if (operator === 'isEmpty') {
                return isEmptyValue;
            }
            if (operator === 'isNotEmpty') {
                return !isEmptyValue;
            }

            if (column === 'tid' || column === 'replyCount') {
                const currentValue = Number(itemValue);
                const targetValue = Number(firstValue);
                if (!Number.isFinite(targetValue)) return true;
                if (operator === 'equals') return currentValue === targetValue;
                if (operator === 'notEquals') return currentValue !== targetValue;
                if (operator === 'greaterThan') return currentValue > targetValue;
                if (operator === 'greaterThanOrEqual') return currentValue >= targetValue;
                if (operator === 'lessThan') return currentValue < targetValue;
                if (operator === 'lessThanOrEqual') return currentValue <= targetValue;
                return true;
            }

            if (column === 'create_time' || column === 'lastReplyTime') {
                const currentTime = itemValue ? new Date(itemValue).getTime() : NaN;
                const targetTime = firstValue ? new Date(String(firstValue)).getTime() : NaN;
                if (!Number.isFinite(targetTime)) return true;
                if (operator === 'equals') return currentTime === targetTime;
                if (operator === 'notEquals') return currentTime !== targetTime;
                if (operator === 'greaterThan') return currentTime > targetTime;
                if (operator === 'greaterThanOrEqual') return currentTime >= targetTime;
                if (operator === 'lessThan') return currentTime < targetTime;
                if (operator === 'lessThanOrEqual') return currentTime <= targetTime;
                return true;
            }

            const currentText = itemValue == null ? '' : String(itemValue);
            const targetText = firstValue == null ? '' : String(firstValue);
            if (operator === 'equals') return currentText === targetText;
            if (operator === 'notEquals') return currentText !== targetText;
            if (operator === 'contains') return currentText.includes(targetText);
            if (operator === 'notContains') return !currentText.includes(targetText);
            return true;
        })
    );

const buildMockFeedbackSummary = items => {
    const summary = {
        statusCounts: {
            total: items.length,
            open: 0,
            closed: 0,
            ended: 0,
        },
        publicTags: [],
        internalTags: [],
        developerTags: [],
        progressTags: [],
        noProgressCount: 0,
    };

    const pushTagCounts = (accessor, target) => {
        const countMap = new Map();

        items.forEach(item => {
            const tags = accessor(item);
            const seenTagIds = new Set();
            tags.forEach(tag => {
                const tagId = Number(tag.id);
                if (seenTagIds.has(tagId)) return;
                seenTagIds.add(tagId);
                const existing = countMap.get(tagId);
                if (existing) {
                    existing.count += 1;
                } else {
                    countMap.set(tagId, {
                        tag: clone(tag),
                        count: 1,
                    });
                }
            });
        });

        target.push(
            ...[...countMap.values()].sort(
                (left, right) =>
                    right.count - left.count ||
                    String(left.tag.name).localeCompare(String(right.tag.name), 'zh-Hans-CN')
            )
        );
    };

    items.forEach(item => {
        const normalizedStatus = normalizeMockFeedbackStatus(item.status);
        if (normalizedStatus === 'open') summary.statusCounts.open += 1;
        if (normalizedStatus === 'closed') summary.statusCounts.closed += 1;
        if (normalizedStatus === 'ended') summary.statusCounts.ended += 1;
        if (!item.progressTag) summary.noProgressCount += 1;
    });

    pushTagCounts(item => item.publicTags || [], summary.publicTags);
    pushTagCounts(item => item.internalTags || [], summary.internalTags);
    pushTagCounts(item => item.developerTags || [], summary.developerTags);
    pushTagCounts(item => (item.progressTag ? [item.progressTag] : []), summary.progressTags);

    return summary;
};

app.get('/feedback/check-eligibility', (_req, res) => {
    res.json(
        ok({
            canSpeak: true,
            nickname: MOCK_PLAYER.name,
            ecid: MOCK_PLAYER.ecid,
            isAdmin: true,
        })
    );
});

app.get('/feedback/experience', (_req, res) => {
    res.json(ok({ experience: 120, canCheckinToday: true }));
});

app.get('/feedback/experience/leaderboard', (_req, res) => {
    res.json(
        ok({
            data: [
                { rank: 1, nickname: '土豆队长', experience: 320 },
                { rank: 2, nickname: '红石设计师', experience: 260 },
                { rank: 3, nickname: '方块旅人', experience: 210 },
                { rank: 4, nickname: '匿名玩家', experience: 180 },
            ],
            total: [
                { rank: 1, nickname: '土豆队长', experience: 320 },
                { rank: 2, nickname: '红石设计师', experience: 260 },
                { rank: 3, nickname: '方块旅人', experience: 210 },
                { rank: 4, nickname: '匿名玩家', experience: 180 },
            ],
            weekly: [
                { rank: 1, nickname: '建言新星', experience: 45 },
                { rank: 2, nickname: '热心土豆', experience: 33 },
                { rank: 3, nickname: '问题捕手', experience: 21 },
            ],
        })
    );
});

app.get('/feedback/admin/seed-history', (req, res) => {
    const identifier = String(req.query.identifier || 'NexaId_mock');
    res.json(
        ok({
            data: {
                openid: identifier.startsWith('NexaId_') ? identifier : 'NexaId_mock',
                ecids: identifier.startsWith('NexaId_') ? ['mock_player'] : [identifier],
                balance: 128,
                total: 3,
                page: Number(req.query.page || 1),
                pageSize: Number(req.query.pageSize || 20),
                logs: [
                    {
                        id: 1,
                        source: 'system',
                        changeType: 'grant',
                        amount: 8,
                        balanceAfter: 128,
                        operatorOpenid: null,
                        reason: '反馈进入处理流奖励',
                        seedAction: 'feedback_progress',
                        tid: 10001,
                        detailId: null,
                        itemTitle: null,
                        rewardLabel: null,
                        createdAt: new Date().toISOString(),
                    },
                    {
                        id: 2,
                        source: 'system',
                        changeType: 'grant',
                        amount: 3,
                        balanceAfter: 120,
                        operatorOpenid: null,
                        reason: '有效评论奖励',
                        seedAction: 'feedback_comment',
                        tid: 10001,
                        detailId: 50002,
                        itemTitle: null,
                        rewardLabel: null,
                        createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
                    },
                    {
                        id: 3,
                        source: 'player',
                        changeType: 'purchase',
                        amount: -10,
                        balanceAfter: 117,
                        operatorOpenid: null,
                        reason: '土豆种子抽卡',
                        seedAction: 'draw_consume',
                        tid: null,
                        detailId: null,
                        itemTitle: '反馈中心抽卡活动',
                        rewardLabel: '示例奖励',
                        createdAt: new Date(Date.now() - 7200 * 1000).toISOString(),
                    },
                ],
            },
        })
    );
});

app.post('/feedback/admin/seed-adjust', (req, res) => {
    const identifier = String(req.body?.identifier || 'NexaId_mock');
    const amount = Number(req.body?.amount || 0);
    res.json(
        ok({
            data: {
                openid: identifier.startsWith('NexaId_') ? identifier : 'NexaId_mock',
                ecids: identifier.startsWith('NexaId_') ? ['mock_player'] : [identifier],
                balance: Math.max(0, 128 + amount),
                total: 1,
                page: 1,
                pageSize: 20,
                logs: [
                    {
                        id: 10,
                        source: 'admin',
                        changeType: 'adjust',
                        amount,
                        balanceAfter: Math.max(0, 128 + amount),
                        operatorOpenid: 'NexaId_admin_mock',
                        reason: req.body?.reason || '管理员调整土豆种子',
                        seedAction: 'admin_adjust',
                        tid: null,
                        detailId: null,
                        itemTitle: null,
                        rewardLabel: null,
                        createdAt: new Date().toISOString(),
                    },
                ],
            },
        })
    );
});

app.post('/feedback/checkin', (_req, res) => {
    res.json(ok({ experience: 125, canCheckinToday: false, awarded: true }));
});

app.get('/feedback/list', (req, res) => {
    const keyword = String(req.query.keyword || '')
        .trim()
        .toLowerCase();
    const publicTagIds = parseIntArray(req.query.publicTagIds || req.query['publicTagIds[]']);
    const all = state.feedbacks
        .filter(ticket => ticket.isPublic !== false)
        .filter(ticket =>
            publicTagIds.length > 0
                ? (ticket.publicTags || []).some(tag => publicTagIds.includes(tag.id))
                : true
        )
        .map(ticket => buildFeedbackListItem(ticket));
    const list = keyword ? all.filter(item => item.title.toLowerCase().includes(keyword)) : all;
    res.json(ok({ list, total: list.length }));
});

app.get('/feedback/admin/list', (req, res) => {
    const keyword = String(req.query.keyword || '')
        .trim()
        .toLowerCase();
    const publicTagIds = parseIntArray(req.query.publicTagIds || req.query['publicTagIds[]']);
    const internalTagIds = parseIntArray(req.query.internalTagIds || req.query['internalTagIds[]']);
    const developerTagIds = parseIntArray(
        req.query.developerTagIds || req.query['developerTagIds[]']
    );
    const progressTagIds = parseIntArray(req.query.progressTagIds || req.query['progressTagIds[]']);
    const noProgressTag = String(req.query.noProgressTag || '') === 'true';
    const feedbackType = String(req.query.type || '')
        .trim()
        .toUpperCase();
    const statusFilters = parseMockStatusFilters(req.query.status);
    const advancedFilters = normalizeMockAdvancedFilters(req.query.advancedFilters);
    const sortBy = ['createTime', 'lastReplyTime', 'heat'].includes(String(req.query.sortBy || ''))
        ? String(req.query.sortBy)
        : 'createTime';
    const order = String(req.query.order || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
    const page = Math.max(1, toInt(req.query.page, 1));
    const pageSize = Math.min(50, Math.max(1, toInt(req.query.pageSize, 20)));

    let all = state.feedbacks
        .map(ticket => buildFeedbackListItem(ticket))
        .filter(ticket =>
            publicTagIds.length > 0
                ? (ticket.publicTags || []).some(tag => publicTagIds.includes(tag.id))
                : true
        )
        .filter(ticket =>
            internalTagIds.length > 0
                ? (ticket.internalTags || []).some(tag => internalTagIds.includes(tag.id))
                : true
        )
        .filter(ticket =>
            developerTagIds.length > 0
                ? (ticket.developerTags || []).some(tag => developerTagIds.includes(tag.id))
                : true
        )
        .filter(ticket => (noProgressTag ? !ticket.progressTag : true))
        .filter(ticket =>
            !noProgressTag && progressTagIds.length > 0
                ? progressTagIds.includes(ticket.progressTag?.id || 0)
                : true
        );

    if (feedbackType) {
        all = all.filter(ticket => ticket.feedbackType === feedbackType);
    }
    if (statusFilters.length > 0) {
        all = all.filter(ticket =>
            statusFilters.includes(normalizeMockFeedbackStatus(ticket.status))
        );
    }
    if (keyword) {
        all = all.filter(item => item.title.toLowerCase().includes(keyword));
    }
    if (advancedFilters.length > 0) {
        all = applyMockAdvancedFilters(all, advancedFilters);
    }

    all.sort((left, right) => {
        const factor = order === 'asc' ? 1 : -1;
        if (sortBy === 'heat') {
            return (left.replyCount - right.replyCount) * factor;
        }
        if (sortBy === 'lastReplyTime') {
            return (
                ((new Date(left.lastReplyTime || left.create_time).getTime() || 0) -
                    (new Date(right.lastReplyTime || right.create_time).getTime() || 0)) *
                factor
            );
        }
        return (
            ((new Date(left.create_time).getTime() || 0) -
                (new Date(right.create_time).getTime() || 0)) *
            factor
        );
    });

    const total = all.length;
    const summary = buildMockFeedbackSummary(all);
    const start = (page - 1) * pageSize;
    const list = all.slice(start, start + pageSize);
    res.json(ok({ list, total, summary }));
});

app.get('/feedback/tags/options', (req, res) => {
    const keyword = String(req.query.keyword || '');
    res.json(ok({ list: getMockTagOptions('PUBLIC', keyword, false) }));
});

app.get('/feedback/admin/tags/options', (req, res) => {
    const allowedScopes = ['PUBLIC', 'INTERNAL', 'DEVELOPER', 'PROGRESS'];
    const scope = allowedScopes.includes(String(req.query.scope || ''))
        ? String(req.query.scope)
        : 'PUBLIC';
    const keyword = String(req.query.keyword || '');
    const includeArchived = String(req.query.includeArchived || '') === 'true';
    res.json(ok({ list: getMockTagOptions(scope, keyword, includeArchived) }));
});

app.get('/feedback/admin/tags', (req, res) => {
    const keyword = String(req.query.keyword || '');
    const scope = String(req.query.scope || '');
    const status = String(req.query.status || '');
    const page = Math.max(1, toInt(req.query.page, 1));
    const pageSize = Math.max(1, toInt(req.query.pageSize, 20));
    const filtered = state.feedbackTags
        .filter(tag => (scope ? tag.scope === scope : true))
        .filter(tag => (status ? tag.status === status : true))
        .filter(tag =>
            keyword ? normalizeMockTagKey(tag.name).includes(normalizeMockTagKey(keyword)) : true
        )
        .map(tag => ({
            ...tag,
            aliasOfTagName: tag.aliasOfTagId ? resolveMockPrimaryTag(tag)?.name || null : null,
            aliases: getMockTagAliases(tag.id),
            usageCount: getMockTagUsageCount(tag.id),
        }));
    const start = (page - 1) * pageSize;
    res.json(ok({ list: filtered.slice(start, start + pageSize), total: filtered.length }));
});

app.post('/feedback/admin/tags', (req, res) => {
    const allowedScopes = ['PUBLIC', 'INTERNAL', 'DEVELOPER', 'PROGRESS'];
    const scope = allowedScopes.includes(String(req.body?.scope || ''))
        ? String(req.body.scope)
        : 'PUBLIC';
    const aliasOfTagId = req.body?.aliasOfTagId == null ? null : toInt(req.body.aliasOfTagId, 0);
    const primaryTag =
        aliasOfTagId && aliasOfTagId > 0
            ? resolveMockPrimaryTag(findMockTagById(aliasOfTagId))
            : null;
    const created = ensureMockTag(req.body?.name, scope, primaryTag?.id || null);
    res.json(
        ok({
            id: created.id,
            name: created.name,
            scope: created.scope,
            status: created.status,
            aliasOfTagId: created.aliasOfTagId,
            aliasOfTagName: created.aliasOfTagId
                ? resolveMockPrimaryTag(created)?.name || null
                : null,
            aliases: getMockTagAliases(created.id),
        })
    );
});

app.put('/feedback/admin/tags/:id', (req, res) => {
    const tagId = toInt(req.params.id, 0);
    const tag = state.feedbackTags.find(item => item.id === tagId);
    if (tag) {
        if (req.body?.name) {
            tag.name = normalizeMockTagName(req.body.name);
        }
        if (req.body?.status) {
            tag.status = req.body.status;
        }
        if (Object.prototype.hasOwnProperty.call(req.body || {}, 'aliasOfTagId')) {
            tag.aliasOfTagId =
                req.body?.aliasOfTagId == null
                    ? null
                    : resolveMockPrimaryTag(findMockTagById(req.body.aliasOfTagId))?.id || null;
        }
        tag.update_time = nowIso();
    }
    res.json(
        ok(
            tag
                ? {
                      ...tag,
                      aliasOfTagName: tag.aliasOfTagId
                          ? resolveMockPrimaryTag(tag)?.name || null
                          : null,
                      aliases: getMockTagAliases(tag.id),
                  }
                : {}
        )
    );
});

app.patch('/feedback/admin/tags/:id', (req, res) => {
    req.method = 'PUT';
    const tagId = toInt(req.params.id, 0);
    const tag = state.feedbackTags.find(item => item.id === tagId);
    if (tag) {
        if (req.body?.name) {
            tag.name = normalizeMockTagName(req.body.name);
        }
        if (req.body?.status) {
            tag.status = req.body.status;
        }
        if (Object.prototype.hasOwnProperty.call(req.body || {}, 'aliasOfTagId')) {
            tag.aliasOfTagId =
                req.body?.aliasOfTagId == null
                    ? null
                    : resolveMockPrimaryTag(findMockTagById(req.body.aliasOfTagId))?.id || null;
        }
        tag.update_time = nowIso();
    }
    res.json(
        ok(
            tag
                ? {
                      ...tag,
                      aliasOfTagName: tag.aliasOfTagId
                          ? resolveMockPrimaryTag(tag)?.name || null
                          : null,
                      aliases: getMockTagAliases(tag.id),
                  }
                : {}
        )
    );
});

app.get('/feedback/subscriptions', (_req, res) => {
    const list = state.feedbacks.map(ticket => buildFeedbackListItem(ticket));
    res.json(ok({ list }));
});

app.get('/feedback/subscriptions/by-openid', (_req, res) => {
    const list = state.feedbacks.map(ticket => buildFeedbackListItem(ticket));
    res.json(ok({ list }));
});

app.get('/feedback/detail', (req, res) => {
    const tid = toInt(req.query.tid, initialFeedback.tid);
    const found = state.feedbacks.find(ticket => ticket.tid === tid) || state.feedbacks[0];
    if (found?.isPublic === false && !req.headers.authorization) {
        res.json(permissionDenied('您没有权限访问此反馈'));
        return;
    }
    res.json(clone(found));
});

app.post('/feedback/reply', (req, res) => {
    const tid = toInt(req.body?.tid, initialFeedback.tid);
    const details = String(req.body?.details || '').trim() || 'mock 回复内容';
    const parentDetailId = req.body?.parent_detail_id
        ? toInt(req.body.parent_detail_id, 0)
        : undefined;

    const ticket = state.feedbacks.find(item => item.tid === tid);
    if (ticket) {
        const detailId = Date.now() % 1000000;
        ticket.details.push({
            id: detailId,
            tid,
            displayTitle: MOCK_PLAYER.name,
            vipLevel: 4,
            action: 'R',
            content: details,
            contentHtml: `<p>${details}</p>`,
            contentHtmlUser: `<p>${details}</p>`,
            attachments: Array.isArray(req.body?.files) ? req.body.files : [],
            ip: '127.0.0.1',
            create_time: nowText(),
            canRevokeUntil: new Date(Date.now() + 30000).toISOString(),
            isOfficial: false,
            parentDetailId: parentDetailId || undefined,
        });
        ticket.replyCount = ticket.details.length - 1;
        ticket.lastReplyTime = nowText();
        res.json(ok({ detail_id: detailId, subscribed: ticket.subscribed }));
        return;
    }

    res.json(ok({ detail_id: Date.now() % 1000000 }));
});

app.post('/feedback/reply/revoke', (req, res) => {
    const tid = toInt(req.body?.tid, initialFeedback.tid);
    const detailId = toInt(req.body?.detail_id, 0);
    const ticket = state.feedbacks.find(item => item.tid === tid);
    if (ticket) {
        const detail = ticket.details.find(item => item.id === detailId);
        if (detail && detail.action === 'R') {
            detail.action = 'W';
            ticket.details = ticket.details.filter(item => item.id !== detailId);
            ticket.replyCount = Math.max(0, ticket.details.length - 1);
            ticket.lastReplyTime = ticket.details[ticket.details.length - 1]?.create_time || null;
        }
    }
    res.json(ok({ message: '回复已撤回' }));
});

app.post('/feedback/subscription', (req, res) => {
    const tid = toInt(req.body?.tid, initialFeedback.tid);
    const openid = String(req.body?.openid || MOCK_USER.openid);
    const subscribe = Boolean(req.body?.subscribe);
    const ticket = state.feedbacks.find(item => item.tid === tid);
    if (ticket) {
        ticket.subscribed = ticket.subscribed || {};
        ticket.subscribed[openid] = subscribe;
        res.json(ok({ subscribed: ticket.subscribed }));
        return;
    }
    res.json(ok({ subscribed: { [openid]: subscribe } }));
});

app.get('/feedback/settings', (_req, res) => {
    res.json(ok(clone(state.feedbackSettings)));
});

app.post('/feedback/settings', (req, res) => {
    state.feedbackSettings = {
        ...state.feedbackSettings,
        ...req.body,
    };
    res.json(ok(clone(state.feedbackSettings)));
});

app.post('/feedback/create', (req, res) => {
    const nextTid = Math.max(...state.feedbacks.map(ticket => ticket.tid), initialFeedback.tid) + 1;
    const created = clone(initialFeedback);
    created.tid = nextTid;
    created.title = toStoredFeedbackTitle(String(req.body?.title || `${nextTid}`));
    created.create_time = nowText();
    created.details = [
        {
            id: nextTid * 10,
            tid: nextTid,
            displayTitle: '玩家',
            action: 'R',
            content: String(req.body?.details || 'mock 反馈内容'),
            contentHtml: `<p>${String(req.body?.details || 'mock 反馈内容')}</p>`,
            contentHtmlUser: `<p>${String(req.body?.details || 'mock 反馈内容')}</p>`,
            attachments: [],
            ip: '127.0.0.1',
            create_time: nowText(),
            isOfficial: false,
        },
    ];
    created.replyCount = 0;
    created.lastReplyTime = created.create_time;
    applyMockTagIdsToTicket(
        created,
        parseIntArray(req.body?.publicTagIds),
        parseIntArray(req.body?.internalTagIds)
    );
    state.feedbacks.unshift(created);
    res.json(ok({ tid: nextTid, message: '创建反馈成功(mock)' }));
});

app.post('/feedback/create-from-ticket', (req, res) => {
    const nextTid = Math.max(...state.feedbacks.map(ticket => ticket.tid), initialFeedback.tid) + 1;
    const created = clone(initialFeedback);
    created.tid = nextTid;
    created.title = toStoredFeedbackTitle(String(req.body?.title || `${nextTid}`));
    created.create_time = nowText();
    created.details = [
        {
            id: nextTid * 10,
            tid: nextTid,
            displayTitle: '玩家',
            action: 'R',
            content: String(req.body?.details || 'mock 反馈内容'),
            contentHtml: `<p>${String(req.body?.details || 'mock 反馈内容')}</p>`,
            contentHtmlUser: `<p>${String(req.body?.details || 'mock 反馈内容')}</p>`,
            attachments: [],
            ip: '127.0.0.1',
            create_time: nowText(),
            isOfficial: false,
        },
    ];
    created.replyCount = 0;
    created.lastReplyTime = created.create_time;
    applyMockTagIdsToTicket(
        created,
        parseIntArray(req.body?.publicTagIds),
        parseIntArray(req.body?.internalTagIds)
    );
    state.feedbacks.unshift(created);
    res.json(ok({ tid: nextTid, title: created.title, message: '已从工单创建反馈(mock)' }));
});

app.get('/feedback/ai-generate', (req, res) => {
    const tid = toInt(req.query.tid, 0);
    res.json(
        ok({
            title: tid ? `工单 #${tid} 的反馈建议` : '反馈建议标题(mock)',
            details: '这是 AI 生成的 mock 建议回复内容，可直接编辑后提交。',
        })
    );
});

app.post('/feedback/ai-generate', (_req, res) => {
    res.json(
        ok({
            title: '反馈建议标题(mock)',
            details: '这是 AI 生成的 mock 建议回复内容，可直接编辑后提交。',
            reply: '这是 AI 生成的 mock 建议回复内容，可直接编辑后提交。',
        })
    );
});

app.post('/feedback/remove', (_req, res) => {
    res.json(ok({ message: '反馈移除成功(mock)' }));
});

app.post('/feedback/delete', (_req, res) => {
    res.json(ok({ message: '反馈删除成功(mock)' }));
});

app.post('/feedback/type', (_req, res) => {
    res.json(ok({ message: '类型更新成功(mock)' }));
});

app.post('/feedback/mark-status', (_req, res) => {
    res.json(ok({ message: '状态更新成功(mock)' }));
});

app.get('/feedback/meta', (req, res) => {
    const tid = toInt(req.query.tid, initialFeedback.tid);
    const ticket = state.feedbacks.find(item => item.tid === tid) || state.feedbacks[0];
    const subscriptions = Object.entries(ticket?.subscribed || {})
        .filter(([, enabled]) => Boolean(enabled))
        .map(([openid]) => openid);
    res.json(
        ok({
            tid,
            title: toEditableFeedbackTitle(ticket?.title || ''),
            publicTags: clone(ticket?.publicTags || []),
            internalTags: clone(ticket?.internalTags || []),
            developerTags: clone(ticket?.developerTags || []),
            progressTag: clone(ticket?.progressTag || null),
            type: ticket?.feedbackType || 'SUGGESTION',
            subscriptions,
        })
    );
});

app.post('/feedback/meta', (_req, res) => {
    res.json(ok({ message: '元数据更新成功(mock)' }));
});

app.post('/feedback/title', (req, res) => {
    const tid = toInt(req.body?.tid, initialFeedback.tid);
    const ticket = state.feedbacks.find(item => item.tid === tid);
    const title = toEditableFeedbackTitle(req.body?.title || '');
    if (ticket && title) {
        ticket.title = toStoredFeedbackTitle(title);
        res.json(ok({ title }));
        return;
    }
    res.json(ok({ title }));
});

app.post('/feedback/subscribe-for-user', (_req, res) => {
    res.json(ok({ message: '订阅设置成功(mock)' }));
});

app.post('/feedback/subscriptions/set', (_req, res) => {
    res.json(ok({ message: '订阅列表设置成功(mock)' }));
});

app.post('/feedback/admin/tags/set', (req, res) => {
    const tid = toInt(req.body?.tid, initialFeedback.tid);
    const ticket = state.feedbacks.find(item => item.tid === tid);
    if (ticket) {
        applyMockTagIdsToTicket(
            ticket,
            parseIntArray(req.body?.publicTagIds),
            parseIntArray(req.body?.internalTagIds),
            parseIntArray(req.body?.developerTagIds),
            req.body?.progressTagId == null ? null : toInt(req.body.progressTagId, 0)
        );
        res.json(
            ok({
                publicTags: clone(ticket.publicTags || []),
                internalTags: clone(ticket.internalTags || []),
                developerTags: clone(ticket.developerTags || []),
                progressTag: clone(ticket.progressTag || null),
            })
        );
        return;
    }
    res.json(ok({ publicTags: [], internalTags: [], developerTags: [], progressTag: null }));
});

app.get('/feedback/admin/detail/:detailId', (req, res) => {
    const detailId = toInt(req.params.detailId, 0);
    const allTickets = [...state.feedbacks, ...state.tickets];
    let found = null;
    for (const ticket of allTickets) {
        const detail = (ticket.details || []).find(item => Number(item.id) === detailId);
        if (detail) {
            found = detail;
            break;
        }
    }
    const detail = found || {
        id: detailId,
        tid: initialFeedback.tid,
        displayTitle: '编辑内容',
        action: 'R',
        operator: MOCK_USER.openid,
        content: '这是用于编辑的 mock detail。',
        isOfficial: false,
        create_time: nowText(),
    };
    // 兼容两种前端读取方式：直接取字段，或从 detail 字段读取
    res.json(
        ok({
            ...clone(detail),
            detail: clone(detail),
        })
    );
});

app.put('/feedback/admin/detail/:detailId', (req, res) => {
    const detailId = toInt(req.params.detailId, 0);
    let updated = false;
    const allTickets = [...state.feedbacks, ...state.tickets];
    for (const ticket of allTickets) {
        const detail = (ticket.details || []).find(item => Number(item.id) === detailId);
        if (!detail) continue;
        detail.action = String(req.body?.action || detail.action || 'R');
        detail.displayTitle = String(req.body?.displayTitle || detail.displayTitle || '编辑内容');
        detail.content = String(req.body?.content || detail.content || '');
        detail.contentHtml = `<p>${detail.content}</p>`;
        detail.contentHtmlUser = `<p>${detail.content}</p>`;
        updated = true;
        break;
    }
    res.json(ok({ message: '详情更新成功(mock)', updated }));
});

app.post('/feedback/admin/reply', (_req, res) => {
    res.json(ok({ message: '管理员回复成功(mock)' }));
});

app.post('/feedback/admin/note', (_req, res) => {
    res.json(ok({ detailId: 99999 }));
});

app.get('/feedback/admin/notes', (_req, res) => {
    res.json(ok({ notes: [] }));
});

app.post('/feedback/admin/set-featured', (_req, res) => {
    res.json(ok({ message: '精选状态更新成功(mock)' }));
});

// ---------------------------- 年度总结相关 ----------------------------

app.get('/year-summary', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const year = toInt(req.query.year, 2025);
    const type = String(req.query.type || 'all');
    const payload = buildYearSummaryPayload(ecid, year, type);

    if (type === 'all') {
        res.json(ok({ summaryData: payload.sections, aiEvaluation: payload.aiEvaluation }));
        return;
    }
    if (type === 'ai-evaluation') {
        res.json(ok({ evaluation: payload.aiEvaluation }));
        return;
    }
    if (!Object.prototype.hasOwnProperty.call(payload.sections, type)) {
        res.status(400).json({ EPF_code: 4007, EPF_description: 'type参数无效' });
        return;
    }

    res.json(ok(payload.sections[type]));
});

app.post('/year-summary/ai-evaluation', (req, res) => {
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    const year = toInt(req.body?.year, 2025);
    const text = `${ecid} 在 ${year} 年表现稳定，沟通积极，值得继续保持。`;
    res.json(ok({ aiEvaluation: text }));
});

app.post('/year-summary/calculate-title', (req, res) => {
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    res.json(
        ok({
            data: {
                key: 'steady-player',
                name: '稳健老玩家',
                description: `${ecid} 在全年保持稳定输出。`,
                prefix: '[稳健]',
            },
        })
    );
});

app.post('/year-summary/share-link', (req, res) => {
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    const year = toInt(req.body?.year, 2025);
    const types = Array.isArray(req.body?.types)
        ? req.body.types
        : typeof req.body?.type === 'string'
          ? [req.body.type]
          : ['basic-info'];
    const validHours = toInt(req.body?.validHours, 168);
    const tokenPayload = {
        ecid,
        year,
        type: types.join(','),
        exp: Date.now() + validHours * 3600 * 1000,
    };
    const token = base64UrlEncode(JSON.stringify(tokenPayload));
    const shareLink = `${FRONTEND_USER_URL}/annual-report/share?token=${token}`;
    res.json(ok({ shareLink, expiresInHours: validHours }));
});

app.get('/year-summary/share', (req, res) => {
    const token = String(req.query.token || '');
    const decoded = token
        ? parseJsonSafely(
              Buffer.from(token.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'),
              null
          )
        : null;
    const ecid = decoded?.ecid || MOCK_PLAYER.ecid;
    const year = decoded?.year || 2025;
    const type = String(
        decoded?.type || (Array.isArray(decoded?.types) ? decoded.types.join(',') : 'all')
    );
    const types = type
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
    const summary = buildYearSummaryPayload(ecid, year, 'all');

    if (types.length === 1 && types[0] === 'ai-evaluation') {
        res.json(ok({ data: { year, aiEvaluation: summary.aiEvaluation } }));
        return;
    }

    const selectedSections = types.includes('all')
        ? summary.sections
        : Object.fromEntries(
              types
                  .filter(section => section !== 'ai-evaluation')
                  .filter(section =>
                      Object.prototype.hasOwnProperty.call(summary.sections, section)
                  )
                  .map(section => [section, summary.sections[section]])
          );
    res.json(
        ok({
            data: {
                data: selectedSections,
                year,
                aiEvaluation:
                    types.includes('all') || types.includes('ai-evaluation')
                        ? summary.aiEvaluation
                        : undefined,
                type,
            },
        })
    );
});

app.post('/year-summary/share', (_req, res) => {
    res.json(ok({ message: '分享配置保存成功(mock)' }));
});

// ---------------------------- 公告相关 ----------------------------

app.get('/announcement/list', (_req, res) => {
    res.json(ok({ announcements: clone(state.announcements) }));
});

app.get('/announcement', (_req, res) => {
    res.json(ok({ announcements: clone(state.announcements) }));
});

app.get('/announcement/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    const announcement = state.announcements.find(item => item.id === id) || null;
    res.json(ok({ announcement: clone(announcement) }));
});

app.post('/announcement', (req, res) => {
    const nextId = (state.announcements[0]?.id || 0) + 1;
    const newRow = {
        id: nextId,
        title: String(req.body?.title || `新公告${nextId}`),
        content: String(req.body?.content || 'mock 公告内容'),
        autoShow: Boolean(req.body?.autoShow),
        startTime: String(req.body?.startTime || nowText()),
        endTime: String(req.body?.endTime || '2099-12-31 23:59:59'),
        dieTime: String(req.body?.dieTime || '2099-12-31 23:59:59'),
        card: String(req.body?.card || '新增公告'),
        carddesc: String(req.body?.carddesc || 'mock'),
    };
    state.announcements.unshift(newRow);
    res.json(ok({ announcement: newRow }));
});

app.put('/announcement/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    const idx = state.announcements.findIndex(row => row.id === id);
    if (idx >= 0) {
        state.announcements[idx] = {
            ...state.announcements[idx],
            ...req.body,
            id,
        };
    }
    res.json(ok({ id }));
});

app.delete('/announcement/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    state.announcements = state.announcements.filter(row => row.id !== id);
    res.json(ok({ id }));
});

// ---------------------------- 委托相关 ----------------------------

app.get('/entrust/my', (_req, res) => {
    res.json(ok({ data: clone(state.entrusts) }));
});

app.post('/entrust', (req, res) => {
    const tid = toInt(req.body?.tid, 0);
    const uid = toInt(req.body?.uid, 0);
    const introduce = String(req.body?.introduce || '');
    const nextId = (state.entrusts[0]?.id || 0) + 1;
    const row = {
        id: nextId,
        tid,
        advisor_uid: uid,
        status: '0',
        target: String(uid || MOCK_USER.userid),
        origin_status: 'O',
        introduce,
        create_time: nowText(),
    };
    state.entrusts.unshift(row);
    res.json(ok({ data: row }));
});

app.post('/entrust/:id/status', (req, res) => {
    const id = toInt(req.params.id, 0);
    const status = String(req.body?.status || '0');
    const found = state.entrusts.find(item => item.id === id);
    if (found) {
        found.status = status;
    }
    res.json(ok({ id, status }));
});

app.post('/entrust/batch-status', (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(item => toInt(item, -1)) : [];
    const status = String(req.body?.status || '0');
    state.entrusts.forEach(item => {
        if (ids.includes(item.id)) {
            item.status = status;
        }
    });
    res.json(ok({ updated: ids.length, status }));
});

app.get('/entrust', (_req, res) => {
    res.json(ok({ data: clone(state.entrusts) }));
});

// ---------------------------- 风险审批相关 ----------------------------

app.get('/risk-approval', (_req, res) => {
    res.json(ok({ approvals: clone(state.riskApprovals) }));
});

app.post('/risk-approval', (req, res) => {
    const nextId = (state.riskApprovals[0]?.id || 0) + 1;
    const operationType = req.body?.operationType === 'external' ? 'external' : 'internal';
    const newRow = {
        id: nextId,
        submitTime: nowIso(),
        createdBy: MOCK_USER.openid,
        playerNickname:
            operationType === 'internal'
                ? String(req.body?.playerNickname || req.body?.targetChoose || MOCK_PLAYER.name)
                : null,
        playerECID:
            operationType === 'internal'
                ? String(req.body?.playerECID || req.body?.targetChoose || MOCK_PLAYER.ecid)
                : null,
        operation: operationType === 'internal' ? String(req.body?.operation || 'ban') : 'external',
        hours: operationType === 'internal' ? Number(req.body?.hours || 24) : null,
        attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
        reason: operationType === 'internal' ? String(req.body?.reason || 'mock 原因') : '',
        adminNote: String(req.body?.adminNote || ''),
        operationType,
        communityNickname:
            operationType === 'external'
                ? String(req.body?.communityNickname || 'mock-community')
                : null,
        targetLocation:
            operationType === 'external'
                ? String(req.body?.targetLocation || 'mock-location')
                : null,
        agrees: 0,
        rejects: 0,
        status: 'Pending',
        votes: [],
        votesNeeded: 3,
        requiredAgrees: 2,
        senAdminCount: 3,
        hasVoted: false,
    };
    state.riskApprovals.unshift(newRow);
    res.json(ok({ approval: newRow }));
});

app.get('/risk-approval/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    const found = state.riskApprovals.find(item => item.id === id);
    if (!found) {
        res.json(ok({ approval: null, message: '未找到审批记录(mock)' }));
        return;
    }
    res.json(ok({ approval: clone(found) }));
});

app.post('/risk-approval/vote', (req, res) => {
    const approvalId = toInt(req.body?.approvalId, 0);
    const decision = String(req.body?.decision || 'agree');
    const reason = req.body?.reason ? String(req.body.reason) : undefined;
    const found = state.riskApprovals.find(item => item.id === approvalId);
    if (!found) {
        res.json(ok({ message: '审批不存在(mock)' }));
        return;
    }

    const voteUser = String(MOCK_USER.userid);
    const alreadyVoted = found.votes.some(vote => vote.user === voteUser);
    if (!alreadyVoted) {
        found.votes.push({ user: voteUser, decision, reason, at: nowIso() });
        if (decision === 'agree') found.agrees += 1;
        if (decision === 'reject') found.rejects += 1;
        if (found.agrees >= (found.requiredAgrees || 2)) {
            found.status = 'Approved';
        }
        if (found.rejects >= 2) {
            found.status = 'Rejected';
        }
    }

    res.json(ok({ approval: clone(found) }));
});

app.post('/risk-approval/punish', (req, res) => {
    const approvalId = toInt(req.body?.approvalId, 0);
    const found = state.riskApprovals.find(item => item.id === approvalId);
    if (found) {
        found.status = 'Punished';
    }
    res.json(ok({ approval: found ? clone(found) : null }));
});

// ---------------------------- 脚本中心相关 ----------------------------

app.get('/script/list', (_req, res) => {
    res.json(ok({ scripts: clone(state.scripts) }));
});

app.post('/script/upload', (req, res) => {
    const nextId = (state.scripts[0]?.id || 0) + 1;
    const newScript = {
        id: nextId,
        title: String(req.body?.title || `脚本-${nextId}`),
        description: String(req.body?.description || ''),
        isPublic: Boolean(req.body?.isPublic),
        content: String(req.body?.content || ''),
        ownerId: String(MOCK_USER.userid),
        createdAt: nowIso(),
    };
    state.scripts.unshift(newScript);
    res.json(ok({ script: newScript }));
});

app.delete('/script/:id', (req, res) => {
    const id = toInt(req.params.id, 0);
    state.scripts = state.scripts.filter(item => item.id !== id);
    res.json(ok({ id }));
});

// ---------------------------- 员工别名相关 ----------------------------

app.get('/staff/alias', (_req, res) => {
    res.json(ok({ aliases: clone(state.staffAliases) }));
});

app.put('/staff/alias', (req, res) => {
    const body = req.body || {};
    if (Object.prototype.hasOwnProperty.call(body, 'number')) {
        res.status(400).json({ EPF_code: 1004, EPF_description: 'number参数已不再支持' });
        return;
    }
    const id = toInt(body.id, 0);
    const name = formatMockStaffNickname(body.name);
    if (id > 0) {
        const idx = state.staffAliases.findIndex(item => item.id === id);
        if (idx >= 0) {
            const uid = state.staffAliases[idx].uid;
            state.staffAliases[idx] = {
                ...state.staffAliases[idx],
                alias: formatMockStaffDisplayName(uid, name),
                updated_at: nowText(),
                updated_by: String(MOCK_USER.userid),
            };
        }
    } else {
        const nextId = (state.staffAliases[0]?.id || 0) + 1;
        const uid = String(MOCK_USER.userid);
        state.staffAliases.unshift({
            id: nextId,
            uid,
            alias: formatMockStaffDisplayName(uid, name),
            is_default: false,
            in_random_pool: true,
            updated_at: nowText(),
            updated_by: String(MOCK_USER.userid),
        });
    }
    res.json(ok({ aliases: clone(state.staffAliases) }));
});

app.delete('/staff/alias', (req, res) => {
    const id = toInt(req.body?.id, 0);
    state.staffAliases = state.staffAliases.filter(item => item.id !== id);
    if (!state.staffAliases.some(item => item.is_default) && state.staffAliases[0]) {
        state.staffAliases[0].is_default = true;
    }
    res.json(ok({ aliases: clone(state.staffAliases) }));
});

app.post('/staff/alias/set-default', (req, res) => {
    const id = toInt(req.body?.id, 0);
    state.staffAliases.forEach(item => {
        item.is_default = item.id === id;
    });
    res.json(ok({ aliases: clone(state.staffAliases) }));
});

app.post('/staff/alias/clear-all-default', (_req, res) => {
    state.staffAliases.forEach(item => {
        item.is_default = false;
    });
    res.json(ok({ aliases: clone(state.staffAliases) }));
});

app.get('/staff/alias/random-setting', (_req, res) => {
    res.json(
        ok({
            enabled: state.staffRandomSetting.enabled,
            data: clone(state.staffRandomSetting),
        })
    );
});

app.put('/staff/alias/random-setting', (req, res) => {
    state.staffRandomSetting = {
        enabled: Boolean(req.body?.enabled),
        selected_alias_ids: Array.isArray(req.body?.selected_alias_ids)
            ? req.body.selected_alias_ids.map(item => toInt(item, -1)).filter(item => item > 0)
            : [],
    };
    state.staffAliases.forEach(item => {
        item.in_random_pool = state.staffRandomSetting.selected_alias_ids.includes(item.id);
    });
    res.json(ok({ data: clone(state.staffRandomSetting) }));
});

// ---------------------------- 公开演示模板库 ----------------------------

app.get('/ticket-quality/templates/channels', (_req, res) => {
    const channels = Array.from(
        new Set(state.ticketTemplates.map(template => template.channel).filter(Boolean))
    ).sort();
    res.json(ok({ channels }));
});

app.get('/ticket-quality/templates', (req, res) => {
    const keyword = String(req.query.keyword || '')
        .trim()
        .toLowerCase();
    const channel = String(req.query.channel || '').trim();
    const page = Math.max(1, toInt(req.query.page, 1));
    const pageSize = Math.min(200, Math.max(1, toInt(req.query.pageSize, 50)));
    const filtered = state.ticketTemplates.filter(template => {
        if (channel && template.channel !== channel) return false;
        if (!keyword) return true;
        return [template.id, template.name, template.channel, template.scenario, template.body]
            .filter(Boolean)
            .some(value => String(value).toLowerCase().includes(keyword));
    });
    const start = (page - 1) * pageSize;
    res.json(
        ok({
            templates: clone(filtered.slice(start, start + pageSize)),
            total: filtered.length,
            page,
            pageSize,
        })
    );
});

app.post('/ticket-quality/templates', (req, res) => {
    const body = req.body || {};
    const id = String(body.id || '').trim();
    const name = String(body.name || '').trim();
    const channel = String(body.channel || '').trim();
    const templateBody = String(body.body || '').trim();
    if (!id || !name || !channel || !templateBody) {
        res.status(400).json({
            EPF_code: 4007,
            EPF_description: 'id、name、channel 和 body 为必填项',
        });
        return;
    }
    const template = {
        id,
        channel,
        groupName: body.groupName ? String(body.groupName) : channel,
        scenario: body.scenario ? String(body.scenario) : null,
        name,
        difficulty: body.difficulty ? String(body.difficulty) : null,
        outcome: body.outcome ? String(body.outcome) : null,
        publicReply: body.publicReply !== false,
        variables: Array.isArray(body.variables)
            ? body.variables.map(value => String(value).trim()).filter(Boolean)
            : [],
        body: templateBody,
        internalAction: body.internalAction ? String(body.internalAction) : null,
        recommendedNextAction: body.recommendedNextAction
            ? String(body.recommendedNextAction)
            : null,
        whenToUse: body.whenToUse ? String(body.whenToUse) : null,
        raw: body.raw && typeof body.raw === 'object' ? clone(body.raw) : {},
        sourceTitle: null,
        sourceCreatedAt: null,
        sourceMonth: null,
        updatedAt: nowIso(),
    };
    const existingIndex = state.ticketTemplates.findIndex(item => item.id === id);
    if (existingIndex >= 0) {
        state.ticketTemplates[existingIndex] = template;
    } else {
        state.ticketTemplates.unshift(template);
    }
    res.json(ok({ template: clone(template) }));
});

// ---------------------------- 快捷语相关 ----------------------------

app.get('/shortcut/list', (_req, res) => {
    // 保持和现有前端兼容：该接口返回数组而不是 { data: [] }
    res.json(clone(state.shortcuts));
});

app.post('/shortcut/add', (req, res) => {
    const nextId = (state.shortcuts[0]?.id || 0) + 1;
    const row = {
        id: nextId,
        type: String(req.body?.type || 'A'),
        title: String(req.body?.title || `快捷语-${nextId}`),
        uid: String(MOCK_USER.userid),
        content: String(req.body?.content || ''),
    };
    state.shortcuts.unshift(row);
    res.json(ok({ data: row }));
});

app.get('/shortcut/delete', (req, res) => {
    const id = toInt(req.query.id, 0);
    const title = String(req.query.title || '').trim();
    state.shortcuts = state.shortcuts.filter(item => {
        if (id > 0) return item.id !== id;
        if (title) return item.title !== title;
        return true;
    });
    res.json(ok({ id, title }));
});

// ---------------------------- AI 配置相关 ----------------------------

app.get('/ai-center/configs/:key', (req, res) => {
    const key = String(req.params.key || 'system_risk_control');
    const config = state.aiConfigs?.[key] ||
        defaultAiConfigs[key] || {
            key,
            name: key,
            prompt: 'mock config',
            enabled: false,
            config: {},
        };
    if (!state.aiConfigs) {
        state.aiConfigs = clone(defaultAiConfigs);
    }
    res.json(ok({ config: clone(config), data: { config: clone(config) } }));
});

app.put('/ai-center/configs/:key', (req, res) => {
    const key = String(req.params.key || 'system_risk_control');
    if (!state.aiConfigs) {
        state.aiConfigs = clone(defaultAiConfigs);
    }
    const prev = state.aiConfigs[key] || {
        key,
        name: key,
        prompt: 'mock config',
        enabled: false,
        config: {},
    };
    state.aiConfigs[key] = {
        ...prev,
        ...req.body,
        key,
        updatedAt: nowIso(),
        updatedBy: String(MOCK_USER.userid),
    };
    res.json(ok({ config: clone(state.aiConfigs[key]) }));
});

// ---------------------------- WIKI 绑定相关 ----------------------------

app.get('/wiki/userid', (req, res) => {
    const username = String(req.query.username || '').trim();
    if (!username) {
        res.json(ok({ userid: null }));
        return;
    }
    res.json(ok({ userid: 9527, username }));
});

app.get('/wiki/bindings/openid/:openid', (req, res) => {
    const openid = String(req.params.openid || MOCK_USER.openid);
    const data = state.wikiBindings.filter(item => item.openid === openid);
    res.json(ok({ data: clone(data) }));
});

app.get('/wiki/bindings/ecid/:ecid', (req, res) => {
    const ecid = String(req.params.ecid || MOCK_PLAYER.ecid);
    const data = state.wikiBindings.filter(item => item.ecid === ecid);
    res.json(ok({ data: clone(data) }));
});

app.get('/wiki/bindings/list', (_req, res) => {
    res.json(ok({ data: clone(state.wikiBindings) }));
});

app.get('/wiki/bindings/vercode', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    res.json(
        ok({
            ecid,
            verificationCode: '123456',
            expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        })
    );
});

app.post('/wiki/quick-bind', (req, res) => {
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    const user_id = toInt(req.body?.user_id, 9527);
    const user_name = String(req.body?.user_name || 'MockWikiUser');
    state.wikiBindings = state.wikiBindings.filter(item => item.ecid !== ecid);
    state.wikiBindings.push({
        ecid,
        user_id,
        user_name,
        bind_status: 'O',
        bound_at: nowText(),
        unbound_at: null,
        openid: MOCK_USER.openid,
    });
    res.json(ok({ message: '绑定成功(mock)' }));
});

app.post('/wiki/unbind', (req, res) => {
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    state.wikiBindings = state.wikiBindings.map(item => {
        if (item.ecid === ecid) {
            return {
                ...item,
                bind_status: 'X',
                unbound_at: nowText(),
            };
        }
        return item;
    });
    res.json(ok({ message: '解绑成功(mock)' }));
});

app.post('/wiki/admin/unbind', (req, res) => {
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    state.wikiBindings = state.wikiBindings.map(item => {
        if (item.ecid === ecid) {
            return {
                ...item,
                bind_status: 'X',
                unbound_at: nowText(),
            };
        }
        return item;
    });
    res.json(ok({ message: '管理员解绑成功(mock)' }));
});

// ---------------------------- EC 小助手（QQ-RL-BOT）快捷绑定 ----------------------------

// 内存态：code -> ecid（仅 mock 调试用，进程重启即清空，不含真实业务数据）
const botBindCodes: Record<string, string> = {};

app.get('/botbind/vercode', (req, res) => {
    const ecid = String(req.query.ecid || MOCK_PLAYER.ecid);
    const code = String(Math.floor(Math.random() * 900000) + 100000);
    botBindCodes[code] = ecid;
    res.json(
        ok({
            data: {
                code: Number(code),
                ecid,
                expireTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
            },
        })
    );
});

app.post('/botbind/redeem', (req, res) => {
    const code = String(req.body?.code || '');
    const ecid = botBindCodes[code];
    if (!ecid) {
        res.json({
            EPF_code: 1002,
            EPF_description: '验证码错误或已被使用',
            message: '验证码无效或已过期',
        });
        return;
    }
    delete botBindCodes[code];
    res.json(ok({ data: { ecid } }));
});

app.get('/botbind/ecid-status', (req, res) => {
    const ecid = String(req.query.ecid || '');
    // mock：仅 MOCK_PLAYER.ecid 视为已绑定 UC（正常态），其余返回 false
    res.json(ok({ data: { bound: ecid === MOCK_PLAYER.ecid } }));
});

// ---------------------------- 邮件验证 / 账号恢复 ----------------------------

app.post('/email-verification/send', (_req, res) => {
    res.json(ok({ message: '验证邮件发送成功(mock)' }));
});

app.post('/email-verification/verify', (_req, res) => {
    res.json(
        ok({
            message: '邮箱验证成功(mock)',
            action: 'reset_password',
            ecid: MOCK_PLAYER.ecid,
        })
    );
});

app.post('/account/recovery', (_req, res) => {
    res.json(ok({ message: '找回请求已发送(mock)' }));
});

// ---------------------------- 代理接口 ----------------------------

app.get('/proxy/bilibili/convert-b23-link', (req, res) => {
    const url = String(req.query.url || 'https://b23.tv/mock');
    res.json(
        ok({ url: 'https://www.bilibili.com/video/BV1xx411c7mD', bv: 'BV1xx411c7mD', source: url })
    );
});

app.post('/proxy/bilibili/x/web-interface/card', (req, res) => {
    const mid = String(req.body?.mid || '10086');
    res.json(
        ok({
            data: {
                card: {
                    name: `MockUP-${mid}`,
                },
                name: `MockUP-${mid}`,
            },
        })
    );
});

app.get('/proxy/bilibili/video/:bv', (req, res) => {
    const bv = String(req.params.bv || 'BV1xx411c7mD');
    res.json(
        ok({
            bvid: bv,
            title: 'Mock 视频标题',
            up: 'MockUP',
            playCount: 12345,
            likeCount: 678,
            pubdate: nowText(),
        })
    );
});

app.get('/proxy/douyin/convert-link', (req, res) => {
    const url = String(req.query.url || 'https://v.douyin.com/mock');
    const awemeId = '7639301613173083435';
    res.json(
        ok({
            url: `https://www.douyin.com/video/${awemeId}`,
            awemeId,
            source: url,
        })
    );
});

app.get('/proxy/douyin/video/:awemeId', (req, res) => {
    const awemeId = String(req.params.awemeId || '7639301613173083435');
    res.json(
        ok({
            awemeId,
            title: 'Mock 抖音视频标题',
            up: 'Mock抖音作者',
            coverUrl: null,
            videoUrl: `https://www.douyin.com/video/${awemeId}`,
            pubdate: '',
            playerUrl: `https://open.douyin.com/player/video?vid=${awemeId}&autoplay=0`,
        })
    );
});

app.get('/proxy/docs/:name', (req, res) => {
    const name = String(req.params.name || 'Document');
    const markdown = `# ${name}\n\n这是 mock 后端返回的文档内容。\n\n- 目标：让前端 demo 可直接运行\n- 数据：最小可用\n- 环境：mock backend`;
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.status(200).send(markdown);
});

// ---------------------------- tlgift 相关 ----------------------------

app.get('/tlgift/me', (_req, res) => {
    res.json(
        ok({
            data: {
                openid: MOCK_USER.openid,
                primogems: Number(state.tlgift.balances[MOCK_USER.openid] || 0),
            },
        })
    );
});

app.get('/tlgift/logs', (req, res) => {
    const openidOrAlias = String(req.query.openid || MOCK_USER.openid);
    const openid =
        state.tlgift.aliases.find(item => item.alias === openidOrAlias)?.openid || openidOrAlias;
    const list = state.tlgift.logs.filter(row => row.openid === openid);
    res.json(ok({ data: clone(list) }));
});

app.get('/tlgift/items', (_req, res) => {
    res.json(ok({ data: clone(state.tlgift.items) }));
});

app.get('/tlgift/alias-options', (_req, res) => {
    res.json(ok({ data: clone(state.tlgift.aliases.map(item => item.alias)) }));
});

app.get('/tlgift/aliases', (_req, res) => {
    res.json(ok({ data: clone(state.tlgift.aliases) }));
});

app.post('/tlgift/aliases', (req, res) => {
    const alias = String(req.body?.alias || '').trim();
    const openid = String(req.body?.openid || '').trim();
    if (alias && openid) {
        state.tlgift.aliases = state.tlgift.aliases.filter(item => item.alias !== alias);
        state.tlgift.aliases.push({ alias, openid });
    }
    res.json(ok({ data: clone(state.tlgift.aliases) }));
});

app.delete('/tlgift/aliases/:alias', (req, res) => {
    const alias = decodeURIComponent(String(req.params.alias || ''));
    state.tlgift.aliases = state.tlgift.aliases.filter(item => item.alias !== alias);
    res.json(ok({ alias }));
});

app.put('/tlgift/balance', (req, res) => {
    const openidOrAlias = String(req.body?.openid || '').trim();
    const openid =
        state.tlgift.aliases.find(item => item.alias === openidOrAlias)?.openid || openidOrAlias;
    const amount = Number(req.body?.amount || 0);
    state.tlgift.balances[openid] = amount;
    state.tlgift.logs.unshift({
        id: Date.now(),
        openid,
        type: 'adjust',
        amount,
        product_id: null,
        ecid: null,
        operator: String(MOCK_USER.userid),
        quantity: null,
        created_at: nowText(),
    });
    res.json(ok({ data: { openid, amount } }));
});

app.get('/tlgift/balance', (req, res) => {
    const openidOrAlias = String(req.query.openid || MOCK_USER.openid).trim();
    const openid =
        state.tlgift.aliases.find(item => item.alias === openidOrAlias)?.openid || openidOrAlias;
    res.json(
        ok({
            data: Number(state.tlgift.balances[openid] || 0),
            openid,
        })
    );
});

app.post('/tlgift/consume', (req, res) => {
    const itemId = String(req.body?.itemId || '');
    const quantity = toInt(req.body?.quantity, 1);
    const ecid = String(req.body?.ecid || MOCK_PLAYER.ecid);
    const product = state.tlgift.items.find(item => item.id === itemId);
    const price = Number(product?.price || 0);
    const cost = price * quantity;
    const current = Number(state.tlgift.balances[MOCK_USER.openid] || 0);
    state.tlgift.balances[MOCK_USER.openid] = Math.max(0, current - cost);

    state.tlgift.logs.unshift({
        id: Date.now(),
        openid: MOCK_USER.openid,
        type: 'consume',
        amount: -cost,
        product_id: itemId,
        ecid,
        operator: String(MOCK_USER.userid),
        quantity,
        created_at: nowText(),
    });

    if (product) {
        product.sales = Number(product.sales || 0) + quantity;
        product.total_remaining = Math.max(0, Number(product.total_remaining || 0) - quantity);
        product.user_remaining = Math.max(0, Number(product.user_remaining || 0) - quantity);
    }

    res.json(
        ok({
            data: {
                openid: MOCK_USER.openid,
                itemId,
                quantity,
                cost,
                balance: state.tlgift.balances[MOCK_USER.openid],
            },
        })
    );
});

app.post('/tlgift/items', (req, res) => {
    const payload = req.body || {};
    const row = {
        id: String(payload.id || `mock-item-${Date.now()}`),
        title: String(payload.title || '新原石商品'),
        price: Number(payload.price || 1),
        total_limit: Number(payload.total_limit || 0),
        person_limit: Number(payload.person_limit || 0),
        user_limit: Number(payload.user_limit || 0),
        total_remaining: Number(payload.total_limit || 0),
        user_remaining: Number(payload.user_limit || 0),
        sales: Number(payload.sales || 0),
        json: payload.json ? String(payload.json) : null,
    };
    state.tlgift.items.push(row);
    res.json(ok({ data: row }));
});

app.put('/tlgift/items/:id', (req, res) => {
    const id = decodeURIComponent(String(req.params.id || ''));
    const idx = state.tlgift.items.findIndex(item => item.id === id);
    if (idx >= 0) {
        state.tlgift.items[idx] = {
            ...state.tlgift.items[idx],
            ...req.body,
            id,
        };
    }
    res.json(ok({ id }));
});

app.delete('/tlgift/items/:id', (req, res) => {
    const id = decodeURIComponent(String(req.params.id || ''));
    state.tlgift.items = state.tlgift.items.filter(item => item.id !== id);
    res.json(ok({ id }));
});

app.get('/tlgift/items/:id/person-remaining', (req, res) => {
    const id = String(req.params.id || '');
    const item = state.tlgift.items.find(row => row.id === id);
    const value = item ? Number(item.person_limit || 0) : 0;
    res.json(ok({ data: value }));
});

app.post('/tlgift/items/load-from-csv', (_req, res) => {
    res.json(ok({ message: 'CSV 模板数据已加载(mock)' }));
});

app.post('/tlgift/items/upload-csv', (_req, res) => {
    res.json(ok({ message: 'CSV 上传解析成功(mock)' }));
});

// ---------------------------- 游戏数据查询 ----------------------------

app.get('/ec/gamedata/matches', (req, res) => {
    const game = String(req.query.game || 'runelegend');
    const page = parseInt(String(req.query.page || '1'));
    const pageSize = parseInt(String(req.query.pageSize || '10'));

    const mockMatches = Array.from({ length: 5 }, (_, i) => ({
        _id: `match_${i}`,
        sessionId: `session_${Date.now()}_${i}`,
        gameType: `${game}_mode_${i % 3}`,
        mapName: `$$${game}.map.${i}$$`,
        gameMode: `${game}_mode_${i % 3}`,
        startTime: new Date(Date.now() - i * 86400000).toISOString(),
        endTime: new Date(Date.now() - i * 86400000 + 1800000).toISOString(),
        totalPlayers: 4 + (i % 4),
        win: i % 2 === 0,
        difficulty: ['NORMAL', 'HARD', 'HELL'][i % 3],
        levelPassed: 3 + (i % 5),
        levelTotal: 6,
    }));

    res.json(
        ok({
            data: mockMatches.slice((page - 1) * pageSize, page * pageSize),
            pagination: {
                page,
                pageSize,
                total: mockMatches.length,
            },
        })
    );
});

app.get('/ec/gamedata/match-detail', (req, res) => {
    const sessionId = String(req.query.sessionId || '');
    if (!sessionId) {
        res.json({ EPF_code: 2001, EPF_description: '缺少参数' });
        return;
    }

    const mockPlayers = [
        {
            ecId: 'player1',
            playerAlias: 'MockPlayer1',
            winTeam: true,
            kills: 15,
            fellDownTimes: 2,
            totemTimes: 1,
            totalAttack: 50,
            totalDamaged: 30,
            finalScore: 120,
            addCoins: 50,
        },
        {
            ecId: 'player2',
            playerAlias: 'MockPlayer2',
            winTeam: true,
            kills: 12,
            fellDownTimes: 1,
            totemTimes: 0,
            totalAttack: 45,
            totalDamaged: 25,
            finalScore: 100,
            addCoins: 45,
        },
        {
            ecId: 'player3',
            playerAlias: 'MockPlayer3',
            winTeam: false,
            kills: 8,
            fellDownTimes: 3,
            totemTimes: 2,
            totalAttack: 35,
            totalDamaged: 40,
            finalScore: 60,
            addCoins: 20,
        },
    ];

    res.json(
        ok({
            data: {
                match: {
                    _id: 'detail_match_1',
                    sessionId,
                    gameType: 'runelegend_mode_0',
                    mapName: '$$runelegend.map.1$$',
                    gameMode: 'runelegend_mode_0',
                    startTime: new Date(Date.now() - 3600000).toISOString(),
                    endTime: new Date().toISOString(),
                    totalPlayers: 3,
                    win: true,
                    difficulty: 'HARD',
                    levelPassed: 5,
                    levelTotal: 6,
                },
                players: mockPlayers,
            },
        })
    );
});

app.get('/ec/gamedata/stats', (req, res) => {
    const ecid = String(req.query.ecid || '');
    if (!ecid) {
        res.json({ EPF_code: 2001, EPF_description: '缺少参数' });
        return;
    }
    res.json(
        ok({
            data: {
                bedwars: {
                    coin: 50000,
                    fragment: 1200,
                    key: 45,
                    destroyBed: 350,
                    totalKill: 2800,
                    totalWin: 180,
                },
                skywars: {
                    coin: 30000,
                    fragment: 800,
                    key: 25,
                },
            },
        })
    );
});

app.get('/ec/gamedata/score', (req, res) => {
    const ecid = String(req.query.ecid || '');
    if (!ecid) {
        res.json({ EPF_code: 2001, EPF_description: '缺少参数' });
        return;
    }
    res.json(
        ok({
            data: {
                weekly: 289,
                monthly: 289,
                forever: 10539,
            },
        })
    );
});

// ---------------------------- 图片辅助接口 ----------------------------

app.post('/utils/image/fetch-to-public', (_req, res) => {
    res.json(ok({ url: `${FRONTEND_USER_URL}/image/notFound.png` }));
});

app.post('/utils/image/upload-local', (_req, res) => {
    res.json(ok({ url: `${FRONTEND_USER_URL}/image/notFound.png` }));
});

// ---------------------------- 兜底路由 ----------------------------

const buildFallbackData = (path, method) => {
    if (path.includes('/list')) return [];
    if (path.includes('/count')) return { count: 0 };
    if (path.includes('/detail')) return {};
    if (method === 'GET') return {};
    return { message: 'mock success' };
};

app.use((req, res) => {
    res.json(
        ok({
            mock: true,
            path: req.path,
            method: req.method,
            data: buildFallbackData(req.path, req.method),
        })
    );
});

export { app };

if (require.main === module) {
    app.listen(PORT, HOST, () => {
        console.log(`[mock-backend] running at http://${HOST}:${PORT}`);
    });
}
