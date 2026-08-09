export type PunishmentFastActionType = 'warn' | 'mute' | 'hack' | 'ban' | 'overwatch';

export type PunishmentStandard = {
    id: string;
    label: string;
    category: 'language' | 'behavior';
    keywords: string[];
    ruleRef: string;
    baseAction: PunishmentFastActionType;
    baseHours?: number;
    actionReason: string;
    standard: string;
    note?: string;
};

export type PunishmentSuggestion = {
    standardId: string;
    violationType: string;
    ruleRef: string;
    action: PunishmentFastActionType;
    hours?: number;
    standard: string;
    reason: string;
};

const PUBLIC_DEMO_STANDARD: PunishmentStandard = {
    id: 'demo_manual_review',
    label: '演示人工复核',
    category: 'behavior',
    keywords: [],
    ruleRef: '公开演示规则',
    baseAction: 'warn',
    actionReason: '公开演示环境不执行真实处罚',
    standard: '此处仅演示工作流，真实处罚标准不随开源版本分发。',
};

export const PUNISHMENT_DURATION_PRESETS: readonly string[] = [];
export const PUNISHMENT_STANDARDS: PunishmentStandard[] = [PUBLIC_DEMO_STANDARD];

export const matchPunishmentStandard = (_value: string): PunishmentStandard | undefined => undefined;

const buildDemoSuggestion = (): PunishmentSuggestion => ({
    standardId: PUBLIC_DEMO_STANDARD.id,
    violationType: PUBLIC_DEMO_STANDARD.label,
    ruleRef: PUBLIC_DEMO_STANDARD.ruleRef,
    action: PUBLIC_DEMO_STANDARD.baseAction,
    standard: PUBLIC_DEMO_STANDARD.standard,
    reason: PUBLIC_DEMO_STANDARD.actionReason,
});

export const getPunishmentStandardOptions = () =>
    PUNISHMENT_STANDARDS.map(item => ({ value: item.id, label: item.label }));

export const getPunishmentSuggestionByStandardId = (
    _standardId: string,
    _historyCount = 0
): PunishmentSuggestion => buildDemoSuggestion();

export const inferPunishmentStandard = (
    _text: string,
    _historyCount = 0,
    _structuredViolationType = ''
): PunishmentSuggestion => buildDemoSuggestion();
