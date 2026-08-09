// noinspection SpellCheckingInspection

import React, { ReactNode, useEffect, useMemo, useState } from 'react';

import {
    App,
    Button,
    ConfigProvider,
    Descriptions,
    Flex,
    Input,
    Skeleton,
    Space,
    Statistic,
    Steps,
    Tag,
    Timeline,
    Tooltip,
    Popover,
    Typography,
    Alert,
    Grid,
    theme,
} from 'antd';
import {
    CheckCircleFilled,
    ClockCircleOutlined,
    EditOutlined,
    EyeOutlined,
    UserOutlined,
} from '@ant-design/icons';
import OpenIDPanel from '../pages/admin/ticket/ticket-operate/components/openid-panel/OpenIDPanel';
import { gLang } from '@common/language';
import { fetchData } from '@common/axiosConfig';
import {
    ltransTicketDetailDotColor,
    ltransTicketDetailTextColor,
    ltransTicketPriority,
    ltransTicketPriorityColor,
    ltransTicketStatusColor,
    ltransTicketStatusForUser,
    ltransTicketType,
} from '@common/languageTrans';
import { getMessageStyleConfig } from '@ecuc/shared/constants/system-message.constants';
import { SystemMessageDisplay } from '@common/components/SystemMessageDisplay';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import { isValidOpenid } from '@common/utils/openidUtils';
import HTMLComponent from './HtmlComponent';
import { ArrowUpOutlined, DeleteOutlined } from '@ant-design/icons';
import type { TicketDetail } from '@ecuc/shared/types/ticket.types';
import {
    Ticket,
    TicketAction,
    TicketStatus,
    TicketType,
    TicketPriority,
} from '@ecuc/shared/types/ticket.types';
import { TICKET_TYPES_OWN_STATUS_FLOW } from '@ecuc/shared/constants/ticket.constants';
import MonthlyLinkVideoModal from '../pages/admin/media/components/MonthlyLinkVideoModal';
// 抖音作品链接解析按钮（与 B 站 BV 预览同模式）
import { extractDouyinAwemeId, extractDouyinUrlFromText } from '@common/utils/mediaVideoLink';
import { usePlayerBasicCache } from '@common/hooks/usePlayerBasicCache';
import { useOpenidNotes } from '@common/hooks/useOpenidNotes';
import { TimeConverter } from '@common/components/TimeConverter';
import { mergeTicketTopNotes } from '../utils/ticketTopNotes';
import {
    getSpecialTicketChannel,
    isSpecialTicketChannel,
    SPECIAL_TICKET_UI_COPY,
} from '@ecuc/shared/constants/special-ticket-channel.constants';
import { ResponsiveModal, ResponsiveDrawer } from '@common/components/Overlay';
import { sanitizeUserHtml } from '@common/utils/sanitizeUserHtml';

interface InitiatorReputationWarning {
    score: number;
    hasDeduction: boolean;
    latestDeduction?: {
        delta: number;
        reason: string;
        createdAt?: string;
    };
}

interface ReputationLogItem {
    delta?: number;
    scoreBefore?: number;
    scoreAfter?: number;
    reason?: string;
    createdAt?: string;
}

const inlineAlertContentStyle: React.CSSProperties = {
    minWidth: 0,
    width: '100%',
};

const wrappingTextStyle: React.CSSProperties = {
    minWidth: 0,
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
};

