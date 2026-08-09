import { Ticket, TicketType } from '@ecuc/shared/types/ticket.types';
import { inferPunishmentStandard } from './punishmentStandards';

export type TicketEvidenceHints = {
    replayIds: string[];
    links: string[];
    videoAttachments: string[];
    imageAttachments: string[];
    otherAttachments: string[];
    attachmentCount: number;
    excerptCount: number;
    summary: string;
};

export type FeedbackMigrationHints = {
    feedbackTid: string;
    targetFeedbackTid: string;
    sourceTid: string;
    count: string;
    excerptCount: string;
    attachmentCount: string;
    matchPercent: string;
};

export type TicketAutomationHints = {
    evidence: TicketEvidenceHints;
    feedback: FeedbackMigrationHints;
    variableDefaults: Record<string, string>;
};

const unique = (values: string[]): string[] => [...new Set(values.map(item => item.trim()).filter(Boolean))];

const getUserDetails = (ticket?: Ticket) =>
    ticket?.details?.filter(detail => !detail.isOfficial && !detail.isNote && !detail.operator?.startsWith('AUTH_UID_')) ?? [];

const getTicketText = (ticket?: Ticket): string =>
    [
        ticket?.title,
        ticket?.initiator,
        ticket?.target,
        ticket?.details?.map(detail => `${detail.displayTitle}\n${detail.content}\n${detail.attachments?.join('\n')}`).join('\n'),
    ]
        .filter(Boolean)
        .join('\n');

const collectMatches = (text: string, pattern: RegExp, group = 1): string[] => {
    const matches: string[] = [];
    for (const match of text.matchAll(pattern)) {
        if (match[group]) matches.push(match[group]);
    }
    return unique(matches);
};

export const extractStructuredViolationType = (ticket?: Ticket): string => {
    const details = getUserDetails(ticket);
    const detailValue = details.find(detail => /违规类型|举报类型|违规行为/i.test(detail.displayTitle || ''))?.content;
    if (detailValue?.trim()) return detailValue.trim().split(/[\n\r；;，,]/)[0]?.trim() ?? '';
    const text = details.map(detail => `${detail.displayTitle}\n${detail.content}`).join('\n');
    const patterns = [
        /(?:\*\*)?\s*违规类型\s*[:：]\s*(?:\*\*)?\s*([^\n\r*；;，,]+)/i,
        /(?:\*\*)?\s*举报类型\s*[:：]\s*(?:\*\*)?\s*([^\n\r*；;，,]+)/i,
        /(?:\*\*)?\s*违规行为\s*[:：]\s*(?:\*\*)?\s*([^\n\r*；;，,]+)/i,
    ];
    for (const pattern of patterns) {
        const matched = text.match(pattern);
        if (matched?.[1]) return matched[1].trim();
    }
    return '';
};

