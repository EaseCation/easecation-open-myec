import React, { useMemo, useState } from 'react';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { Button, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { HTMLComponent } from '@common/components/Common';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import { formatSmartTime } from '@common/components/TimeConverter';
import { gLang } from '@common/language';
import {
    JudgementActorRole,
    JudgementMessageDto,
    JudgementMessageType,
} from '@ecuc/shared/types/judgement.types';

const { Text } = Typography;
const jLang = (path: string, params?: { [key: string]: string | number }) =>
    gLang(`judgement.${path}`, params);

/** 连续回放达到该数量时默认折叠（大于 2 即 3 条及以上） */
const REPLAY_COLLAPSE_MIN_RUN = 3;
/** 折叠状态下保留可见的连续回放条数 */
const REPLAY_COLLAPSE_VISIBLE_COUNT = 1;

const MESSAGE_TYPE_TEXT: Record<JudgementMessageType, string> = {
    [JudgementMessageType.Statement]: jLang('messageType.statement'),
    [JudgementMessageType.Evidence]: jLang('messageType.evidence'),
    [JudgementMessageType.Replay]: jLang('messageType.replay'),
    [JudgementMessageType.Comment]: jLang('messageType.comment'),
    [JudgementMessageType.AdminReply]: jLang('messageType.adminReply'),
};

const MESSAGE_TYPE_CLASS: Record<JudgementMessageType, string> = {
    [JudgementMessageType.Statement]: 'type-statement',
    [JudgementMessageType.Evidence]: 'type-evidence',
    [JudgementMessageType.Replay]: 'type-replay',
    [JudgementMessageType.Comment]: 'type-comment',
    [JudgementMessageType.AdminReply]: 'type-admin',
};

type TimelineGroup = {
    dateKey: string;
    dateLabel: string;
    items: JudgementMessageDto[];
};

type ReplayCollapseRun = {
    runKey: string;
    startIndex: number;
    length: number;
};

type TimelineRenderNode =
    | { type: 'message'; msg: JudgementMessageDto }
    | { type: 'expand'; runKey: string; hiddenCount: number }
    | { type: 'collapse'; runKey: string };

export type JudgementRecordTimelineProps = {
    messages: JudgementMessageDto[];
    canCompose: boolean;
    canReplyTo: (msg: JudgementMessageDto) => boolean;
    onReplyTo: (messageId: number) => void;
    getDisplayTitle: (msg: JudgementMessageDto) => string;
    getRoleClass: (msg: JudgementMessageDto) => string;
    renderRoleTag?: (msg: JudgementMessageDto) => React.ReactNode;
    renderMetaExtra: (msg: JudgementMessageDto) => React.ReactNode;
    renderContextBlocks: (msg: JudgementMessageDto) => React.ReactNode;
    renderContent?: (msg: JudgementMessageDto) => React.ReactNode;
};

const getTimelineDateLabel = (dateKey: string) => {
    const date = dayjs(dateKey);
    const today = dayjs().startOf('day');
    const yesterday = today.subtract(1, 'day');
    if (date.isSame(today, 'day')) {
        return jLang('discussion.timelineToday');
    }
    if (date.isSame(yesterday, 'day')) {
        return jLang('discussion.timelineYesterday');
    }
    if (date.year() === dayjs().year()) {
        return jLang('discussion.timelineDateFormat', {
            month: date.month() + 1,
            day: date.date(),
        });
    }
    return jLang('discussion.timelineDateFormatWithYear', {
        year: date.year(),
        month: date.month() + 1,
        day: date.date(),
    });
};

const groupRecordsByDate = (messages: JudgementMessageDto[]): TimelineGroup[] => {
    const sorted = [...messages].sort(
        (a, b) => dayjs(a.createdAt).valueOf() - dayjs(b.createdAt).valueOf()
    );
    const groups: TimelineGroup[] = [];
    sorted.forEach(msg => {
        const dateKey = dayjs(msg.createdAt).format('YYYY-MM-DD');
        const last = groups[groups.length - 1];
        if (last?.dateKey === dateKey) {
            last.items.push(msg);
        } else {
            groups.push({
                dateKey,
                dateLabel: getTimelineDateLabel(dateKey),
                items: [msg],
            });
        }
    });
    return groups;
};

/** 检测同一天内连续回放段落，供折叠渲染使用 */
const detectReplayCollapseRuns = (items: JudgementMessageDto[]): ReplayCollapseRun[] => {
    const runs: ReplayCollapseRun[] = [];
    let index = 0;
    while (index < items.length) {
        if (items[index].messageType !== JudgementMessageType.Replay) {
            index += 1;
            continue;
        }
        let endIndex = index + 1;
        while (
            endIndex < items.length &&
            items[endIndex].messageType === JudgementMessageType.Replay
        ) {
            endIndex += 1;
        }
        const length = endIndex - index;
        if (length >= REPLAY_COLLAPSE_MIN_RUN) {
            runs.push({
                runKey: String(items[index].id),
                startIndex: index,
                length,
            });
        }
        index = endIndex;
    }
    return runs;
};

const getReplayRunAtIndex = (runs: ReplayCollapseRun[], index: number) =>
    runs.find(run => index >= run.startIndex && index < run.startIndex + run.length);

const isReplayMessageVisible = (
    index: number,
    run: ReplayCollapseRun | undefined,
    expandedReplayRuns: Set<string>
) => {
    if (!run) {
        return true;
    }
    if (expandedReplayRuns.has(run.runKey)) {
        return true;
    }
    return index < run.startIndex + REPLAY_COLLAPSE_VISIBLE_COUNT;
};

const buildGroupRenderNodes = (
    items: JudgementMessageDto[],
    expandedReplayRuns: Set<string>
): TimelineRenderNode[] => {
    const runs = detectReplayCollapseRuns(items);
    const nodes: TimelineRenderNode[] = [];

    items.forEach((msg, index) => {
        const run = getReplayRunAtIndex(runs, index);
        if (!isReplayMessageVisible(index, run, expandedReplayRuns)) {
            return;
        }

        nodes.push({ type: 'message', msg });

        if (
            run &&
            !expandedReplayRuns.has(run.runKey) &&
            index === run.startIndex + REPLAY_COLLAPSE_VISIBLE_COUNT - 1
        ) {
            nodes.push({
                type: 'expand',
                runKey: run.runKey,
                hiddenCount: run.length - REPLAY_COLLAPSE_VISIBLE_COUNT,
            });
            return;
        }

        if (
            run &&
            expandedReplayRuns.has(run.runKey) &&
            index === run.startIndex + run.length - 1
        ) {
            nodes.push({ type: 'collapse', runKey: run.runKey });
        }
    });

    return nodes;
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseReplayContent = (content: string) => {
    const replayIdPrefix = jLang('discussion.replayIdPrefix');
    const replayIdSuffix = jLang('discussion.replayIdSuffix');
    const replayPublicLabel = jLang('discussion.replayStatusPublic');
    const replayPrivateLabel = jLang('discussion.replayStatusPrivate');
    const replayNotePrefix = jLang('discussion.replayNotePrefix');
    const replayTimePrefix = jLang('discussion.replayTimePrefix');
    const replayParticipantsPrefix = jLang('discussion.replayParticipantsPrefix');
    const replayFallbackNote = jLang('discussion.replayFallbackNote');
    const replayListSeparator = jLang('discussion.replayListSeparator');
    const replayIdRegex = new RegExp(
        `^${escapeRegExp(replayIdPrefix)}(${escapeRegExp(replayPublicLabel)}|${escapeRegExp(replayPrivateLabel)})${escapeRegExp(replayIdSuffix)}(.+)$`
    );
    const lines = (content || '')
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);
    const replayLineIndex = lines.findIndex(line => line.startsWith(replayIdPrefix));
    const statusLine = replayLineIndex >= 0 ? lines[replayLineIndex] : '';
    const replayIdMatch = statusLine.match(replayIdRegex);
    const noteLines =
        replayLineIndex > 0
                ? lines.slice(0, replayLineIndex)
                : replayLineIndex === -1
              ? lines.filter(
                    line =>
                        !line.startsWith(replayTimePrefix) &&
                        !line.startsWith(replayParticipantsPrefix)
                )
              : [];
    const note = noteLines
        .filter(line => line !== replayFallbackNote)
        .join(' ')
        .replace(new RegExp(`^${escapeRegExp(replayNotePrefix)}`), '')
        .trim();
    const timeLine = lines.find(line => line.startsWith(replayTimePrefix)) || '';
    const participantsLine = lines.find(line => line.startsWith(replayParticipantsPrefix)) || '';
    return {
        note,
        replayId: replayIdMatch?.[2]?.trim() || '',
        replayPublic: replayIdMatch?.[1] === replayPublicLabel,
        replayTime: timeLine ? timeLine.replace(new RegExp(`^${escapeRegExp(replayTimePrefix)}`), '').trim() : '',
        replayParticipants: participantsLine
            ? participantsLine
                  .replace(new RegExp(`^${escapeRegExp(replayParticipantsPrefix)}`), '')
                  .split(replayListSeparator)
                  .map(item => item.trim())
                  .filter(Boolean)
            : [],
    };
};

const renderMessageContent = (msg: JudgementMessageDto) => {
    if (msg.messageType === JudgementMessageType.Replay) {
        const replay = parseReplayContent(msg.content);
        return replay ? (
            <div className="ec-judgement-timeline-content ec-judgement-timeline-replay-content">
                {replay.note && (
                    <div className="ec-judgement-timeline-replay-note">
                        <HTMLComponent content={replay.note} />
                    </div>
                )}
                {replay.replayId && (
                    <div className="ec-judgement-timeline-replay-row">
                        <Text className="ec-judgement-timeline-replay-id">
                            {jLang('discussion.replayIdLabel')}
                            {replay.replayId}
                        </Text>
                        <Tag bordered={false} className="ec-judgement-timeline-replay-tag">
                            {replay.replayPublic
                                ? jLang('discussion.replayPublic')
                                : jLang('discussion.replayPrivate')}
                        </Tag>
                    </div>
                )}
                {replay.replayTime && (
                    <div className="ec-judgement-timeline-replay-meta">
                        <Text>
                            {jLang('discussion.replayTimeLabel')}
                            {replay.replayTime}
                        </Text>
                    </div>
                )}
                {replay.replayParticipants.length > 0 && (
                    <div className="ec-judgement-timeline-replay-meta">
                        <Text>
                            {jLang('discussion.replayParticipantsLabel')}
                            {replay.replayParticipants.join('、')}
                        </Text>
                    </div>
                )}
            </div>
        ) : null;
    }

    return (
        <div className="ec-judgement-timeline-content">
            {(msg.content || '')
                .split('\n')
                .map((line, lineIndex, lines) => (
                    <React.Fragment key={lineIndex}>
                        <HTMLComponent content={line} />
                        {lineIndex < lines.length - 1 && <br />}
                    </React.Fragment>
                ))}
        </div>
    );
};

const JudgementRecordTimeline: React.FC<JudgementRecordTimelineProps> = ({
    messages,
    canCompose,
    canReplyTo,
    onReplyTo,
    getDisplayTitle,
    getRoleClass,
    renderRoleTag,
    renderMetaExtra,
    renderContextBlocks,
    renderContent,
}) => {
    const groups = useMemo(() => groupRecordsByDate(messages), [messages]);
    const [expandedReplayRuns, setExpandedReplayRuns] = useState<Set<string>>(() => new Set());

    const groupRenderNodes = useMemo(
        () =>
            groups.map(group => ({
                ...group,
                nodes: buildGroupRenderNodes(group.items, expandedReplayRuns),
            })),
        [expandedReplayRuns, groups]
    );

    const toggleReplayRun = (runKey: string, expand: boolean) => {
        setExpandedReplayRuns(prev => {
            const next = new Set(prev);
            if (expand) {
                next.add(runKey);
            } else {
                next.delete(runKey);
            }
            return next;
        });
    };

    const renderTimelineAxis = (showLine: boolean) => (
        <div className="ec-judgement-timeline-axis">
            <span className="ec-judgement-timeline-dot" aria-hidden />
            {showLine ? <span className="ec-judgement-timeline-line" aria-hidden /> : null}
        </div>
    );

    const renderTimelineMessage = (msg: JudgementMessageDto, showLine: boolean) => (
        <article
            key={msg.id}
            id={`feedback-floor-${msg.id}`}
            className={[
                'ec-judgement-timeline-item',
                MESSAGE_TYPE_CLASS[msg.messageType],
                getRoleClass(msg),
                msg.isPinned ? 'is-pinned' : '',
                msg.isKeyEvidence ? 'is-key-evidence' : '',
            ]
                .filter(Boolean)
                .join(' ')}
        >
            {renderTimelineAxis(showLine)}
            <div className="ec-judgement-timeline-card">
                <div className="ec-judgement-timeline-meta">
                    <div className="ec-judgement-timeline-meta-main">
                        <Space size={[8, 6]} wrap align="center">
                            {msg.messageType !== JudgementMessageType.Statement && (
                                <Tag className="ec-judgement-timeline-type-tag" bordered={false}>
                                    {MESSAGE_TYPE_TEXT[msg.messageType]}
                                </Tag>
                            )}
                            {renderRoleTag?.(msg)}
                            {(() => {
                                const authorTitle = getDisplayTitle(msg);
                                return authorTitle ? (
                                    <Text strong className="ec-judgement-timeline-author">
                                        {authorTitle}
                                    </Text>
                                ) : null;
                            })()}
                            {msg.actorRole === JudgementActorRole.Admin && (
                                <Tag color="purple" style={{ margin: 0 }}>
                                    {jLang('role.admin')}
                                </Tag>
                            )}
                        </Space>
                        <Text type="secondary" className="ec-judgement-timeline-time">
                            {formatSmartTime(msg.createdAt)}
                        </Text>
                    </div>
                    {renderMetaExtra(msg) ? (
                        <div className="ec-judgement-timeline-meta-extra">{renderMetaExtra(msg)}</div>
                    ) : null}
                </div>
                {renderContextBlocks(msg)}
                {renderContent ? renderContent(msg) : renderMessageContent(msg)}
                {msg.attachments?.length > 0 && (
                    <div className="ec-judgement-timeline-attachments">
                        <AttachmentPreview attachments={msg.attachments} thumbSize={72} />
                    </div>
                )}
                {canCompose && canReplyTo(msg) && (
                    <div className="ec-judgement-timeline-actions">
                        <Button type="link" size="small" onClick={() => onReplyTo(msg.id)}>
                            {jLang('discussion.reply')}
                        </Button>
                    </div>
                )}
            </div>
        </article>
    );

    const renderReplayFoldToggle = (
        node: Extract<TimelineRenderNode, { type: 'expand' | 'collapse' }>,
        showLine: boolean
    ) => {
        const isExpand = node.type === 'expand';
        return (
            <div
                key={`${node.type}-${node.runKey}`}
                className="ec-judgement-timeline-item is-replay-fold-toggle"
            >
                {renderTimelineAxis(showLine)}
                <div className="ec-judgement-timeline-card ec-judgement-timeline-replay-fold-card">
                    <Button
                        type="link"
                        size="small"
                        icon={isExpand ? <DownOutlined /> : <UpOutlined />}
                        onClick={() => toggleReplayRun(node.runKey, isExpand)}
                    >
                        {isExpand
                            ? jLang('discussion.expandConsecutiveReplays', {
                                  count: node.hiddenCount,
                              })
                            : jLang('discussion.collapseConsecutiveReplays')}
                    </Button>
                </div>
            </div>
        );
    };

    return (
        <div className="ec-judgement-timeline">
            {groupRenderNodes.map((group, groupIndex) => (
                <section key={group.dateKey} className="ec-judgement-timeline-group">
                    <div className="ec-judgement-timeline-date">{group.dateLabel}</div>
                    <div className="ec-judgement-timeline-track">
                        {group.nodes.map((node, nodeIndex) => {
                            const isLastOverall =
                                groupIndex === groupRenderNodes.length - 1 &&
                                nodeIndex === group.nodes.length - 1;
                            const showLine = !isLastOverall;

                            if (node.type === 'message') {
                                return renderTimelineMessage(node.msg, showLine);
                            }

                            return renderReplayFoldToggle(node, showLine);
                        })}
                    </div>
                </section>
            ))}
        </div>
    );
};

export default JudgementRecordTimeline;
