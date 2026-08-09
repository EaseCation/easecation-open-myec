export type VariableGuide = {
    label: string;
    description: string;
    examples: string[];
    required?: boolean;
    suggestedLength?: string;
    source?: string;
};

export const TEMPLATE_VARIABLE_GUIDE: Record<string, VariableGuide> = {
    tid: {
        label: '示例工单 ID',
        description: '公开 mock 环境中的示例工单编号。',
        examples: ['10001'],
        required: true,
        source: 'mock-backend',
    },
    missing_items: {
        label: '示例补充项',
        description: '填写希望示例玩家补充的非敏感信息。',
        examples: ['复现步骤'],
        required: true,
    },
};

export const getVariableGuide = (name: string): VariableGuide =>
    TEMPLATE_VARIABLE_GUIDE[name] ?? {
        label: name,
        description: '公开演示变量，请填写非敏感示例内容。',
        examples: [],
        required: true,
    };
