import React, { useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Card, Empty, Form, Input, Select, Space, Tabs, Tag, Typography } from 'antd';
import { CloseOutlined, LinkOutlined, MessageOutlined, SettingOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import FeedbackReplyRoute from '@common/components/Feedback/FeedbackReplyRoute';
import ReplyCard from '@common/components/Feedback/ReplyCard';
import JudgementRecordTimeline from '@common/components/Judgement/JudgementRecordTimeline';
import {
    buildWitnessAliasMap,
    formatJudgementWitnessSideLabel,
    getJudgementActorRoleClass,
    getJudgementActorTagColor,
    getJudgementPartySideRole,
    getJudgementRoleTagClassName,
    JUDGEMENT_OTHER_ROLE_TAG_COLOR,
    resolveWitnessAlias,
    WitnessAliasMap,
} from '@common/components/Judgement/judgementRoleUi';
import { gLang } from '@common/language';
import {
    JudgementActorRole,
    JudgementCaseDetailDto,
    JudgementMessageDto,
    JudgementMessageType,
} from '@ecuc/shared/types/judgement.types';
import { Ticket, TicketAction, TicketStatus, TicketType } from '@ecuc/shared/types/ticket.types';
import './JudgementDiscussion.css';

const { Text } = Typography;
const jLang = (path: string, params?: { [key: string]: string | number }) =>
    gLang(`judgement.${path}`, params);

const EMPTY_JUDGEMENT_MESSAGES: JudgementMessageDto[] = [];

type DetailResponse = JudgementCaseDetailDto & { EPF_code: number };

type JudgementDiscussionMode = 'user' | 'admin';

/** viewport: floating composer in the viewport; embedded: fixed composer in container */
type JudgementComposerPlacement = 'viewport' | 'embedded';

type JudgementDiscussionProps = {
    caseId: number;
    detail: JudgementCaseDetailDto;
    mode?: JudgementDiscussionMode;
    title?: string;
    onDetailChange: (detail: JudgementCaseDetailDto) => void;
    unavailableText?: string;
    showSettingsAction?: boolean;
    onOpenSettings?: () => void;
    onToggleMessageFlag?: (msg: JudgementMessageDto, key: 'isPinned' | 'isKeyEvidence') => void;
    onPublishReplay?: (msg: JudgementMessageDto) => void;
    submittingFlagMessageId?: number | null;
    publishingReplayMessageId?: number | null;
    /** Default: user uses viewport float; admin uses embedded composer */
    composerPlacement?: JudgementComposerPlacement;
    /** 嵌套在外层 Tab 内时隐藏卡片标题，子 Tab 使用「全部」避免与外层重复 */
    nestedInTab?: boolean;
};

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

const ROLE_TEXT: Record<JudgementActorRole, string> = {
    [JudgementActorRole.Plaintiff]: jLang('role.plaintiff'),
    [JudgementActorRole.Defendant]: jLang('role.defendant'),
    [JudgementActorRole.Witness]: jLang('role.witness'),
    [JudgementActorRole.Jury]: jLang('role.jury'),
    [JudgementActorRole.Public]: jLang('role.public'),
    [JudgementActorRole.Admin]: jLang('role.admin'),
};

const REFERENCEABLE_TYPES = new Set<JudgementMessageType>([
    JudgementMessageType.Evidence,
    JudgementMessageType.Statement,
    JudgementMessageType.Replay,
    JudgementMessageType.AdminReply,
]);

const canReferenceMessage = (msg: JudgementMessageDto) => REFERENCEABLE_TYPES.has(msg.messageType);

const COMMENT_REPLY_TARGET_ERROR = jLang('discussion.commentReplyTargetError');

const SETTINGS_ERROR_MARKERS = [
    jLang('discussion.settingsErrorMarker.feedbackSettings'),
    jLang('discussion.settingsErrorMarker.bindEcid'),
    jLang('discussion.settingsErrorMarker.gameAccount'),
    jLang('discussion.settingsErrorMarker.replyEligibility'),
];

const getReplyTargetError = (
    msg: JudgementMessageDto | undefined,
    activeMessageType: JudgementMessageType
) => {
    if (!msg) return jLang('discussion.replyMissing');
    if (msg.messageType === JudgementMessageType.AdminReply) {
        return jLang('discussion.adminReplyReferenceOnly');
    }
    if (
        activeMessageType === JudgementMessageType.Comment &&
        msg.messageType !== JudgementMessageType.Comment
    ) {
        return COMMENT_REPLY_TARGET_ERROR;
    }
    return null;
};

const canReplyToMessage = (
    msg: JudgementMessageDto | undefined,
    activeMessageType?: JudgementMessageType
) => Boolean(msg && activeMessageType && !getReplyTargetError(msg, activeMessageType));

const compactText = (value: string, max = 72) => {
    const text = value.replace(/\s+/g, ' ').trim();
    return text.length > max ? `${text.slice(0, max)}...` : text;
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseReplayMessage = (content: string) => {
    const replayIdPrefix = jLang('discussion.replayIdPrefix');
    const replayIdSuffix = jLang('discussion.replayIdSuffix');
    const replayPublicLabel = jLang('discussion.replayStatusPublic');
    const replayPrivateLabel = jLang('discussion.replayStatusPrivate');
    const replayNotePrefix = jLang('discussion.replayNotePrefix');
    const replayTimePrefix = jLang('discussion.replayTimeLabel');
    const replayParticipantsPrefix = jLang('discussion.replayParticipantsLabel');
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
    const noteLines = replayLineIndex >= 0 ? lines.slice(0, replayLineIndex) : lines;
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
        replayTime: timeLine
            ? timeLine.replace(new RegExp(`^${escapeRegExp(replayTimePrefix)}`), '').trim()
            : '',
        replayParticipants: participantsLine
            ? participantsLine
                  .replace(new RegExp(`^${escapeRegExp(replayParticipantsPrefix)}`), '')
                  .split(replayListSeparator)
                  .map(item => item.trim())
                  .filter(Boolean)
            : [],
    };
};

type DisplayTitleOptions = {
    anonymizeWitness?: boolean;
    witnessAliasMap?: WitnessAliasMap;
};

const getWitnessDisplayName = (
    msg: JudgementMessageDto,
    options?: DisplayTitleOptions
): string | null => {
    if (msg.actorRole !== JudgementActorRole.Witness) return null;
    if (options?.anonymizeWitness && options.witnessAliasMap) {
        return resolveWitnessAlias(options.witnessAliasMap, msg);
    }
    return msg.displayName || null;
};

const getMessageDisplayTitle = (msg: JudgementMessageDto, options?: DisplayTitleOptions) => {
    if (msg.actorRole === JudgementActorRole.Witness) {
        const witnessLabel = formatJudgementWitnessSideLabel(msg.witnessForRole);
        const witnessName = getWitnessDisplayName(msg, options);
        if (options?.anonymizeWitness) {
            return witnessName || witnessLabel;
        }
        return witnessName ? `${witnessName} · ${witnessLabel}` : witnessLabel;
    }
    return msg.displayName || ROLE_TEXT[msg.actorRole] || jLang('role.player');
};

/** 时间轴作者行：角色已由 Tag 展示时，仅保留玩家显示名 */
const getTimelineAuthorTitle = (msg: JudgementMessageDto, options?: DisplayTitleOptions) => {
    if (msg.actorRole === JudgementActorRole.Witness && options?.anonymizeWitness) {
        return getWitnessDisplayName(msg, options) || '';
    }
    if (getJudgementPartySideRole(msg.actorRole, msg.witnessForRole)) {
        return msg.displayName || '';
    }
    return getMessageDisplayTitle(msg, options);
};

const getMessageRoleClass = (msg: JudgementMessageDto) =>
    getJudgementActorRoleClass(msg.actorRole, msg.witnessForRole);

const renderActorRoleTag = (msg: JudgementMessageDto, options?: DisplayTitleOptions) => {
    const sideRole = getJudgementPartySideRole(msg.actorRole, msg.witnessForRole);
    if (!sideRole) return null;

    // 如果 displayName 已经包含了角色信息，则不显示角色标签
    const displayName =
        (msg.actorRole === JudgementActorRole.Witness && options?.anonymizeWitness
            ? getWitnessDisplayName(msg, options)
            : msg.displayName) || '';
    const roleText = ROLE_TEXT[sideRole] || '';
    const witnessSideLabel = formatJudgementWitnessSideLabel(sideRole);
    if (
        displayName.includes(roleText) ||
        (msg.actorRole === JudgementActorRole.Witness && displayName.includes(witnessSideLabel))
    ) {
        return null;
    }

    const label =
        msg.actorRole === JudgementActorRole.Witness ? witnessSideLabel : ROLE_TEXT[sideRole];

    return (
        <Tag
            color={getJudgementActorTagColor(msg.actorRole, msg.witnessForRole)}
            className={getJudgementRoleTagClassName(msg.actorRole, msg.witnessForRole)}
            style={{ margin: 0 }}
        >
            {label}
        </Tag>
    );
};

const buildTicketDetail = (
    caseTid: number,
    msg: JudgementMessageDto,
    options?: DisplayTitleOptions
) => ({
    id: msg.id,
    tid: caseTid,
    displayTitle: getMessageDisplayTitle(msg, options),
    action: TicketAction.Reply,
    operator: '',
    content: msg.content,
    attachments: msg.attachments || [],
    ip: '',
    create_time: msg.createdAt,
    parentDetailId: msg.parentMessageId ?? undefined,
    isOfficial: msg.actorRole === JudgementActorRole.Admin,
});

type JudgementDiscussionTab = 'records' | 'replays' | 'comments';

const JudgementDiscussion: React.FC<JudgementDiscussionProps> = ({
    caseId,
    detail,
    mode = 'user',
    title = jLang('discussion.title'),
    onDetailChange,
    unavailableText = jLang('discussion.unavailable'),
    showSettingsAction,
    onOpenSettings,
    onToggleMessageFlag,
    onPublishReplay,
    submittingFlagMessageId,
    publishingReplayMessageId,
    composerPlacement,
    nestedInTab = false,
}) => {
    const { message: messageApi } = App.useApp();
    const [messageType, setMessageType] = useState<JudgementMessageType | undefined>();
    const [replyingToMessageId, setReplyingToMessageId] = useState<number | null>(null);
    const [referencedMessageId, setReferencedMessageId] = useState<number | null>(null);
    const [evidenceSubmitMode, setEvidenceSubmitMode] = useState<'attachment' | 'replay'>(
        'attachment'
    );
    const [submitting, setSubmitting] = useState(false);
    const [activeTab, setActiveTab] = useState<JudgementDiscussionTab>('records');
    const cardIndex = useRef(0);

    const messages = detail.messages || EMPTY_JUDGEMENT_MESSAGES;
    const messageById = useMemo(() => new Map(messages.map(msg => [msg.id, msg])), [messages]);
    const witnessAliasMap = useMemo(
        () =>
            mode === 'user' && detail.witnesses
                ? buildWitnessAliasMap(detail.witnesses.slots, messages)
                : undefined,
        [detail.witnesses, messages, mode]
    );
    const displayTitleOptions = useMemo<DisplayTitleOptions>(
        () => ({
            anonymizeWitness: mode === 'user',
            witnessAliasMap,
        }),
        [mode, witnessAliasMap]
    );
    const allowedMessageTypes = useMemo(
        () =>
            mode === 'admin'
                ? detail.viewer.allowedMessageTypes?.length
                    ? detail.viewer.allowedMessageTypes
                    : [JudgementMessageType.AdminReply, JudgementMessageType.Replay]
                : (detail.viewer.allowedMessageTypes || []).filter(
                      type => type !== JudgementMessageType.Replay
                  ),
        [detail.viewer.allowedMessageTypes, mode]
    );
    const canCompose = mode === 'admin' || detail.viewer.canReply;
    const resolvedComposerPlacement =
        composerPlacement ?? (mode === 'admin' ? 'embedded' : 'viewport');
    /** User mode: viewport floating composer or mobile bottom bar */
    const useViewportFloatingComposer = canCompose && resolvedComposerPlacement === 'viewport';
    /** Admin mode: fixed composer inside the discussion card; list scrolls independently */
    const useEmbeddedComposer = canCompose && resolvedComposerPlacement === 'embedded';
    const showCardTitle = Boolean(title?.trim()) && !nestedInTab;
    const discussionCardClassName = [
        'ec-judgement-discussion-card',
        'ec-judgement-discussion-unified',
        nestedInTab ? 'ec-judgement-discussion-nested' : '',
        !showCardTitle ? 'ec-judgement-discussion-no-title' : '',
    ]
        .filter(Boolean)
        .join(' ');

    useEffect(() => {
        if (allowedMessageTypes.length === 0) {
            setMessageType(undefined);
            return;
        }
        if (!messageType || !allowedMessageTypes.includes(messageType)) {
            setMessageType(allowedMessageTypes[0]);
        }
    }, [allowedMessageTypes, messageType]);

    useEffect(() => {
        if (messageType !== JudgementMessageType.Evidence && evidenceSubmitMode !== 'attachment') {
            setEvidenceSubmitMode('attachment');
        }
    }, [evidenceSubmitMode, messageType]);

    const ticketDetails = useMemo(
        () =>
            messages.map(msg =>
                buildTicketDetail(Number(detail.case.tid), msg, displayTitleOptions)
            ),
        [detail.case.tid, displayTitleOptions, messages]
    );
    const recordMessages = useMemo(
        () => messages.filter(msg => msg.messageType !== JudgementMessageType.Comment),
        [messages]
    );
    const replayMessages = useMemo(
        () => messages.filter(msg => msg.messageType === JudgementMessageType.Replay),
        [messages]
    );
    const commentMessages = useMemo(
        () => messages.filter(msg => msg.messageType === JudgementMessageType.Comment),
        [messages]
    );
    const commentTicketDetails = useMemo(
        () =>
            commentMessages.map(msg =>
                buildTicketDetail(Number(detail.case.tid), msg, displayTitleOptions)
            ),
        [commentMessages, detail.case.tid, displayTitleOptions]
    );

    useEffect(() => {
        if (commentMessages.length > 0) {
            setActiveTab('comments');
        }
    }, [commentMessages.length]);

    useEffect(() => {
        if (activeTab === 'replays' && replayMessages.length === 0) {
            setActiveTab('records');
        }
    }, [activeTab, replayMessages.length]);

    const recordMessageIds = useMemo(
        () => new Set(recordMessages.map(msg => msg.id)),
        [recordMessages]
    );
    const replayMessageIds = useMemo(
        () => new Set(replayMessages.map(msg => msg.id)),
        [replayMessages]
    );
    const commentMessageIds = useMemo(
        () => new Set(commentMessages.map(msg => msg.id)),
        [commentMessages]
    );
    const recordsTabLabel = nestedInTab
        ? jLang('discussion.allRecordsTab', { count: recordMessages.length })
        : `${jLang('discussion.title')} (${recordMessages.length})`;

    const referenceOptions = useMemo(
        () =>
            messages.filter(canReferenceMessage).map(msg => ({
                value: msg.id,
                label: `${MESSAGE_TYPE_TEXT[msg.messageType]} · ${getMessageDisplayTitle(msg, displayTitleOptions)} · ${compactText(msg.content)}`,
            })),
        [displayTitleOptions, messages]
    );
    const isReplayMessageType = messageType === JudgementMessageType.Replay;
    const isUserEvidenceReplay =
        mode !== 'admin' &&
        messageType === JudgementMessageType.Evidence &&
        evidenceSubmitMode === 'replay';
    const isReplayComposer = isReplayMessageType || isUserEvidenceReplay;
    const submitMessageType = isUserEvidenceReplay ? JudgementMessageType.Replay : messageType;

    const fakeTicket = useMemo(
        () =>
            ({
                tid: detail.case.tid,
                title: detail.case.publicTitle,
                status: TicketStatus.WaitingReply,
                type: TicketType.Judgement,
            }) as Ticket,
        [detail.case.publicTitle, detail.case.tid]
    );

    const submitMessage = async (values: any, parentMessageId?: number) => {
        if (!submitMessageType) {
            messageApi.error(jLang('discussion.selectMessageType'));
            return;
        }
        if (
            submitMessageType === JudgementMessageType.Replay &&
            !String(values.replayId || '').trim()
        ) {
            messageApi.error(gLang('required'));
            return;
        }
        if (submitMessageType === JudgementMessageType.Evidence && !(values.files || []).length) {
            messageApi.error(jLang('discussion.evidenceRequiresAttachment'));
            return;
        }
        if (parentMessageId != null) {
            const errorText = getReplyTargetError(
                messageById.get(parentMessageId),
                submitMessageType
            );
            if (errorText) {
                messageApi.error(errorText);
                return;
            }
        }
        setSubmitting(true);
        try {
            const url =
                mode === 'admin'
                    ? `/judgement/admin/cases/${caseId}/messages`
                    : `/judgement/cases/${caseId}/messages`;
            const response = await fetchData<DetailResponse>({
                url,
                method: 'POST',
                data: {
                    messageType: submitMessageType,
                    content: values.details || '',
                    replayId: values.replayId || undefined,
                    attachments: isReplayComposer ? [] : values.files || [],
                    parentMessageId: parentMessageId ?? null,
                    referencedMessageId: referencedMessageId ?? null,
                },
            });
            if (response.EPF_code === 200) {
                onDetailChange(response);
                setReplyingToMessageId(null);
                setReferencedMessageId(null);
                if (submitMessageType === JudgementMessageType.Comment) {
                    setActiveTab('comments');
                } else if (submitMessageType === JudgementMessageType.Replay) {
                    setActiveTab('replays');
                } else {
                    setActiveTab('records');
                }
                messageApi.success(
                    mode === 'admin'
                        ? jLang('discussion.adminReplyPublished')
                        : jLang('discussion.messageSubmitted')
                );
            }
        } catch (error: any) {
            const errorText =
                error.response?.data?.EPF_description || jLang('discussion.submitFailed');
            messageApi.error(errorText);
            if (SETTINGS_ERROR_MARKERS.some(marker => errorText.includes(marker))) {
                onOpenSettings?.();
            }
        } finally {
            setSubmitting(false);
        }
    };

    const validateMessageSubmit = (values: any, parentMessageId?: number) => {
        if (!submitMessageType) {
            messageApi.error(jLang('discussion.selectMessageType'));
            return false;
        }
        if (
            submitMessageType === JudgementMessageType.Replay &&
            !String(values.replayId || '').trim()
        ) {
            messageApi.error(gLang('required'));
            return false;
        }
        if (submitMessageType === JudgementMessageType.Evidence && !(values.files || []).length) {
            messageApi.error(jLang('discussion.evidenceRequiresAttachment'));
            return false;
        }
        if (parentMessageId != null) {
            const errorText = getReplyTargetError(
                messageById.get(parentMessageId),
                submitMessageType
            );
            if (errorText) {
                messageApi.error(errorText);
                return false;
            }
        }
        return true;
    };

    const renderContextBlocks = (msg: JudgementMessageDto, visibleMessageIds: Set<number>) => {
        const parent =
            msg.parentMessageId && !visibleMessageIds.has(msg.parentMessageId)
                ? messageById.get(msg.parentMessageId)
                : null;
        const referenced = msg.referencedMessageId
            ? messageById.get(msg.referencedMessageId)
            : null;
        if (!parent && !referenced) return null;
        return (
            <>
                {parent && (
                    <button
                        type="button"
                        className="ec-judgement-discussion-reference"
                        onClick={() =>
                            document
                                .getElementById(`feedback-floor-${parent.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                        }
                    >
                        <Text type="secondary" className="ec-judgement-discussion-reference-label">
                            <LinkOutlined />
                            {jLang('discussion.replyReference', {
                                displayTitle: getMessageDisplayTitle(parent, displayTitleOptions),
                                messageType: MESSAGE_TYPE_TEXT[parent.messageType],
                            })}
                        </Text>
                        <Text className="ec-judgement-discussion-reference-preview">
                            {compactText(parent.content)}
                        </Text>
                    </button>
                )}
                {referenced && (
                    <button
                        type="button"
                        className="ec-judgement-discussion-reference"
                        onClick={() =>
                            document
                                .getElementById(`feedback-floor-${referenced.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                        }
                    >
                        <Text type="secondary" className="ec-judgement-discussion-reference-label">
                            <LinkOutlined />
                            {jLang('discussion.quoteReference', {
                                displayTitle: getMessageDisplayTitle(
                                    referenced,
                                    displayTitleOptions
                                ),
                                messageType: MESSAGE_TYPE_TEXT[referenced.messageType],
                            })}
                        </Text>
                        <Text className="ec-judgement-discussion-reference-preview">
                            {compactText(referenced.content)}
                        </Text>
                    </button>
                )}
            </>
        );
    };

    const renderMessageMetaExtra = (msg: JudgementMessageDto) => {
        const canManageFlags = mode === 'admin' && onToggleMessageFlag;
        if (!msg.isPinned && !msg.isKeyEvidence && !canManageFlags) {
            return null;
        }

        return (
            <span className="ec-judgement-discussion-meta-tags">
                {msg.isPinned && (
                    <Tag color="gold" style={{ margin: 0 }}>
                        {jLang('discussion.pinned')}
                    </Tag>
                )}
                {msg.isKeyEvidence && (
                    <Tag color="orange" style={{ margin: 0 }}>
                        {jLang('discussion.keyEvidence')}
                    </Tag>
                )}
                {canManageFlags && (
                    <Space size={6} wrap>
                        <Button
                            size="small"
                            loading={submittingFlagMessageId === msg.id}
                            onClick={() => onToggleMessageFlag(msg, 'isPinned')}
                        >
                            {msg.isPinned ? jLang('discussion.unpin') : jLang('discussion.pinned')}
                        </Button>
                        <Button
                            size="small"
                            loading={submittingFlagMessageId === msg.id}
                            onClick={() => onToggleMessageFlag(msg, 'isKeyEvidence')}
                        >
                            {msg.isKeyEvidence
                                ? jLang('discussion.unmarkKeyEvidence')
                                : jLang('discussion.markKeyEvidence')}
                        </Button>
                    </Space>
                )}
            </span>
        );
    };

    const renderReplayMetaExtra = (msg: JudgementMessageDto) => {
        const replayInfo =
            msg.messageType === JudgementMessageType.Replay
                ? parseReplayMessage(msg.content)
                : null;
        const canPublishReplay =
            mode === 'admin' && replayInfo && !replayInfo.replayPublic && onPublishReplay;
        if (!replayInfo && !canPublishReplay) {
            return null;
        }

        return (
            <span className="ec-judgement-discussion-meta-tags">
                {canPublishReplay && (
                    <Button
                        size="small"
                        loading={publishingReplayMessageId === msg.id}
                        onClick={() => onPublishReplay(msg)}
                    >
                        {jLang('discussion.setReplayPublic')}
                    </Button>
                )}
                {replayInfo && (
                    <Button
                        type="link"
                        size="small"
                        style={{ padding: 0, height: 'auto' }}
                        onClick={() => setReferencedMessageId(msg.id)}
                    >
                        {jLang('discussion.replayReference')}
                    </Button>
                )}
            </span>
        );
    };

    const replyingTo = replyingToMessageId ? messageById.get(replyingToMessageId) : null;
    const referenced = referencedMessageId ? messageById.get(referencedMessageId) : null;

    useEffect(() => {
        if (replyingTo && messageType && !canReplyToMessage(replyingTo, messageType)) {
            setReplyingToMessageId(null);
        }
    }, [messageType, replyingTo]);

    const handleReplyTo = (messageId: number) => {
        if (!messageType) return;
        const errorText = getReplyTargetError(messageById.get(messageId), messageType);
        if (errorText) {
            messageApi.warning(errorText);
            return;
        }
        const target = messageById.get(messageId);
        setActiveTab(
            target?.messageType === JudgementMessageType.Comment
                ? 'comments'
                : target?.messageType === JudgementMessageType.Replay
                  ? 'replays'
                  : 'records'
        );
        setReplyingToMessageId(messageId);
    };

    const renderRecordList = () =>
        recordMessages.length === 0 ? (
            <Empty
                className="ec-judgement-discussion-empty"
                description={jLang('discussion.noRecords')}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
        ) : (
            <JudgementRecordTimeline
                messages={recordMessages}
                canCompose={canCompose}
                canReplyTo={msg => canReplyToMessage(msg, messageType)}
                onReplyTo={handleReplyTo}
                getDisplayTitle={msg => getTimelineAuthorTitle(msg, displayTitleOptions)}
                getRoleClass={getMessageRoleClass}
                renderRoleTag={msg => renderActorRoleTag(msg, displayTitleOptions)}
                renderMetaExtra={renderMessageMetaExtra}
                renderContextBlocks={msg => renderContextBlocks(msg, recordMessageIds)}
            />
        );

    const renderReplayList = () =>
        replayMessages.length === 0 ? (
            <Empty
                className="ec-judgement-discussion-empty"
                description={jLang('discussion.noRecords')}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
        ) : (
            <JudgementRecordTimeline
                messages={replayMessages}
                canCompose={canCompose}
                canReplyTo={msg => canReplyToMessage(msg, messageType)}
                onReplyTo={handleReplyTo}
                getDisplayTitle={msg => getTimelineAuthorTitle(msg, displayTitleOptions)}
                getRoleClass={getMessageRoleClass}
                renderRoleTag={msg => renderActorRoleTag(msg, displayTitleOptions)}
                renderMetaExtra={renderReplayMetaExtra}
                renderContextBlocks={msg => renderContextBlocks(msg, replayMessageIds)}
                renderContent={msg => {
                    const replayInfo = parseReplayMessage(msg.content);
                    if (!replayInfo) {
                        return <div className="ec-judgement-timeline-content">{msg.content}</div>;
                    }
                    return (
                        <div className="ec-judgement-timeline-content ec-judgement-timeline-replay-content">
                            {replayInfo.note && (
                                <div className="ec-judgement-timeline-replay-note">
                                    {replayInfo.note}
                                </div>
                            )}
                            <div className="ec-judgement-timeline-replay-row">
                                <Text className="ec-judgement-timeline-replay-id">
                                    {jLang('discussion.replayIdLabel')}
                                    {replayInfo.replayId}
                                </Text>
                                <Tag bordered={false} className="ec-judgement-timeline-replay-tag">
                                    {replayInfo.replayPublic
                                        ? jLang('discussion.replayPublic')
                                        : jLang('discussion.replayPrivate')}
                                </Tag>
                            </div>
                            {replayInfo.replayTime && (
                                <div className="ec-judgement-timeline-replay-meta">
                                    <Text>
                                        {jLang('discussion.replayTimeLabel')}
                                        {replayInfo.replayTime}
                                    </Text>
                                </div>
                            )}
                            {replayInfo.replayParticipants.length > 0 && (
                                <div className="ec-judgement-timeline-replay-meta">
                                    <Text>
                                        {jLang('discussion.replayParticipantsLabel')}
                                        {replayInfo.replayParticipants.join('、')}
                                    </Text>
                                </div>
                            )}
                        </div>
                    );
                }}
            />
        );

    const renderCommentMetaExtra = (msg: JudgementMessageDto) => (
        <>
            {renderActorRoleTag(msg, displayTitleOptions) ?? (
                <Tag
                    color={JUDGEMENT_OTHER_ROLE_TAG_COLOR[msg.actorRole] || 'default'}
                    style={{ margin: 0 }}
                >
                    {ROLE_TEXT[msg.actorRole]}
                </Tag>
            )}
            {renderMessageMetaExtra(msg)}
        </>
    );

    const renderCommentList = () =>
        commentMessages.length === 0 ? (
            <Empty
                className="ec-judgement-discussion-empty"
                description={jLang('discussion.noComments')}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
        ) : (
            <div className="ec-judgement-comments-reply-card">
                <ReplyCard
                    details={commentTicketDetails}
                    startFloorNumber={2}
                    marginBottom={0}
                    canReply={canCompose}
                    canReplyToDetail={detailItem => {
                        const msg = messageById.get(detailItem.id);
                        return msg ? canReplyToMessage(msg, messageType) : false;
                    }}
                    onReplyTo={handleReplyTo}
                    replyButtonLabel={jLang('discussion.reply')}
                    renderBeforeContent={detailItem => {
                        const msg = messageById.get(detailItem.id);
                        return msg ? renderContextBlocks(msg, commentMessageIds) : null;
                    }}
                    renderMetaExtra={(detailItem, _level) => {
                        const msg = messageById.get(detailItem.id);
                        return msg ? renderCommentMetaExtra(msg) : null;
                    }}
                    renderItemClassName={detailItem => {
                        const msg = messageById.get(detailItem.id);
                        if (!msg) return undefined;
                        const roleClass = getMessageRoleClass(msg);
                        return roleClass
                            ? `ec-judgement-comment-item ${roleClass}`
                            : 'ec-judgement-comment-item';
                    }}
                />
            </div>
        );

    const composerExtra = (
        <Space direction="vertical" size={10} className="ec-judgement-discussion-composer-extra">
            <Space wrap className="ec-judgement-discussion-tools">
                {allowedMessageTypes.length > 1 ? (
                    <Select
                        size="small"
                        value={messageType}
                        onChange={setMessageType}
                        style={{ minWidth: 140 }}
                        options={allowedMessageTypes.map(type => ({
                            label: MESSAGE_TYPE_TEXT[type],
                            value: type,
                        }))}
                    />
                ) : messageType ? (
                    <Tag
                        bordered={false}
                        className={`ec-judgement-message-type-tag ${MESSAGE_TYPE_CLASS[messageType]}`}
                        style={{ margin: 0 }}
                    >
                        {MESSAGE_TYPE_TEXT[messageType]}
                    </Tag>
                ) : null}
                <Select
                    size="small"
                    allowClear
                    showSearch
                    value={referencedMessageId ?? undefined}
                    onChange={value => setReferencedMessageId(value ?? null)}
                    placeholder={jLang('discussion.referencePlaceholder')}
                    options={referenceOptions}
                    optionFilterProp="label"
                    suffixIcon={<LinkOutlined />}
                    className="ec-judgement-discussion-reference-select"
                />
            </Space>
            {!isReplayMessageType &&
                mode !== 'admin' &&
                messageType === JudgementMessageType.Evidence && (
                    <Space wrap size={8}>
                        <Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                            {jLang('discussion.evidenceType')}
                        </Text>
                        <Select
                            size="small"
                            value={evidenceSubmitMode}
                            onChange={value => setEvidenceSubmitMode(value)}
                            options={[
                                { label: gLang('feedback.attachment'), value: 'attachment' },
                                { label: jLang('discussion.evidenceReplay'), value: 'replay' },
                            ]}
                            style={{ minWidth: 120 }}
                        />
                    </Space>
                )}
            {isReplayComposer && (
                <div className="ec-judgement-discussion-replay-extra">
                    <Form.Item
                        name="replayId"
                        label={jLang('discussion.replayId')}
                        rules={[
                            {
                                required: true,
                                message: jLang('discussion.replayIdPlaceholder'),
                            },
                        ]}
                        style={{ marginBottom: 8 }}
                    >
                        <Input
                            placeholder={jLang('discussion.replayIdPlaceholder')}
                            maxLength={64}
                        />
                    </Form.Item>
                </div>
            )}
            {referenced && (
                <Space wrap size={[8, 8]}>
                    <Tag
                        color="cyan"
                        closable
                        closeIcon={<CloseOutlined />}
                        onClose={() => setReferencedMessageId(null)}
                    >
                        {jLang('discussion.quoteTag', {
                            displayTitle: getMessageDisplayTitle(referenced, displayTitleOptions),
                        })}
                    </Tag>
                </Space>
            )}
        </Space>
    );

    const discussionTabs = (
        <Tabs
            className="ec-judgement-discussion-tabs"
            activeKey={activeTab}
            onChange={key => setActiveTab(key as JudgementDiscussionTab)}
            items={[
                {
                    key: 'records',
                    label: recordsTabLabel,
                    children: (
                        <div className="ec-judgement-discussion-panel is-records">
                            {renderRecordList()}
                        </div>
                    ),
                },
                ...(replayMessages.length > 0
                    ? [
                          {
                              key: 'replays',
                              label: `${jLang('messageType.replay')} (${replayMessages.length})`,
                              children: (
                                  <div className="ec-judgement-discussion-panel is-records">
                                      {renderReplayList()}
                                  </div>
                              ),
                          },
                      ]
                    : []),
                {
                    key: 'comments',
                    label: `${jLang('discussion.commentsTitle')} (${commentMessages.length})`,
                    children: (
                        <div className="ec-judgement-discussion-panel is-comments">
                            {renderCommentList()}
                        </div>
                    ),
                },
            ]}
        />
    );

    const replyComposer = canCompose ? (
        <FeedbackReplyRoute
            ticket={fakeTicket}
            onReply={submitMessage}
            onCancelReply={() => setReplyingToMessageId(null)}
            replyingToDetailId={replyingToMessageId}
            isFormDisabled={submitting}
            animationDelay={0}
            cardIndex={cardIndex}
            mainPost={null}
            replies={ticketDetails}
            placeholder={
                isReplayComposer
                    ? jLang('discussion.replayNotePlaceholder')
                    : jLang('discussion.placeholder')
            }
            submitLabel={
                isReplayComposer
                    ? mode === 'admin'
                        ? jLang('discussion.publishReplay')
                        : jLang('discussion.submitReplay')
                    : mode === 'admin'
                      ? jLang('discussion.publishAdminReply')
                      : jLang('discussion.submitMessage')
            }
            composerExtra={composerExtra}
            validateBeforeSubmit={validateMessageSubmit}
            detailsRequired={!isReplayComposer}
            hideAttachments={isReplayComposer}
            hideDetails={isReplayComposer}
            composerLayout={useViewportFloatingComposer ? 'fixed' : 'inline'}
            hideReplyTargetLabel={useEmbeddedComposer}
        />
    ) : (
        <div className="ec-judgement-discussion-guard-box">
            <Text>{unavailableText}</Text>
            {showSettingsAction && onOpenSettings && (
                <Button icon={<SettingOutlined />} onClick={onOpenSettings}>
                    {jLang('discussion.settings')}
                </Button>
            )}
        </div>
    );

    const adminComposerTitle = (() => {
        const replyTarget = replyingTo ? (
            <Text type="secondary" className="ec-judgement-discussion-admin-reply-target">
                {gLang('feedback.replyToUser').replace(
                    '{user}',
                    getMessageDisplayTitle(replyingTo, displayTitleOptions)
                )}
                <Button type="link" size="small" onClick={() => setReplyingToMessageId(null)}>
                    {gLang('feedback.cancelReply')}
                </Button>
            </Text>
        ) : null;

        if (nestedInTab) {
            return replyTarget || undefined;
        }

        return (
            <Space
                wrap
                size={8}
                align="center"
                className="ec-judgement-discussion-admin-composer-title"
            >
                <MessageOutlined />
                <span>
                    {isReplayComposer
                        ? jLang('discussion.publishReplay')
                        : jLang('discussion.publishAdminReply')}
                </span>
                {replyTarget}
            </Space>
        );
    })();

    if (useEmbeddedComposer) {
        return (
            <div className="ec-judgement-theme-scope ec-judgement-discussion-stack">
                <Card className={discussionCardClassName} title={showCardTitle ? title : undefined}>
                    {discussionTabs}
                </Card>
                {canCompose ? (
                    <Card
                        size="small"
                        className="ec-judgement-discussion-admin-composer-card"
                        title={adminComposerTitle}
                    >
                        <div className="ec-judgement-discussion-composer-wrap is-admin-inline">
                            {replyComposer}
                        </div>
                    </Card>
                ) : (
                    <Card size="small" className="ec-judgement-discussion-admin-composer-card">
                        {replyComposer}
                    </Card>
                )}
            </div>
        );
    }

    return (
        <Card
            className={[
                'ec-judgement-theme-scope',
                discussionCardClassName,
                useViewportFloatingComposer ? 'ec-judgement-discussion-has-fixed-composer' : '',
            ]
                .filter(Boolean)
                .join(' ')}
            title={showCardTitle ? title : undefined}
        >
            {discussionTabs}
            <div
                className={[
                    'ec-judgement-discussion-composer-wrap',
                    useViewportFloatingComposer ? 'is-fixed-host' : '',
                ]
                    .filter(Boolean)
                    .join(' ')}
            >
                {replyComposer}
            </div>
        </Card>
    );
};

export default JudgementDiscussion;
