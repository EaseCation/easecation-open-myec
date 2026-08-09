export type TicketActionContextKind =
    | 'rp_punishment_applied'
    | 'ag_account_restored'
    | 'ag_account_status_checked'
    | 'quick_action_completed';

export type TicketActionContext = {
    tid?: string;
    kind: TicketActionContextKind;
    action?: string;
    ecid?: string;
    target?: string;
    reason?: string;
    punishmentType?: string;
    violationType?: string;
    durationHours?: string;
    displayToPlayer?: boolean;
    resultSummary?: string;
    ruleRef?: string;
    standard?: string;
    restoreScope?: string;
    accountStatus?: string;
    createdAt: string;
};

const storageKey = (tid?: string) => `ticket-action-context:${tid || 'unknown'}`;
export const ticketActionContextEvent = 'ticket-action-context-updated';

export const saveTicketActionContext = (context: TicketActionContext): void => {
    if (typeof window === 'undefined') return;
    const key = storageKey(context.tid);
    const current = loadTicketActionContexts(context.tid);
    const next = [context, ...current].slice(0, 8);
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(ticketActionContextEvent, { detail: context }));
};

export const loadTicketActionContexts = (tid?: string): TicketActionContext[] => {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(storageKey(tid));
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        window.localStorage.removeItem(storageKey(tid));
        return [];
    }
};

export const buildFastActionContext = (params: {
    tid?: string;
    action?: string;
    ecid?: string;
    values: Record<string, unknown>;
}): TicketActionContext => {
    const action = params.action || 'unknown';
    const reason = typeof params.values.reason === 'string' ? params.values.reason : '';
    const punishmentType = typeof params.values.type === 'string' ? params.values.type : '';
    const violationType = typeof params.values.violation_type === 'string' ? params.values.violation_type : '';
    const ruleRef = typeof params.values.rule_ref === 'string' ? params.values.rule_ref : reason;
    const standard = typeof params.values.standard === 'string' ? params.values.standard : '';
    const durationHours =
        params.values.value == null || punishmentType === 'warn' || punishmentType === 'overwatch'
            ? ''
            : String(params.values.value);
    if (action === 'punish') {
        return {
            tid: params.tid,
            kind: 'rp_punishment_applied',
            action,
            ecid: params.ecid,
            target: params.ecid,
            reason,
            punishmentType,
            violationType,
            durationHours,
            resultSummary:
                punishmentType === 'warn'
                    ? '已完成警告处理'
                    : punishmentType === 'overwatch'
                      ? '已加入监管观察'
                      : '已完成处罚处理',
            ruleRef,
            standard,
            createdAt: new Date().toISOString(),
        };
    }
    if (action === 'unban' || action === 'unmute') {
        return {
            tid: params.tid,
            kind: 'ag_account_restored',
            action,
            ecid: params.ecid,
            target: params.ecid,
            reason,
            restoreScope: action === 'unban' ? '账号封禁已解除/修正' : '账号禁言已解除/修正',
            resultSummary: action === 'unban' ? '账号处罚已解除或修正' : '账号禁言已解除或修正',
            displayToPlayer: Boolean(params.values.display_to_player),
            createdAt: new Date().toISOString(),
        };
    }
    return {
        tid: params.tid,
        kind: 'quick_action_completed',
        action,
        ecid: params.ecid,
        target: params.ecid,
        reason,
        resultSummary: `已执行快捷动作：${action}`,
        createdAt: new Date().toISOString(),
    };
};