const isVideo = (value: string): boolean => /\.(mp4|mov|avi|mkv|webm|flv|wmv)(?:$|[?#])/i.test(value);
const isImage = (value: string): boolean => /\.(png|jpe?g|gif|webp|bmp)(?:$|[?#])/i.test(value);

const buildEvidenceSummary = (evidence: Omit<TicketEvidenceHints, 'summary'>): string => {
    const parts: string[] = [];
    if (evidence.replayIds.length > 0) parts.push(`回放 ${evidence.replayIds.join('、')}`);
    if (evidence.videoAttachments.length > 0) parts.push(`${evidence.videoAttachments.length} 个视频附件`);
    if (evidence.imageAttachments.length > 0) parts.push(`${evidence.imageAttachments.length} 张图片`);
    if (evidence.links.length > 0) parts.push(`${evidence.links.length} 个链接`);
    if (parts.length === 0) return '暂未自动识别到回放号、视频、图片或链接';
    return parts.join('，');
};

export const createTicketAutomationHints = (ticket?: Ticket): TicketAutomationHints => {
    const text = getTicketText(ticket);
    const details = getUserDetails(ticket);
    const attachments = unique(details.flatMap(detail => detail.attachments ?? []));
    const links = unique([
        ...collectMatches(text, /https?:\/\/[^\s)）\]}]+/gi, 0),
        ...attachments.filter(item => /^https?:\/\//i.test(item)),
    ]);
    const replayIds = collectMatches(
        text,
        /(?:replay\s*id|replayid|replay|回放\s*ID|回放号|回放|录像\s*ID|rid)[:：#\s-]*([A-Za-z0-9_-]{5,})/gi
    );
    const feedbackTid = collectMatches(
        text,
        /(?:反馈\s*(?:中心|工单)?\s*(?:ID|TID|编号)?|feedback\s*(?:tid|id)?|GU\s*(?:ID|TID|编号)?)[：:\s#-]*(\d{3,})/gi
    )[0] ?? '';
    const matchPercent = collectMatches(text, /(?:匹配度|相似度)[:：\s]*(\d{1,3}%?)/gi)[0] ?? '';
    const videoAttachments = attachments.filter(isVideo);
    const imageAttachments = attachments.filter(isImage);
    const otherAttachments = attachments.filter(item => !isVideo(item) && !isImage(item));
    const attachmentCount = attachments.length;
    const excerptCount = Math.max(details.filter(detail => detail.content.trim()).length, 1);
    const sourceTid = ticket?.tid ? String(ticket.tid) : '';
    const structuredViolationType = extractStructuredViolationType(ticket);
    const punishmentSuggestion = inferPunishmentStandard(text, 0, structuredViolationType);
    const evidence = {
        replayIds,
        links,
        videoAttachments,
        imageAttachments,
        otherAttachments,
        attachmentCount,
        excerptCount,
        summary: '',
    };
    const evidenceWithSummary = {
        ...evidence,
        summary: buildEvidenceSummary(evidence),
    };
    const feedback: FeedbackMigrationHints = {
        feedbackTid,
        targetFeedbackTid: feedbackTid,
        sourceTid,
        count: String(excerptCount),
        excerptCount: String(excerptCount),
        attachmentCount: String(attachmentCount),
        matchPercent: matchPercent ? (matchPercent.endsWith('%') ? matchPercent : `${matchPercent}%`) : '',
    };
    const variableDefaults: Record<string, string> = {
        evidence_summary: evidenceWithSummary.summary,
        replay_id: replayIds[0] ?? '',
        replay_ids: replayIds.join('、'),
        link_or_entry: links[0] ?? '',
        video_link: links.find(link => isVideo(link)) ?? '',
        screenshot_or_video: [...imageAttachments, ...videoAttachments, ...links].slice(0, 3).join('、'),
        attachment_count: String(attachmentCount),
        excerpt_count: String(excerptCount),
        count: String(excerptCount),
        reported_player: ticket?.target || '',
        reported_players: ticket?.target || '',
        violation_type: punishmentSuggestion.violationType,
        structured_violation_type: structuredViolationType,
        behavior: punishmentSuggestion.violationType,
        evidence_scope: evidenceWithSummary.summary,
        evidence: evidenceWithSummary.summary,
        game_mode: ticket?.title || '',
        rule_ref: punishmentSuggestion.ruleRef,
        punishment_type: punishmentSuggestion.action === 'mute' ? '禁言' : punishmentSuggestion.action === 'warn' ? '警告' : '小黑屋',
        penalty_summary: punishmentSuggestion.reason,
        source_tid: sourceTid,
        feedback_tid: feedbackTid,
        target_feedback_tid: feedbackTid,
        target_tid: feedbackTid,
        match_percent: feedback.matchPercent,
    };

    if (ticket?.type === TicketType.ReportPlayer) {
        variableDefaults.checked_scope = evidenceWithSummary.summary;
        variableDefaults.missing_items =
            replayIds.length > 0 || videoAttachments.length > 0 || links.length > 0
                ? '请补充具体发生时间点、被举报玩家和关键片段说明'
                : 'Replay ID、视频链接或截图、发生时间、被举报玩家 ECID';
        variableDefaults.example_format = 'Replay ID：xxx；发生时间：xxx；被举报玩家：xxx；问题说明：xxx';
    }

    return {
        evidence: evidenceWithSummary,
        feedback,
        variableDefaults,
    };
};
