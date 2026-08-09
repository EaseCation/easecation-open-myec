/**
 * 特殊通道工单的唯一配置来源。
 *
 * `code` 会直接写入既有 ticket.type（当前列宽为 char(2)），因此发布后不得复用或删除。
 */
export type SpecialTicketChannel = {
    readonly code: string;
    readonly name: string;
    readonly purpose: string;
    readonly playerNotice?: string;
    readonly templateFields: readonly string[];
    readonly maxActive: number;
    readonly finalConfirmationNotice?: string;
    readonly notices: readonly string[];
};

export const SPECIAL_TICKET_CHANNELS = [
    {
        code: 'S1', // S 特殊长期 T 临时
        name: '综合部主管直通通道',
        purpose: '用于解决多次提交工单无法解决的疑难杂症',
        playerNotice:
            '提示：综合部主管8月全月休假，所有工单9月初集中处理。当前由负责任务安排和统筹的部门(综合管理部)主管代为处理。',
        templateFields: [
            '请三句话以内概括你遇到的问题',
            '请三句话以内说明你想要的解决方案（如涉及商品补偿，请准确告知商品名称和数量）',
            '请提供现有的补充证据',
            '你还有什么其他想要说的吗？',
        ],
        // -1 不限制；0 表示关闭提交但仍在玩家端展示通道；正整数表示所有未完结工单的总上限。
        maxActive: 30,
        finalConfirmationNotice:
            '我知晓如果在非必需的情况下使用特殊通道会导致**永久丧失全部类型工单发起权限**（含普通工单）且所有历史关联的 ECID **永久标记为不予以服务的对象**。这代表我们的客服代表在未来您发起的任何工单直接 **无理由拒绝** 您的任何请求。',
        notices: [
            '很感谢你与我取得联系，我会尽我所能**一次性解决问题**',
            '我在国外可能有时差且我并非全职员工，因此我可能**回复较慢**，敬请谅解，目前回复时间至少 3 个工作日以上',
            '请再次确认你已经**撤销了其他所有同话题相关工单**',
            '请**文明用语**，我是在这里全力帮助您的，请勿对我进行辱骂',
            '我的本职工作是行政管理，也就是管开发和客服们的，但是我对于游戏内容本身的了解较少，如果有误解或者需要多问您几个问题请您海涵',
            '我不会直接修改代码，因此不能直接修复 BUG 或者机制，但是如有需要，我一定会**一直追踪开发进度**，开发完成前我**不关闭工单**',
            '我**不负责判定外挂**，请不要让我判断一个东西是不是外挂。',
        ],
    },
    {
        code: 'T1',
        name: '天坑补发通道',
        purpose: '用于申请天坑背包物品丢失的补发',
        templateFields: [
            '您的账号信息',
            '大概的丢失时间（每次申请只处理一个时间段）',
            '尽可能详细地列出你丢失的物品名称和数量',
            '丢失之前您的行为（如：更换游戏房间）',
            '你还有什么其他想要说的吗？',
        ],
        // -1 不限制；0 表示关闭提交但仍在玩家端展示通道；正整数表示所有未完结工单的总上限。
        maxActive: -1,
        finalConfirmationNotice:
            '天坑 BUG 反馈与建议请在反馈中心提出。我们已经安排了专员进行处理，请勿通过工单提交',
        notices: [
            '请您尽可能提交完整的物品信息，发生时间和详细情况，信息越完整越易于补发审核通过',
            '当信息不足时，客服人员可能会向您申请补充更多相关信息以核实情况',
            '审核通过后，相关物品会通过邮件发送至您的邮箱，请注意在30天内查收',
            '同一工单内仅能同时审核一个时间段的物品丢失情况，审核完成后可继续补充另一时间段信息',
        ],
    },
] as const satisfies readonly SpecialTicketChannel[];

export type SpecialTicketChannelCode = (typeof SPECIAL_TICKET_CHANNELS)[number]['code'];

export const getSpecialTicketChannel = (code?: string): SpecialTicketChannel | undefined =>
    SPECIAL_TICKET_CHANNELS.find(channel => channel.code === code);

export const isSpecialTicketChannel = (code?: string): code is SpecialTicketChannelCode =>
    Boolean(getSpecialTicketChannel(code));

export const buildSpecialTicketChannelDescription = (channel: SpecialTicketChannel): string =>
    channel.playerNotice ? `${channel.purpose}。${channel.playerNotice}` : channel.purpose;

export const buildSpecialTicketFirstRoundNotices = (channel: SpecialTicketChannel): string[] => [
    `我确认我是为了：${channel.purpose} 而提交本工单。`,
    '我知晓特殊工单的处理是**最终裁决**，我不得围绕同一个话题再次发起任何工单，否则我有可能**丧失工单发起权限**。',
    '我知道我应该立刻**撤销同一话题的普通工单**并把普通工单号作为附加信息提供在特殊工单中。',
    '该工单**不支持主动撤回**。',
];

export const SPECIAL_TICKET_UI_COPY = {
    accountChoice: '关联账号类型',
    boundAccount: '已绑定账号',
    unboundAccount: '未绑定账号',
    unboundAccountHint: '请填写一个存在但未绑定到当前 OpenID 的其他账号。',
    specialTitle: '工单标题',
    specialTitleHint: '提交后会自动添加通道名称前缀。',
    firstRoundTitle: '提交前确认（1/{count}）',
    secondRoundTitle: '通道须知确认（2/{count}）',
    finalConfirmationTitle: '最终确认（3/3）',
    finalConfirmationSubmit: '我已知晓后果，确认发起',
    confirmAll: '请勾选全部内容后继续',
    scrollForMore: '请下滑继续查看',
    specialGroupTitle: '特殊通道工单',
    specialGroupDescription: '仅限确有必要的疑难问题使用，提交后将直通指定负责人。',
    specialTicketTag: '特殊通道工单',
    ownerOnlyNotice: '该特殊通道工单仅可由指定负责人处理。',
    activeTicketCount: '当前正在处理 {count} 张工单',
    activeTicketCountWithLimit: '当前正在处理 {count} 张工单', // {count} / {max}
    activeTicketLimitReached: '该通道繁忙，暂时无法发起新工单。',
    creatorActiveTicketExists:
        '你在该特殊通道已有一张开启中的工单。该通道由同一位负责人处理，请直接在上一张工单中继续反馈，无需重复提交。',
    continueInActiveTicket: '前往上一张工单继续反馈',
    reservationNotice: '系统已临时为你保留一个提交名额，30 分钟内有效；请在有效期内完成提交。',
} as const;