const TicketDetailComponent: React.FC<{
    ticket?: Ticket;
    isAdmin: boolean;
    onRefresh?: () => void;
    onApplyAIDraft?: (content: string) => void;
    onExecuteAIAction?: (actionJson: string) => void;
}> = ({ ticket, isAdmin, onRefresh, onApplyAIDraft, onExecuteAIAction }) => {
    const { Paragraph, Text } = Typography;
    const { token } = theme.useToken();
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.sm;
    const noteEcid =
        isAdmin && ticket
            ? isSpecialTicketChannel(ticket.type)
                ? ticket.initiator || ticket.target || undefined
                : ticket.initiator || undefined
            : undefined;
    const noteOpenid = isAdmin && ticket?.creator_openid ? ticket.creator_openid : undefined;
    const { player: ticketPlayerBasic } = usePlayerBasicCache(noteEcid);
    const { notes: creatorOpenidNotes } = useOpenidNotes(noteOpenid);
    const ticketNotes = useMemo(() => {
        const playerNotes =
            ticketPlayerBasic && ticketPlayerBasic.ecid === noteEcid
                ? ticketPlayerBasic.ticket_notes
                : [];
        return mergeTicketTopNotes(playerNotes, creatorOpenidNotes);
    }, [creatorOpenidNotes, noteEcid, ticketPlayerBasic]);

    const { message: messageApi } = App.useApp();
    const { modal } = App.useApp();
    const [revokeModalVisible, setRevokeModalVisible] = useState(false);
    const [revokeId, setRevokeId] = useState<number | null>(null);
    const [openidModalVisible, setOpenidModalVisible] = useState(false);
    const [currentOpenid, setCurrentOpenid] = useState<string>('');
    const [initiatorReputationWarning, setInitiatorReputationWarning] =
        useState<InitiatorReputationWarning | null>(null);

    useEffect(() => {
        if (!isAdmin || !noteEcid) {
            setInitiatorReputationWarning(null);
            return;
        }

        let cancelled = false;
        const fetchInitiatorReputation = async () => {
            try {
                const data = await fetchData<{
                    EPF_code?: number;
                    reputation?: { score?: number };
                    logs?: ReputationLogItem[];
                }>({
                    url: `/ticket-reputation/admin/player/${noteEcid}`,
                    method: 'GET',
                    data: { limit: 100 },
                });
                if (cancelled) return;

                const reputation = data?.reputation;
                if (data?.EPF_code !== 200 || !reputation) {
                    setInitiatorReputationWarning(null);
                    return;
                }

                const logs: ReputationLogItem[] = Array.isArray(data.logs) ? data.logs : [];
                const latestDeduction = logs.find(
                    log =>
                        Number(log.delta ?? 0) < 0 ||
                        Number(log.scoreAfter ?? 0) < Number(log.scoreBefore ?? 0)
                );
                const score = Number(reputation.score ?? 100);

                setInitiatorReputationWarning(
                    score !== 100 || latestDeduction
                        ? {
                              score,
                              hasDeduction: Boolean(latestDeduction),
                              latestDeduction: latestDeduction
                                  ? {
                                        delta: Number(
                                            latestDeduction.delta ??
                                                Number(latestDeduction.scoreAfter ?? 0) -
                                                    Number(latestDeduction.scoreBefore ?? 0)
                                        ),
                                        reason: latestDeduction.reason || '',
                                        createdAt: latestDeduction.createdAt,
                                    }
                                  : undefined,
                          }
                        : null
                );
            } catch {
                if (!cancelled) {
                    setInitiatorReputationWarning(null);
                }
            }
        };

        fetchInitiatorReputation();
        return () => {
            cancelled = true;
        };
    }, [isAdmin, noteEcid]);

    const handleOpenOpenidModal = (openid: string) => {
        setCurrentOpenid(openid);
        setOpenidModalVisible(true);
    };

    const showRevokeModal = (id: number) => {
        setRevokeId(id);
        setRevokeModalVisible(true);
    };

    const handleRevoke = async () => {
        if (!revokeId) return;
        try {
            await fetchData({
                url: '/ticket/admin',
                method: 'POST',
                data: {
                    tid: ticket?.tid,
                    action: 'revoke',
                    id: revokeId,
                },
                setData: () => {
                    messageApi.success(gLang('ticketDetail.revokeSuccess'));
                    setRevokeModalVisible(false);
                    setRevokeId(null);
                    setTimeout(() => {
                        onRefresh?.();
                    }, 300);
                },
            });
        } catch {
            messageApi.error(gLang('ticketDetail.revokeFailed'));
        }
    };
    const [modalOpen, setModalOpen] = useState(false);
    const [bv, setBv] = useState<string | null>(null);
    const [awemeId, setAwemeId] = useState<string | null>(null);
    const [douyinUrl, setDouyinUrl] = useState<string | null>(null);

    const [editNoteModalVisible, setEditNoteModalVisible] = useState(false);
    const [editingNoteDetail, setEditingNoteDetail] = useState<TicketDetail | null>(null);
    const [editNoteContent, setEditNoteContent] = useState('');

    // 受控“确认执行AI操作建议”模态框，以继承 ConfigProvider 主题（暗黑模式）
    const [aiConfirmOpen, setAiConfirmOpen] = useState(false);
    const [aiConfirmContent, setAiConfirmContent] = useState<string | null>(null);

    const showEditNoteModal = (detail: TicketDetail) => {
        setEditingNoteDetail(detail);
        setEditNoteContent(detail.content ?? '');
        setEditNoteModalVisible(true);
    };

    const handleEditNoteSubmit = async () => {
        if (!editingNoteDetail || !ticket?.tid) return;
        try {
            await fetchData({
                url: '/ticket/admin',
                method: 'POST',
                data: {
                    tid: ticket.tid,
                    action: 'editNote',
                    id: editingNoteDetail.id,
                    details: editNoteContent,
                },
                setData: () => {
                    messageApi.success(gLang('ticketDetail.editNoteSuccess'));
                    setEditNoteModalVisible(false);
                    setEditingNoteDetail(null);
                    setTimeout(() => onRefresh?.(), 300);
                },
            });
        } catch {
            messageApi.error(gLang('ticketDetail.editNoteFailed'));
        }
    };

    const handleConvertToReply = (detail: TicketDetail) => {
        if (!ticket?.tid) return;
        modal.confirm({
            title: gLang('ticketDetail.convertToReplyConfirmTitle'),
            content: gLang('ticketDetail.convertToReplyConfirm'),
            okText: gLang('ok'),
            cancelText: gLang('cancel'),
            onOk: async () => {
                try {
                    await fetchData({
                        url: '/ticket/admin',
                        method: 'POST',
                        data: {
                            tid: ticket.tid,
                            action: 'convertToReply',
                            id: detail.id,
                        },
                        setData: () => {
                            messageApi.success(gLang('ticketDetail.convertToReplySuccess'));
                            setTimeout(() => onRefresh?.(), 300);
                        },
                    });
                } catch {
                    messageApi.error(gLang('ticketDetail.convertToReplyFailed'));
                }
            },
        });
    };

    type StepStatus = 'process' | 'error' | 'wait' | 'finish';

    const generateSteps = (ticket?: Ticket) => {
        let steps = [];
        let current = 0;
        let status: StepStatus = 'process'; // 默认状态

        if (!ticket) {
            current = -1;
            steps.push({ title: '...' });
            steps.push({ title: '...' });
            steps.push({ title: '...' });
        } else {
            // 基础步骤：发起工单
            steps.push({
                title: gLang('ticket.initiate'),
                description: ticket?.create_time,
            });

            // For user-side display of upgrade tickets (priority 15), always show as "等待客服回复"
            const isUpgradeTicketForUser = !isAdmin && ticket.priority === TicketPriority.Upgrade;
            const displayStatus = isUpgradeTicketForUser
                ? TicketStatus.WaitingStaffReply
                : ticket.status;

            switch (displayStatus) {
                case TicketStatus.WaitingAssign:
                    if (ticket.priority_upgrade_time) {
                        steps.push({
                            title: gLang('ticket.reassign'),
                            description: ticket.assigned_time,
                            icon: <ArrowUpOutlined />,
                        });
                        // For user-side upgrade tickets, show as "等待客服回复" instead of "等待分配"
                        if (isUpgradeTicketForUser) {
                            steps.push({ title: gLang('ticket.status.X') });
                        } else {
                            steps.push({ title: gLang('ticket.status.O') });
                        }
                        current = 2;
                        steps.push({ title: gLang('ticket.completed') });
                    } else {
                        // For user-side upgrade tickets, show as "等待客服回复" instead of "等待分配"
                        if (isUpgradeTicketForUser) {
                            steps.push({ title: gLang('ticket.status.X') });
                        } else {
                            steps.push({ title: gLang('ticket.status.O') });
                        }
                        current = 1;
                        steps.push({ title: gLang('ticket.completed') });
                    }
                    break;
                case TicketStatus.WaitingReply:
                case TicketStatus.WaitingStaffReply:
                    steps.push({
                        title: gLang('ticket.assigned'),
                        description: ticket.assigned_time,
                    });
                    // For user-side upgrade tickets, always show "等待客服回复"
                    if (isUpgradeTicketForUser) {
                        steps.push({ title: gLang('ticket.status.X') });
                    } else {
                        steps.push({
                            title:
                                ticket.status === TicketStatus.WaitingReply
                                    ? gLang('ticket.status.W')
                                    : gLang('ticket.status.X'),
                        });
                    }
                    current = 2;
                    steps.push({ title: gLang('ticket.completed') });
                    break;
                case TicketStatus.AutoAccept:
                    steps.push({
                        title: gLang('ticket.status.A'),
                        description: ticket.complete_time,
                    });
                    current = 1;
                    status = 'finish';
                    break;
                case TicketStatus.AutoReject:
                    steps.push({
                        title: gLang('ticket.status.B'),
                        description: ticket.complete_time,
                    });
                    current = 1;
                    status = 'error';
                    break;
                case TicketStatus.Reject:
                    steps.push({
                        title: gLang('ticket.assigned'),
                        description: ticket.assigned_time,
                    });
                    steps.push({
                        title: gLang('ticket.status.R'),
                        description: ticket.complete_time,
                    });
                    current = 2;
                    status = 'error';
                    break;
                case TicketStatus.Accept:
                    steps.push({
                        title: gLang('ticket.assigned'),
                        description: ticket.assigned_time,
                    });
                    steps.push({
                        title: gLang('ticket.status.P'),
                        description: ticket.complete_time,
                    });
                    current = 2;
                    status = 'finish';
                    break;
                case TicketStatus.UserCancel:
                    steps.push({
                        title: gLang('ticket.status.D'),
                        description: ticket.complete_time,
                    });
                    current = 1;
                    status = 'error';
                    break;
                case TicketStatus.Entrust:
                    steps.push({
                        title: gLang('ticket.assigned'),
                        description: ticket.assigned_time,
                    });
                    steps.push({
                        title: gLang('ticket.status.E'),
                        description: ticket.complete_time,
                    });
                    current = 2;
                    status = 'process';
                    break;
            }
        }

        return { steps, current, status };
    };

    const { steps, current, status = 'wait' } = generateSteps(ticket);

    const renderRelatedReportWarning = (): ReactNode => {
        if (
            !isAdmin ||
            !ticket ||
            ticket.type !== TicketType.Argument ||
            !ticket.related_report_warnings?.length
        ) {
            return null;
        }

        const warningContent = (
            <Space direction="vertical" size={4} style={{ width: '100%' }}>
                <Text strong>
                    {gLang('ticketDetail.relatedReportWarning.title', {
                        count: ticket.related_report_warnings.length,
                    })}
                </Text>
                <Text>{gLang('ticketDetail.relatedReportWarning.desc')}</Text>
                <Space direction="vertical" size={2} style={{ width: '100%' }}>
                    {ticket.related_report_warnings.map(related => (
                        <Text key={related.tid}>
                            <Button
                                type="link"
                                size="small"
                                style={{ padding: 0, height: 'auto', lineHeight: 1 }}
                                onClick={() => {
                                    const evt = new CustomEvent('openTidFromDetail', {
                                        detail: { tid: related.tid },
                                    });
                                    window.dispatchEvent(evt);
                                }}
                            >
                                {gLang('ticket.TID')}
                                {related.tid}
                            </Button>
                            {` ${ltransTicketStatusForUser(
                                related.status,
                                undefined,
                                true,
                                TicketType.ReportPlayer
                            )} / ${related.complete_time || gLang('time.unknown')} / ${
                                related.title
                            }`}
                        </Text>
                    ))}
                </Space>
            </Space>
        );

        return <Alert type="warning" showIcon message={warningContent} />;
    };

    // 解析纯文本中的 1 开头六位数字为可点击的 TID 链接（仅管理员）
    const renderTextWithTidLinks = (text?: string, isTitle: boolean = false): ReactNode => {
        const raw = text ?? '';
        if (!isAdmin || !/\b1\d{5}\b/.test(raw)) {
            return raw;
        }
        const parts = raw.split(/(\b1\d{5}\b)/g);
        return (
            <span style={{ whiteSpace: 'pre-wrap' }}>
                {parts.map((part, idx) => {
                    if (/^1\d{5}$/.test(part)) {
                        const tidNum = Number(part);
                        return (
                            <a
                                key={`tid_title_${idx}_${part}`}
                                href="#"
                                onClick={e => {
                                    e.preventDefault();
                                    const evt = new CustomEvent('openTidFromDetail', {
                                        detail: { tid: tidNum },
                                    });
                                    window.dispatchEvent(evt);
                                }}
                                style={{
                                    padding: 0,
                                    lineHeight: 'inherit',
                                    fontSize: 'inherit',
                                    fontWeight: isTitle ? 600 : 'inherit',
                                    textDecoration: 'none',
                                }}
                            >
                                {part}
                            </a>
                        );
                    }
                    return <span key={`txt_title_${idx}`}>{part}</span>;
                })}
            </span>
        );
    };

    const formatReplyContent = (content: string): ReactNode => {
        // 基础替换：简单标题和加粗
        let processed = content.replace(/^(#+)\s*(.*)$/gm, (match, hashes, content) => {
            return `<strong>${content}</strong>`;
        });
        processed = processed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // 不在此处插入内联链接，统一在后续拆分渲染阶段处理

        const previewButtons: ReactNode[] = [];

        const bilibiliPattern = />(https?:\/\/(?:www\.)?bilibili\.com\/video\/(BV[a-zA-Z0-9]+))</g;
        const biliMatches = processed.match(bilibiliPattern);
        if (biliMatches) {
            const bvs = biliMatches.map(match =>
                match.replace(/>|</g, '').replace(/https?:\/\/(?:www\.)?bilibili\.com\/video\//, '')
            );
            bvs.forEach(id => {
                previewButtons.push(
                    <span key={`bv_${id}`} style={{ display: 'inline-flex', alignItems: 'center' }}>
                        <span
                            style={{ marginLeft: 8, cursor: 'pointer' }}
                            onClick={() => {
                                setAwemeId(null);
                                setBv(id);
                                setModalOpen(true);
                            }}
                        >
                            <svg width="30" height="30" viewBox="0 0 1024 1024" fill="currentColor">
                                <path d="M512 128C300.3 128 128 300.3 128 512s172.3 384 384 384 384-172.3 384-384S723.7 128 512 128zm0 704c-176.7 0-320-143.3-320-320s143.3-320 320-320 320 143.3 320 320-143.3 320-320 320zm0-480c-88.4 0-160 71.6-160 160s71.6 160 160 160 160-71.6 160-160-71.6-160-160-160zm0 256c-53 0-96-43-96-96s43-96 96-96 96 43 96 96-43 96-96 96z" />
                            </svg>
                        </span>
                    </span>
                );
            });
        }

        const douyinPattern = />(https?:\/\/(?:[\w.-]+\.)?(?:douyin\.com|iesdouyin\.com)[^<\s]*)/g;
        const douyinMatches = processed.match(douyinPattern);
        if (douyinMatches) {
            const urls = Array.from(
                new Set(
                    douyinMatches
                        .map(match => {
                            const raw = match.replace(/>|</g, '');
                            return extractDouyinUrlFromText(raw) || raw;
                        })
                        .filter(Boolean)
                )
            );
            urls.forEach(url => {
                const id = extractDouyinAwemeId(url);
                previewButtons.push(
                    <span
                        key={`dy_${id || url}`}
                        style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                        <span
                            style={{ marginLeft: 8, cursor: 'pointer' }}
                            onClick={() => {
                                setBv(null);
                                if (id) {
                                    setAwemeId(id);
                                    setDouyinUrl(null);
                                } else {
                                    setAwemeId(null);
                                    setDouyinUrl(url);
                                }
                                setModalOpen(true);
                            }}
                        >
                            <svg width="30" height="30" viewBox="0 0 1024 1024" fill="currentColor">
                                <path d="M512 128C300.3 128 128 300.3 128 512s172.3 384 384 384 384-172.3 384-384S723.7 128 512 128zm0 704c-176.7 0-320-143.3-320-320s143.3-320 320-320 320 143.3 320 320-143.3 320-320 320zm0-480c-88.4 0-160 71.6-160 160s71.6 160 160 160 160-71.6 160-160-71.6-160-160-160zm0 256c-53 0-96-43-96-96s43-96 96-96 96 43 96 96-43 96-96 96z" />
                            </svg>
                        </span>
                    </span>
                );
            });
        }

        if (previewButtons.length > 0) {
            return (
                <Space direction="horizontal" size="small" align="center">
                    <HTMLComponent content={processed} />
                    <Space direction="horizontal" size="small">
                        {previewButtons}
                    </Space>
                </Space>
            );
        }

        // 将 #数字 或 1 开头的六位数字渲染为链接按钮（仅管理员）
        // 但排除转交工单时的客服工号（格式：客服 #数字）
        if (isAdmin && (/#\d+\b/.test(processed) || /\b1\d{5}\b/.test(processed))) {
            // 拆分并逐段渲染，#tid 和六位 TID 都渲染为可点击链接
            const parts = processed.split(/(#\d+\b|\b1\d{5}\b)/g);
            return (
                <span style={{ whiteSpace: 'pre-wrap' }}>
                    {parts.map((part, idx) => {
                        const hashMatch = /^#(\d+)$/.exec(part);
                        if (hashMatch) {
                            // 检查前面是否是"客服"，如果是则不转换为工单链接
                            const prevPart = parts[idx - 1] || '';
                            if (prevPart.includes(gLang('staff'))) {
                                return (
                                    <span
                                        key={`staff_${idx}_${part}`}
                                        dangerouslySetInnerHTML={{
                                            __html: sanitizeUserHtml(part),
                                        }}
                                    />
                                );
                            }
                            const tidNum = Number(hashMatch[1]);
                            return (
                                <Button
                                    key={`ref_${idx}_${part}`}
                                    type="link"
                                    size="small"
                                    style={{ padding: 0, height: 'auto', lineHeight: 1 }}
                                    onClick={() => {
                                        const evt = new CustomEvent('openTidFromDetail', {
                                            detail: { tid: tidNum },
                                        });
                                        window.dispatchEvent(evt);
                                    }}
                                >
                                    {part}
                                </Button>
                            );
                        }
                        if (/^1\d{5}$/.test(part)) {
                            const tidNum = Number(part);
                            return (
                                <Button
                                    key={`tid_${idx}_${part}`}
                                    type="link"
                                    size="small"
                                    style={{ padding: 0, height: 'auto', lineHeight: 1 }}
                                    onClick={() => {
                                        const evt = new CustomEvent('openTidFromDetail', {
                                            detail: { tid: tidNum },
                                        });
                                        window.dispatchEvent(evt);
                                    }}
                                >
                                    {part}
                                </Button>
                            );
                        }
                        return (
                            <span
                                key={`txt_${idx}`}
                                dangerouslySetInnerHTML={{ __html: sanitizeUserHtml(part) }}
                            />
                        );
                    })}
                </span>
            );
        }

        return <HTMLComponent content={processed} />;
    };

    return (
        <>
            <ResponsiveModal
                size="compact"
                title={gLang('ticketDetail.revokeConfirmTitle')}
                open={revokeModalVisible}
                onOk={handleRevoke}
                onCancel={() => {
                    setRevokeModalVisible(false);
                    setRevokeId(null);
                }}
                okText={gLang('common.confirm')}
                cancelText={gLang('common.cancel')}
                okButtonProps={{ danger: true }}
            >
                <p>{gLang('ticketDetail.revokeConfirm')}</p>
            </ResponsiveModal>
            <ResponsiveModal
                size="compact"
                title={gLang('ticketDetail.editNote')}
                open={editNoteModalVisible}
                onOk={handleEditNoteSubmit}
                onCancel={() => {
                    setEditNoteModalVisible(false);
                    setEditingNoteDetail(null);
                }}
                okText={gLang('common.confirm')}
                cancelText={gLang('common.cancel')}
            >
                <Input.TextArea
                    rows={6}
                    value={editNoteContent}
                    onChange={e => setEditNoteContent(e.target.value)}
                    placeholder={gLang('ticketDetail.internalNote')}
                />
            </ResponsiveModal>
            <Space style={{ width: '100%' }} vertical>
                <Space size="small" wrap>
                    <Tag color={ltransTicketStatusColor(ticket?.status)}>
                        {ticket
                            ? ltransTicketStatusForUser(
                                  ticket.status,
                                  ticket.priority,
                                  isAdmin,
                                  ticket.type
                              )
                            : '...'}
                    </Tag>
                    <Tag color={ltransTicketPriorityColor(ticket?.priority)}>
                        {ticket ? ltransTicketPriority(ticket.priority) : '...'}
                    </Tag>
                    {ticket && isSpecialTicketChannel(ticket.type) && (
                        <Tag color="red">{SPECIAL_TICKET_UI_COPY.specialTicketTag}</Tag>
                    )}
                </Space>
                <Statistic
                    loading={!ticket}
                    title={
                        ticket ? (
                            // 反馈类型不显示 TID
                            ticket.type === TicketType.Feedback ? (
                                ltransTicketType(ticket.type)
                            ) : isSpecialTicketChannel(ticket.type) ? (
                                gLang('ticket.TID') +
                                ticket.tid +
                                ' - ' +
                                getSpecialTicketChannel(ticket.type)?.name
                            ) : (
                                gLang('ticket.TID') +
                                ticket.tid +
                                ' - ' +
                                ltransTicketType(ticket.type)
                            )
                        ) : (
                            <Skeleton active paragraph={{ rows: 1 }} />
                        )
                    }
                    value={ticket ? (ticket.title ?? '') : 'Loading...'}
                    valueStyle={{
                        fontSize: isMobile ? 24 : 32,
                        lineHeight: 1.32,
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word',
                    }}
                    formatter={(val: any) => renderTextWithTidLinks(String(val), true)}
                />
                {renderRelatedReportWarning()}
                {ticket && (
                    <Descriptions column={isMobile ? 1 : undefined}>
                        {isSpecialTicketChannel(ticket.type) && ticket.initiator && (
                            <Descriptions.Item label={gLang('ticketList.account.special')}>
                                {ticket.initiator}
                            </Descriptions.Item>
                        )}
                        {isSpecialTicketChannel(ticket.type) && ticket.target && (
                            <Descriptions.Item label={gLang('ticketList.target.special')}>
                                {renderTextWithTidLinks(ticket.target)}
                            </Descriptions.Item>
                        )}
                        {!isSpecialTicketChannel(ticket.type) &&
                            ![TicketType.Consultation].includes(ticket.type) && (
                                <Descriptions.Item
                                    label={gLang('ticketList.account.' + ticket.type)}
                                >
                                    {ticket.initiator == '' ? 'N/A' : ticket.initiator}
                                </Descriptions.Item>
                            )}
                        {!isSpecialTicketChannel(ticket.type) &&
                            [
                                TicketType.ReportPlayer,
                                TicketType.ReportStaff,
                                TicketType.Others,
                                TicketType.MediaMonthlyReport,
                                TicketType.MediaAudit,
                            ].includes(ticket.type) && (
                                <Descriptions.Item
                                    label={gLang('ticketList.target.' + ticket.type)}
                                >
                                    {ticket.target == ''
                                        ? 'N/A'
                                        : renderTextWithTidLinks(ticket.target)}
                                </Descriptions.Item>
                            )}
                        {!isSpecialTicketChannel(ticket.type) &&
                            ticket.type === TicketType.WikiBinding && (
                                <Descriptions.Item
                                    label={gLang('ticketList.target.' + ticket.type)}
                                >
                                    {(() => {
                                        const wikiUsername = ticket.target || 'N/A';
                                        // 从工单详情中提取WIKI用户ID
                                        let wikiUserid: number | null = null;
                                        if (ticket.details && ticket.details.length > 0) {
                                            const firstDetail = ticket.details[0];
                                            if (firstDetail && firstDetail.content) {
                                                const useridMatch =
                                                    firstDetail.content.match(
                                                        /WIKI用户ID:\s*(\d+)/
                                                    );
                                                if (useridMatch && useridMatch[1]) {
                                                    wikiUserid = parseInt(useridMatch[1], 10);
                                                }
                                            }
                                        }
                                        return wikiUserid
                                            ? `${wikiUsername} (ID: ${wikiUserid})`
                                            : wikiUsername;
                                    })()}
                                </Descriptions.Item>
                            )}
                    </Descriptions>
                )}
                {isAdmin && ticketNotes.length > 0 && (
                    <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        {ticketNotes.map(note => (
                            <Alert
                                key={note.note_id}
                                message={
                                    <Flex
                                        align="center"
                                        gap={6}
                                        wrap="wrap"
                                        style={inlineAlertContentStyle}
                                    >
                                        <Tag
                                            color={note.note_scope === 'openid' ? 'blue' : 'purple'}
                                            style={{ flexShrink: 0 }}
                                        >
                                            {gLang(
                                                note.note_scope === 'openid'
                                                    ? 'openidPanel.openidNoteLabel'
                                                    : 'openidPanel.ecidNoteLabel'
                                            )}
                                        </Tag>
                                        {note.openid_binding_status && (
                                            <Tag
                                                color={
                                                    note.openid_binding_status === 'current'
                                                        ? 'green'
                                                        : 'default'
                                                }
                                                style={{ flexShrink: 0 }}
                                            >
                                                {gLang(
                                                    note.openid_binding_status === 'current'
                                                        ? 'openidPanel.currentBinding'
                                                        : 'openidPanel.unboundBinding'
                                                )}
                                            </Tag>
                                        )}
                                        <Text style={wrappingTextStyle}>{note.note}</Text>
                                        <Text disabled>
                                            @ <TimeConverter utcTime={note.create_time} />
                                        </Text>
                                    </Flex>
                                }
                                type="info"
                                showIcon
                                style={{ width: '100%' }}
                            />
                        ))}
                    </Space>
                )}
                {isAdmin && initiatorReputationWarning && (
                    <Alert
                        message={
                            <Flex
                                align="center"
                                gap={6}
                                wrap="wrap"
                                style={inlineAlertContentStyle}
                            >
                                <Text strong style={{ flexShrink: 0 }}>
                                    {gLang('ticketDetail.initiatorReputationWarningTitle')}
                                </Text>
                                <Text style={wrappingTextStyle}>
                                    {gLang('ticketDetail.initiatorReputationCurrentScore', {
                                        score: String(initiatorReputationWarning.score),
                                    })}
                                    {initiatorReputationWarning.hasDeduction
                                        ? gLang('ticketDetail.initiatorReputationHasDeduction')
                                        : gLang('ticketDetail.initiatorReputationNotFull')}
                                </Text>
                                {initiatorReputationWarning.latestDeduction && (
                                    <>
                                        <Text>
                                            {gLang(
                                                'ticketDetail.initiatorReputationLatestDeduction',
                                                {
                                                    delta: String(
                                                        initiatorReputationWarning.latestDeduction
                                                            .delta
                                                    ),
                                                }
                                            )}
                                        </Text>
                                        {initiatorReputationWarning.latestDeduction.reason && (
                                            <Text style={wrappingTextStyle}>
                                                {gLang(
                                                    'ticketDetail.initiatorReputationReasonPrefix'
                                                )}
                                                {initiatorReputationWarning.latestDeduction.reason}
                                            </Text>
                                        )}
                                        {initiatorReputationWarning.latestDeduction.createdAt && (
                                            <Text disabled>
                                                @{' '}
                                                <TimeConverter
                                                    utcTime={
                                                        initiatorReputationWarning.latestDeduction
                                                            .createdAt
                                                    }
                                                />
                                            </Text>
                                        )}
                                    </>
                                )}
                            </Flex>
                        }
                        type="warning"
                        showIcon
                        style={{ width: '100%' }}
                    />
                )}
                <Steps
                    current={current}
                    status={status}
                    items={steps}
                    direction={isMobile ? 'vertical' : 'horizontal'}
                />

                <ConfigProvider
                    theme={{
                        components: {
                            Timeline: {
                                // itemPaddingBottom: 0
                            },
                        },
                    }}
                >
                    {ticket ? (
                        <Timeline
                            key={'ticketList'}
                            style={{ marginTop: '10px' }}
                            items={[
                                ...(ticket.details?.map((detail, index) => ({
                                    key: index,
                                    color: ltransTicketDetailDotColor(detail.action),
                                    children: (
                                        <Typography>
                                            {(detail.action === TicketAction.Reply ||
                                                detail.action === TicketAction.Withdraw ||
                                                detail.action === TicketAction.Note) && (
                                                <Paragraph style={{ marginBottom: '8px' }}>
                                                    <Flex align="center" gap="small" wrap>
                                                        {detail.operator ? (
                                                            isValidOpenid(detail.operator) ? (
                                                                <Popover
                                                                    content={
                                                                        <div>
                                                                            <div
                                                                                style={{
                                                                                    marginBottom: 8,
                                                                                }}
                                                                            >
                                                                                {detail.operator}
                                                                            </div>
                                                                            <Button
                                                                                type="primary"
                                                                                size="small"
                                                                                icon={
                                                                                    <UserOutlined />
                                                                                }
                                                                                onClick={() => {
                                                                                    handleOpenOpenidModal(
                                                                                        detail.operator
                                                                                    );
                                                                                }}
                                                                                style={{
                                                                                    width: '100%',
                                                                                }}
                                                                            >
                                                                                {gLang(
                                                                                    'superPanel.viewOpenidDetail'
                                                                                )}
                                                                            </Button>
                                                                        </div>
                                                                    }
                                                                    title={gLang(
                                                                        'admin.ticketOpenidInfo'
                                                                    )}
                                                                    trigger="hover"
                                                                >
                                                                    <span
                                                                        style={{
                                                                            fontWeight: 'bold',
                                                                            color:
                                                                                detail.action ===
                                                                                    TicketAction.Withdraw ||
                                                                                detail.action ===
                                                                                    TicketAction.Note
                                                                                    ? '#999'
                                                                                    : 'inherit',
                                                                            cursor: 'pointer',
                                                                        }}
                                                                    >
                                                                        {detail.displayTitle}
                                                                        {detail.operator.startsWith(
                                                                            'EC-'
                                                                        ) &&
                                                                            gLang(
                                                                                'ticketDetail.inGameLabel'
                                                                            )}
                                                                    </span>
                                                                </Popover>
                                                            ) : (
                                                                <Tooltip title={detail.operator}>
                                                                    <span
                                                                        style={{
                                                                            fontWeight: 'bold',
                                                                            color:
                                                                                detail.action ===
                                                                                    TicketAction.Withdraw ||
                                                                                detail.action ===
                                                                                    TicketAction.Note
                                                                                    ? '#999'
                                                                                    : 'inherit',
                                                                        }}
                                                                    >
                                                                        {detail.displayTitle}
                                                                        {detail.operator.startsWith(
                                                                            'EC-'
                                                                        ) &&
                                                                            gLang(
                                                                                'ticketDetail.inGameLabel'
                                                                            )}
                                                                    </span>
                                                                </Tooltip>
                                                            )
                                                        ) : (
                                                            <span
                                                                style={{
                                                                    fontWeight: 'bold',
                                                                    color:
                                                                        detail.action ===
                                                                            TicketAction.Withdraw ||
                                                                        detail.action ===
                                                                            TicketAction.Note
                                                                            ? '#999'
                                                                            : 'inherit',
                                                                }}
                                                            >
                                                                {detail.displayTitle}
                                                                {detail.operator.startsWith(
                                                                    'EC-'
                                                                ) &&
                                                                    gLang(
                                                                        'ticketDetail.inGameLabel'
                                                                    )}
                                                            </span>
                                                        )}
                                                        {detail.action ===
                                                            TicketAction.Withdraw && (
                                                            <Tag
                                                                color="default"
                                                                style={{
                                                                    fontSize: '10px',
                                                                    color: '#999',
                                                                }}
                                                            >
                                                                {gLang(
                                                                    'ticketDetail.revokedMessage'
                                                                )}
                                                            </Tag>
                                                        )}
                                                        {detail.action === TicketAction.Note && (
                                                            <Tag
                                                                color="default"
                                                                style={{
                                                                    fontSize: '10px',
                                                                    color: '#999',
                                                                }}
                                                            >
                                                                {gLang('ticketDetail.internalNote')}
                                                            </Tag>
                                                        )}
                                                        {detail.userReadStatus && (
                                                            <Tooltip
                                                                title={
                                                                    detail.userReadStatus === 'READ'
                                                                        ? gLang(
                                                                              'ticketDetail.userReadStatus.read'
                                                                          )
                                                                        : gLang(
                                                                              'ticketDetail.userReadStatus.unread'
                                                                          )
                                                                }
                                                            >
                                                                {detail.userReadStatus ===
                                                                'READ' ? (
                                                                    <CheckCircleFilled
                                                                        aria-label={gLang(
                                                                            'ticketDetail.userReadStatus.read'
                                                                        )}
                                                                        style={{
                                                                            color: token.colorSuccess,
                                                                        }}
                                                                    />
                                                                ) : (
                                                                    <ClockCircleOutlined
                                                                        aria-label={gLang(
                                                                            'ticketDetail.userReadStatus.unread'
                                                                        )}
                                                                        style={{
                                                                            color: token.colorWarning,
                                                                        }}
                                                                    />
                                                                )}
                                                            </Tooltip>
                                                        )}
                                                        <Text
                                                            disabled
                                                            style={{
                                                                fontSize: 'var(--ec-font-xs)',
                                                                color: '#999',
                                                            }}
                                                        >
                                                            @ {detail.create_time}/{ticket.tid}
                                                        </Text>
                                                        {isAdmin &&
                                                            detail.action === TicketAction.Reply &&
                                                            (detail.operator.startsWith(
                                                                'AUTH_UID_'
                                                            ) ||
                                                                detail.operator.startsWith('AI_') ||
                                                                detail.operator === 'AUTO_SOLVE' ||
                                                                detail.operator === 'AUTO_SOLVER' ||
                                                                detail.operator === 'SYSTEM' ||
                                                                (ticket?.type != null &&
                                                                    TICKET_TYPES_OWN_STATUS_FLOW.includes(
                                                                        ticket.type
                                                                    ))) && (
                                                                <Tooltip
                                                                    title={gLang(
                                                                        'ticketDetail.revoke'
                                                                    )}
                                                                >
                                                                    <Button
                                                                        type="text"
                                                                        size="small"
                                                                        icon={<DeleteOutlined />}
                                                                        style={{
                                                                            padding: '2px 4px',
                                                                            fontSize:
                                                                                'var(--ec-font-xs)',
                                                                            height: '20px',
                                                                            minWidth: '20px',
                                                                            color: '#999',
                                                                            flexShrink: 0,
                                                                        }}
                                                                        onClick={() =>
                                                                            showRevokeModal(
                                                                                detail.id
                                                                            )
                                                                        }
                                                                    />
                                                                </Tooltip>
                                                            )}
                                                        {isAdmin &&
                                                            (detail.action === TicketAction.Note ||
                                                                detail.action ===
                                                                    TicketAction.Withdraw) &&
                                                            !detail.operator?.startsWith('AI_') && (
                                                                <>
                                                                    <Tooltip
                                                                        title={gLang(
                                                                            'ticketDetail.editNote'
                                                                        )}
                                                                    >
                                                                        <Button
                                                                            type="text"
                                                                            size="small"
                                                                            icon={<EditOutlined />}
                                                                            style={{
                                                                                padding: '2px 4px',
                                                                                fontSize:
                                                                                    'var(--ec-font-xs)',
                                                                                height: '20px',
                                                                                minWidth: '20px',
                                                                                color: '#999',
                                                                                flexShrink: 0,
                                                                            }}
                                                                            onClick={() =>
                                                                                showEditNoteModal(
                                                                                    detail
                                                                                )
                                                                            }
                                                                        />
                                                                    </Tooltip>
                                                                    <Tooltip
                                                                        title={gLang(
                                                                            'ticketDetail.convertToReply'
                                                                        )}
                                                                    >
                                                                        <Button
                                                                            type="text"
                                                                            size="small"
                                                                            icon={<EyeOutlined />}
                                                                            style={{
                                                                                padding: '2px 4px',
                                                                                fontSize:
                                                                                    'var(--ec-font-xs)',
                                                                                height: '20px',
                                                                                minWidth: '20px',
                                                                                color: '#999',
                                                                                flexShrink: 0,
                                                                            }}
                                                                            onClick={() =>
                                                                                handleConvertToReply(
                                                                                    detail
                                                                                )
                                                                            }
                                                                        />
                                                                    </Tooltip>
                                                                </>
                                                            )}
                                                    </Flex>
                                                </Paragraph>
                                            )}
                                            {(() => {
                                                const messageStyle = getMessageStyleConfig(
                                                    detail.displayTitle
                                                );
                                                if (messageStyle) {
                                                    return (
                                                        <SystemMessageDisplay
                                                            detail={detail}
                                                            formatReplyContent={formatReplyContent}
                                                            ltransTicketDetailTextColor={
                                                                ltransTicketDetailTextColor
                                                            }
                                                            onApplyAIDraft={content => {
                                                                onApplyAIDraft?.(content);
                                                                messageApi.success(
                                                                    gLang('admin.ticketAiApplied')
                                                                );
                                                                // 滚动到回复卡片
                                                                setTimeout(() => {
                                                                    const replyCard =
                                                                        document.querySelector(
                                                                            '[data-testid="reply-card"]'
                                                                        ) ||
                                                                        document.querySelector(
                                                                            gLang(
                                                                                'admin.ticketReplyTitleSelector'
                                                                            )
                                                                        );
                                                                    if (replyCard) {
                                                                        replyCard.scrollIntoView({
                                                                            behavior: 'smooth',
                                                                            block: 'start',
                                                                        });
                                                                    }
                                                                }, 100);
                                                            }}
                                                            onExecuteAIAction={content => {
                                                                setAiConfirmContent(content);
                                                                setAiConfirmOpen(true);
                                                            }}
                                                        />
                                                    );
                                                }
                                                // 默认显示普通内容
                                                return (
                                                    <Paragraph
                                                        style={{
                                                            color:
                                                                ltransTicketDetailTextColor(
                                                                    detail.action
                                                                ) || 'inherit',
                                                            fontWeight:
                                                                detail.action === TicketAction.Reply
                                                                    ? 'bold'
                                                                    : 'default',
                                                            opacity:
                                                                detail.action ===
                                                                    TicketAction.Withdraw ||
                                                                detail.action === TicketAction.Note
                                                                    ? 0.6
                                                                    : 1,
                                                        }}
                                                    >
                                                        {detail.content
                                                            .split('\n')
                                                            .map((line, index) => (
                                                                <React.Fragment key={index}>
                                                                    {formatReplyContent(line)}
                                                                </React.Fragment>
                                                            ))}
                                                    </Paragraph>
                                                );
                                            })()}
                                            {/*ChatGPT写翻车了，所以做个兼容处理，过滤掉非string的字段*/}
                                            <AttachmentPreview
                                                attachments={
                                                    detail.attachments
                                                        ? detail.attachments.filter(e =>
                                                              typeof (e as
                                                                  | string
                                                                  | {
                                                                        uid: string;
                                                                    }) === 'string'
                                                                  ? e
                                                                  : undefined
                                                          )
                                                        : []
                                                }
                                            />
                                        </Typography>
                                    ),
                                })) || []),
                                ...(ticket.complete_time
                                    ? [
                                          {
                                              key: 'completion',
                                              color:
                                                  ticket.status === TicketStatus.Accept ||
                                                  ticket.status === TicketStatus.AutoAccept ||
                                                  ticket.status === TicketStatus.Entrust
                                                      ? 'green'
                                                      : 'red',
                                              children: (
                                                  <Typography>
                                                      <Paragraph>
                                                          {ticket.status === TicketStatus.Accept ||
                                                          ticket.status === TicketStatus.AutoAccept
                                                              ? gLang('ticket.process', {
                                                                    tid: ticket.tid,
                                                                })
                                                              : (ticket.status ===
                                                                TicketStatus.UserCancel
                                                                    ? gLang('ticket.revocation')
                                                                    : ticket.status ===
                                                                        TicketStatus.Entrust
                                                                      ? gLang('ticket.entrust', {
                                                                            tid: ticket.tid,
                                                                        })
                                                                      : gLang('ticket.reject', {
                                                                            tid: ticket.tid,
                                                                        })
                                                                )
                                                                    .split('\n')
                                                                    .map((line, _index) => (
                                                                        <React.Fragment
                                                                            key={'ending'}
                                                                        >
                                                                            <HTMLComponent
                                                                                content={line}
                                                                            />
                                                                        </React.Fragment>
                                                                    ))}
                                                      </Paragraph>
                                                  </Typography>
                                              ),
                                          },
                                      ]
                                    : []),
                            ]}
                        />
                    ) : (
                        <Space direction="vertical" style={{ width: '100%', marginTop: 32 }}>
                            <Skeleton avatar active paragraph={{ rows: 2 }} />
                            <Skeleton avatar active paragraph={{ rows: 2 }} />
                            <Skeleton avatar active paragraph={{ rows: 2 }} />
                        </Space>
                    )}
                </ConfigProvider>

                {modalOpen && (bv || awemeId || douyinUrl) && (
                    <MonthlyLinkVideoModal
                        bv={bv}
                        awemeId={awemeId}
                        douyinUrl={douyinUrl}
                        open={modalOpen}
                        onCancel={() => {
                            setModalOpen(false);
                            setBv(null);
                            setAwemeId(null);
                            setDouyinUrl(null);
                        }}
                    />
                )}

                {/* 确认执行AI操作建议（受控 Modal，继承主题以适配暗黑模式） */}
                <ResponsiveModal
                    size="compact"
                    title={gLang('admin.ticketConfirmAiAction')}
                    open={aiConfirmOpen}
                    onOk={() => {
                        if (aiConfirmContent) {
                            onExecuteAIAction?.(aiConfirmContent);
                        }
                        setAiConfirmOpen(false);
                        setAiConfirmContent(null);
                    }}
                    onCancel={() => {
                        setAiConfirmOpen(false);
                        setAiConfirmContent(null);
                    }}
                    okText={gLang('admin.ticketConfirmExecute')}
                    cancelText={gLang('cancel')}
                >
                    {gLang('admin.ticketConfirmAiContent')}
                </ResponsiveModal>

                {/* OpenID面板模态框 */}
                <ResponsiveDrawer
                    size="large"
                    title={`OpenID: ${currentOpenid}`}
                    open={openidModalVisible}
                    onClose={() => setOpenidModalVisible(false)}
                    footer={[
                        <Button key="close" onClick={() => setOpenidModalVisible(false)}>
                            {gLang('adminMain.jwt.closeButton')}
                        </Button>,
                    ]}
                >
                    {currentOpenid && <OpenIDPanel openid={currentOpenid} defaultExpanded={true} />}
                </ResponsiveDrawer>
            </Space>
        </>
    );
};

export default TicketDetailComponent;
