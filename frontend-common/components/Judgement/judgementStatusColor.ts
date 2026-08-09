import { JudgementCaseStatus } from '@ecuc/shared/types/judgement.types';

/**
 * 裁议案件阶段状态色（依据 DESIGN.md「状态与分类颜色」）：
 * 举证 / 辩论 / 等待终判均为进行中 → processing；
 * 已公示 → success；强制关闭 → default（终止归档，无负面结论）。
 * 双端所有裁议阶段 Tag 必须引用此映射，不得另设局部定义。
 */
export const JUDGEMENT_STATUS_TAG_COLOR: Record<JudgementCaseStatus, string> = {
    [JudgementCaseStatus.Evidence]: 'processing',
    [JudgementCaseStatus.Debate]: 'processing',
    [JudgementCaseStatus.PendingJudgement]: 'processing',
    [JudgementCaseStatus.Published]: 'success',
    [JudgementCaseStatus.ForceClosed]: 'default',
};
