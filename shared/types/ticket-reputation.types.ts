/**
 * 工单信誉分状态
 */
export enum ReputationStatus {
    /** 正常：80-100 分 */
    Normal = 'NORMAL',
    /** 提醒：60-79 分 */
    Warning = 'WARNING',
    /** 限制：0-59 分 */
    Restricted = 'RESTRICTED',
}

/**
 * 工单信誉分变动类型
 */
export enum ReputationActionType {
    /** 举报属实 */
    ReportConfirmed = 'REPORT_CONFIRMED',
    /** 主动补充有效证据 */
    AddEvidence = 'ADD_EVIDENCE',
    /** 30 天无违规自动恢复 */
    AutoRecover = 'AUTO_RECOVER',
    /** 管理员手动加分 */
    AdminAdd = 'ADMIN_ADD',
    /** 重复提交同一件事 */
    DuplicateSubmit = 'DUPLICATE_SUBMIT',
    /** 乱举报、举报内容明显不真实 */
    FalseReport = 'FALSE_REPORT',
    /** 工单刷屏、发无意义内容 */
    Spam = 'SPAM',
    /** 工单里骂人、攻击工作人员 */
    AbusiveContent = 'ABUSIVE_CONTENT',
    /** 泄露隐私、违法信息、严重虚假内容 */
    SevereViolation = 'SEVERE_VIOLATION',
    /** 皇太子大赦 */
    Amnesty = 'AMNESTY',
    /** 管理员手动扣分 */
    AdminDeduct = 'ADMIN_DEDUCT',
}

/**
 * 工单信誉分记录（兼容现有结构）
 */
export interface TicketReputation {
    /** 玩家 ECID */
    ecid: string;
    /** 信誉分（0-100） */
    score: number;
    /** 信誉状态 */
    status: ReputationStatus;
    /** 最后更新时间 */
    updated_at: string;
}

/**
 * 工单信誉分变动日志（兼容现有结构）
 */
export interface TicketReputationLog {
    /** 日志 ID */
    id: number;
    /** 玩家 ECID */
    ecid: string;
    /** 分值变动 */
    delta: number;
    /** 变动前分数 */
    scoreBefore: number;
    /** 变动后分数 */
    scoreAfter: number;
    /** 变动原因 */
    reason: string;
    /** 来源 */
    source: string;
    /** 外部引用 */
    externalRef: string | null;
    /** 操作人 */
    operator: string | null;
    /** 创建时间 */
    createdAt: string;
}

/**
 * 信誉分状态详情（面向用户展示）
 */
export interface ReputationStatusDto {
    /** 当前分数 */
    score: number;
    /** 信誉状态 */
    status: ReputationStatus;
    /** 状态对玩家显示的文案 */
    statusText: string;
    /** 是否可以提交工单 */
    canSubmit: boolean;
    /** 提交前是否需要显示提醒弹窗 */
    showWarning: boolean;
    /** 提醒弹窗文案 */
    warningText?: string;
}

/**
 * 管理员手动调整信誉分请求
 */
export interface AdminAdjustReputationDto {
    /** 目标玩家 ECID */
    ecid: string;
    /** 分值变动（正为加分，负为扣分） */
    scoreChange: number;
    /** 变动类型 */
    actionType: ReputationActionType;
    /** 变动原因 */
    reason: string;
    /** 关联工单 ID */
    relatedTid?: number;
}
