export type TemplateClosingType =
    | 'normal'
    | 'need_info'
    | 'rejected'
    | 'feedback'
    | 'judgement';

export type TemplateClosing = {
    type: TemplateClosingType;
    label: string;
    body: string;
};

export const TEMPLATE_CLOSINGS: TemplateClosing[] = [
    {
        type: 'normal',
        label: '演示结尾',
        body: '这是公开演示环境生成的示例回复。',
    },
];

export const getClosingByType = (type: TemplateClosingType): TemplateClosing =>
    TEMPLATE_CLOSINGS.find(item => item.type === type) ?? TEMPLATE_CLOSINGS[0];
