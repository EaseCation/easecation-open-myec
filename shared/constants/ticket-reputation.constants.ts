import { ReputationActionType, ReputationStatus } from '../types/ticket-reputation.types';

/** 信誉分满分 */
export const REPUTATION_MAX_SCORE = 100;

/** 信誉分最低分 */
export const REPUTATION_MIN_SCORE = 0;

/** 正常状态最低分 */
export const REPUTATION_NORMAL_THRESHOLD = 80;

/** 提醒状态最低分 */
export const REPUTATION_WARNING_THRESHOLD = 60;

/**
 * 根据分数计算信誉状态（担保型）
 * 80-100: 正常 - 可正常提交工单，可申请复核、减刑
 * 60-79: 提醒 - 申请减刑、解封等操作时需更谨慎
 * 1-59: 高风险 - 减刑、解封、重复争议类申请将严格审核
 * 0: 信用耗尽 - 常规申诉、减刑、重复争议类工单原则上不再受理
 */
export const getReputationStatus = (score: number): ReputationStatus => {
    if (score >= REPUTATION_NORMAL_THRESHOLD) return ReputationStatus.Normal;
    if (score >= REPUTATION_WARNING_THRESHOLD) return ReputationStatus.Warning;
    return ReputationStatus.Restricted;
};

/**
 * 信誉状态对玩家显示的文案（担保型）
 */
export const REPUTATION_STATUS_TEXT_MAP: Record<ReputationStatus, string> = {
    [ReputationStatus.Normal]: '信誉良好，可正常申请复核、减刑',
    [ReputationStatus.Warning]: '信誉提醒，申请减刑、解封等操作时需更谨慎',
    [ReputationStatus.Restricted]: '信誉分较低，减刑、解封、重复争议类申请将严格审核',
};

/**
 * 信誉分耗尽时的文案
 */
export const REPUTATION_EXHAUSTED_TEXT = '您的工单信誉分已耗尽，常规申诉、减刑、重复争议类工单不再受理。如有重大问题，请联系客服。';

/**
 * 提醒状态弹窗文案（担保型）
 */
export const REPUTATION_WARNING_POPUP_TEXT =
    '您的工单信誉分较低，请谨慎申请减刑、解封等操作。\n恶意申诉、虚假申诉、伪造证据等行为将扣除信誉分。';

/**
 * 扣分规则配置（担保型）
 */
export const REPUTATION_ADD_RULES: Record<
    ReputationActionType,
    { score: number; label: string }
> = {
    // 工单违规扣分
    [ReputationActionType.FalseReport]: { score: -15, label: '恶意举报' },
    [ReputationActionType.DuplicateSubmit]: { score: -10, label: '重复提交' },
    [ReputationActionType.AbusiveContent]: { score: -25, label: '辱骂工作人员' },
    [ReputationActionType.Spam]: { score: -20, label: '工单刷屏' },
    [ReputationActionType.SevereViolation]: { score: -40, label: '伪造证据/泄露隐私/违法违规' },

    // 处罚减免担保扣分（由管理员手动操作）
    [ReputationActionType.AdminDeduct]: { score: 0, label: '管理员手动扣分' },

    // 恢复（仅限特殊情况）
    [ReputationActionType.AdminAdd]: { score: 0, label: '管理员手动恢复' },

    // 不再使用
    [ReputationActionType.ReportConfirmed]: { score: 0, label: '举报属实（不再自动加分）' },
    [ReputationActionType.AddEvidence]: { score: 0, label: '补充证据（不再自动加分）' },
    [ReputationActionType.AutoRecover]: { score: 0, label: '自动恢复（不再使用）' },
    [ReputationActionType.Amnesty]: { score: 0, label: '大赦' },
};

/**
 * 限制状态下每 24 小时最多提交的举报工单数
 */
export const REPUTATION_RESTRICTED_DAILY_REPORT_LIMIT = 1;

/**
 * 信誉分变动类型中，管理员操作的类型集合
 */
export const ADMIN_REPUTATION_ACTIONS = new Set([
    ReputationActionType.AdminAdd,
    ReputationActionType.AdminDeduct,
]);

/**
 * 信誉分变动类型中，系统自动操作的集合（担保型：不自动操作）
 */
export const SYSTEM_REPUTATION_ACTIONS = new Set([
    // 担保型信誉分不自动操作
]);
