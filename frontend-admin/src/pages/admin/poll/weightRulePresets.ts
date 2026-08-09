import { gLang } from '@common/language';
import { PollWeightRuleInput } from '@ecuc/shared/types/poll.types';

const STORAGE_KEY = 'poll_weight_rule_presets';

export type WeightRulePreset = {
    id: string;
    name: string;
    /** 内置预设不可删除、不写入本地存储 */
    builtin?: boolean;
    rules: PollWeightRuleInput[];
};

/** 去掉服务端 id，避免套用预设时误更新旧规则 */
export const stripWeightRuleIds = (rules: PollWeightRuleInput[]): PollWeightRuleInput[] =>
    rules.map(({ id: _id, ...rule }) => ({
        ...rule,
        eventKey: rule.eventKey ?? null,
        comparisonValue: rule.comparisonValue ?? null,
    }));

/** 内置「预设1」：低等级 / 高 VIP / 低信誉 / 处罚 */
export const buildBuiltinWeightRulePresets = (): WeightRulePreset[] => [
    {
        id: 'builtin-preset-1',
        name: gLang('poll.admin.weightPreset1'),
        builtin: true,
        rules: [
            {
                eventName: gLang('poll.admin.weightEventName.level'),
                eventType: 'LEVEL',
                eventKey: null,
                operator: 'LTE',
                comparisonValue: '30',
                multiplierExpression: '0.5',
            },
            {
                eventName: gLang('poll.admin.weightEventName.vipLevel'),
                eventType: 'VIP_LEVEL',
                eventKey: null,
                operator: 'GTE',
                comparisonValue: '3',
                multiplierExpression: '1.5',
            },
            {
                eventName: gLang('poll.admin.weightEventName.reputation'),
                eventType: 'REPUTATION',
                eventKey: null,
                operator: 'LTE',
                comparisonValue: '81',
                multiplierExpression: '0.4',
            },
            {
                eventName: gLang('poll.admin.weightEventName.punishment'),
                eventType: 'PUNISHMENT',
                eventKey: null,
                operator: 'HAS',
                comparisonValue: null,
                multiplierExpression: '0.5',
            },
        ],
    },
];

const isValidStoredRule = (rule: unknown): rule is PollWeightRuleInput => {
    if (!rule || typeof rule !== 'object') return false;
    const r = rule as Record<string, unknown>;
    return (
        typeof r.eventName === 'string' &&
        typeof r.eventType === 'string' &&
        typeof r.operator === 'string' &&
        typeof r.multiplierExpression === 'string'
    );
};

export const loadLocalWeightRulePresets = (): WeightRulePreset[] => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter(
                (item): item is WeightRulePreset =>
                    !!item &&
                    typeof item === 'object' &&
                    typeof (item as WeightRulePreset).id === 'string' &&
                    typeof (item as WeightRulePreset).name === 'string' &&
                    Array.isArray((item as WeightRulePreset).rules) &&
                    (item as WeightRulePreset).rules.every(isValidStoredRule)
            )
            .map(item => ({
                id: item.id,
                name: item.name,
                rules: stripWeightRuleIds(item.rules),
            }));
    } catch {
        return [];
    }
};

const persistLocalPresets = (presets: WeightRulePreset[]) => {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(
            presets.map(preset => ({
                id: preset.id,
                name: preset.name,
                rules: stripWeightRuleIds(preset.rules),
            }))
        )
    );
};

export const saveLocalWeightRulePreset = (
    name: string,
    rules: PollWeightRuleInput[]
): WeightRulePreset => {
    const trimmed = name.trim();
    const preset: WeightRulePreset = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: trimmed,
        rules: stripWeightRuleIds(rules),
    };
    const next = [...loadLocalWeightRulePresets(), preset];
    persistLocalPresets(next);
    return preset;
};

export const deleteLocalWeightRulePreset = (id: string): void => {
    persistLocalPresets(loadLocalWeightRulePresets().filter(preset => preset.id !== id));
};

export const listAllWeightRulePresets = (): WeightRulePreset[] => [
    ...buildBuiltinWeightRulePresets(),
    ...loadLocalWeightRulePresets(),
];
