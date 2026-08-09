// 管理侧工单操作

import { Alert, App, Button, Form, Image, Input, List, Skeleton, Space } from 'antd';
import { fetchData, submitData } from '@common/axiosConfig';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { gLang } from '@common/language';
import TicketDetailComponent from '../../../../components/TicketDetailComponent';
// import icons if needed
import SuperPanelPlayerComponent from '../../panel/components/SuperPanelPlayerComponent';
import {
    ticketWithCreator,
    ticketWithInitiator,
    ticketWithTarget,
} from '../../../../config/ticketConfig';
import { StaffShortcut } from '@ecuc/shared/types/player.types';
import {
    FeedbackTagSummary,
    Ticket,
    TicketType,
    TicketStatus,
} from '@ecuc/shared/types/ticket.types';
import { PlayerActionCard } from './components/player-action-card/PlayerActionCard';
import { ReputationPanel } from './components/ReputationPanel';
import { TicketReplyForm } from './components/TicketReplyForm';
import { TicketActionCard } from './components/TicketActionCard';
import QuickOpsComponent from './components/QuickOpsComponent';
import MediaPanelCard from './components/MediaPanelCard';
import OpenidPanelComponent from './components/openid-panel/OpenIDPanel';
import useDarkMode from '@common/hooks/useDarkMode';
import { useAuth } from '@common/contexts/AuthContext';
import ShareTicketButtons from './components/ShareTicketButtons';
import PageMeta from '../../../../components/PageMeta/PageMeta';
import { generateAdminTicketMeta } from '@common/utils/ticketMeta.utils';
import MediaMonthlyTicketsPanel from './components/MediaMonthlyTicketsPanel';
import {
    notifyTicketStatusUpdate,
    notifyTicketCountUpdate,
} from '@common/hooks/useTicketStatusUpdate';
import { MEDIA_TYPES } from '@ecuc/shared/constants/media.constants';
import { FeedbackCenterCard } from './components/FeedbackCenterCard';
import { FeedbackFormatCard } from './components/FeedbackFormatCard';
import LinkedRecommendationCard from './components/LinkedRecommendationCard';
import { TicketAdmissionCard } from './components/TicketAdmissionCard';
import { JudgementQuickCreateCard } from './components/JudgementQuickCreateCard';
import { PageShell } from '@common/components/PageLayout';
import { JudgementPreviewCard } from './components/JudgementPreviewCard';
import { TicketTemplatePanel } from './ticket-templates/TicketTemplatePanel';
import TicketWorkloadCard from './components/TicketWorkloadCard';
import TicketRatingAdminCard from './components/TicketRatingAdminCard';
import { isSpecialTicketChannel } from '@ecuc/shared/constants/special-ticket-channel.constants';
import { SpecialTicketQuickNotes } from './components/SpecialTicketQuickNotes';
import { ResponsiveModal, ResponsiveDrawer } from '@common/components/Overlay';
import { instantImagePreviewConfig } from '@common/components/ImagePreview/previewConfig';
import { RecruitmentInterviewControl } from './components/RecruitmentInterviewControl';

interface TicketOperateProps {
    tid?: string;
    ticket?: Ticket;
    onActionComplete?: () => void;
}

const TicketOperate = (props: TicketOperateProps) => {
    const { type, tid: paramsTid } = useParams();
    const { tid: propTid, ticket: propTicket, onActionComplete: propOnActionComplete } = props;
    const tid = propTid || paramsTid;
    const [ticket, setTicket] = useState<Ticket | undefined>(propTicket);
    const [shortcuts, setShortcuts] = useState<StaffShortcut[]>([]);
    const [spinning, setSpinning] = useState(false);
    const [isFormDisabled, setIsFormDisabled] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [returnToMy, setReturnToMy] = useState(false);
    const [doRefresh, setDoRefresh] = useState(false);
    const [previewEcid, setPreviewEcid] = useState<string | null>(null);
    const [previewDefaultTab, setPreviewDefaultTab] = useState<string | undefined>(undefined);
    const [previewInitialSettings, setPreviewInitialSettings] = useState<any>(undefined);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    // 已移至 MediaPanelCard 内部的媒体面板状态
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const { modal } = App.useApp();
    const { message: messageApi } = App.useApp();
    const isDarkMode = useDarkMode();
    const { user } = useAuth();
    const ticketDetailRef = useRef<HTMLDivElement>(null);
    const cardRefsMap = useRef<Record<string, HTMLDivElement | null>>({});
    const [cardNavModalOpen, setCardNavModalOpen] = useState(false);
    const [workloadModalOpen, setWorkloadModalOpen] = useState(false);
    const [navigateAfterWorkload, setNavigateAfterWorkload] = useState(false);
    const [forceShowCardKeys, setForceShowCardKeys] = useState<Set<string>>(new Set());
    /** Params when adding card from nav (e.g. custom ecid for player cards) */
    const [cardNavParams, setCardNavParams] = useState<Record<string, { ecid?: string }>>({});
    /** 跳转玩家/目标/OpenID 卡片时弹出：编辑 initiator、target 或 creator_openid（仅前端），{ key, value } 或 null */
    const [playerCardEditModal, setPlayerCardEditModal] = useState<{
        key: 'playerActionInitiator' | 'playerActionTarget' | 'openidPanel';
        value: string;
    } | null>(null);
    /** FB format: true = show feedback-style view in card and hide TicketDetailComponent; false = normal */
    const [feedbackFormatEnabled, setFeedbackFormatEnabled] = useState(true);
    /** JG format: show public judgement preview/actions and hide raw ticket body/reply. */
    const [judgementPreviewEnabled, setJudgementPreviewEnabled] = useState(true);
    /** GU工单的过程标签，由 FeedbackFormatCard 加载 /feedback/detail 后回传；null=无标签，undefined=未加载 */
    const [feedbackProgressTag, setFeedbackProgressTag] = useState<
        FeedbackTagSummary | null | undefined
    >(undefined);
    const isFeedbackFormatView = ticket?.type === TicketType.Feedback && feedbackFormatEnabled;
    const isJudgementPreviewView = ticket?.type === TicketType.Judgement && judgementPreviewEnabled;
    const isSpecialChannelTicket = Boolean(ticket && isSpecialTicketChannel(ticket.type));
    const canProcessSpecialChannelTicket =
        !isSpecialChannelTicket || String(ticket?.advisor_uid ?? '') === String(user?.userid ?? '');

    const CARD_NAV_KEYS: string[] = [
        'feedbackFormat',
        'judgementPreview',
        'judgementQuickCreate',
        'ticketAdmission',
        'ticketDetail',
        'recruitmentInterview',
        'shareButtons',
        'reputationInitiator',
        'reputationTarget',
        'playerActionInitiator',
        'playerActionTarget',
        'mediaPanel',
        'mediaMonthly',
        'wikiBinding',
        'feedbackCenter',
        'ticketTemplateGuide',
        'replyForm',
        'ticketAction',
        'openidPanel',
        'quickOps',
    ];

    const scrollToCard = (key: string) => {
        const el = cardRefsMap.current[key];
        if (el) {
            requestAnimationFrame(() => {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }
    };

    /** 跳转时需先弹窗编辑的卡片（initiator / target / creator_openid，仅前端生效） */
    const CARDS_WITH_EDIT_MODAL: (
        'playerActionInitiator' | 'playerActionTarget' | 'openidPanel'
    )[] = ['playerActionInitiator', 'playerActionTarget', 'openidPanel'];

    const CARD_NAV_SCROLL_MAP: Partial<Record<string, string>> = {
        reputationInitiator: 'playerActionInitiator',
        reputationTarget: 'playerActionTarget',
    };

    const EDIT_MODAL_LABEL_MAP: Record<
        'playerActionInitiator' | 'playerActionTarget' | 'openidPanel',
        string
    > = {
        playerActionInitiator: 'ticketOperate.cardNav.editInitiatorLabel',
        playerActionTarget: 'ticketOperate.cardNav.editTargetLabel',
        openidPanel: 'ticketOperate.cardNav.editCreatorOpenidLabel',
    };
    const EDIT_MODAL_PLACEHOLDER_MAP: Record<
        'playerActionInitiator' | 'playerActionTarget' | 'openidPanel',
        string
    > = {
        playerActionInitiator: 'ECID',
        playerActionTarget: 'ECID',
        openidPanel: 'OpenID',
    };

    const handleCardNavClick = (key: string) => {
        const scrollKey = CARD_NAV_SCROLL_MAP[key] || key;
        if (CARDS_WITH_EDIT_MODAL.includes(key as any) && ticket) {
            setCardNavModalOpen(false);
            const value =
                key === 'playerActionInitiator'
                    ? (ticket.initiator ?? '')
                    : key === 'playerActionTarget'
                      ? (ticket.target ?? '')
                      : (ticket.creator_openid ?? '');
            setPlayerCardEditModal({
                key: key as 'playerActionInitiator' | 'playerActionTarget' | 'openidPanel',
                value,
            });
            return;
        }
        setCardNavModalOpen(false);
        setForceShowCardKeys(prev => new Set(prev).add(scrollKey));
        // 某些卡片由“添加”动作才会挂载；等 React 提交后再滚动，避免点击无反馈。
        requestAnimationFrame(() => {
            requestAnimationFrame(() => scrollToCard(scrollKey));
        });
    };

    /** 确认修改发起人/目标/申请人 OpenID（仅前端），更新 ticket 状态并跳转到对应卡片 */
    const handlePlayerCardEditConfirm = () => {
        if (!playerCardEditModal || !ticket) return;
        const trimmed = playerCardEditModal.value.trim();
        setTicket(prev => {
            if (!prev) return prev;
            if (playerCardEditModal.key === 'playerActionInitiator')
                return { ...prev, initiator: trimmed };
            if (playerCardEditModal.key === 'playerActionTarget')
                return { ...prev, target: trimmed };
            if (playerCardEditModal.key === 'openidPanel')
                return { ...prev, creator_openid: trimmed };
            return prev;
        });
        setForceShowCardKeys(prev => new Set(prev).add(playerCardEditModal.key));
        if (playerCardEditModal.key !== 'openidPanel') {
            setCardNavParams(prev => ({ ...prev, [playerCardEditModal.key]: { ecid: trimmed } }));
        }
        setPlayerCardEditModal(null);
        setTimeout(() => scrollToCard(playerCardEditModal.key), 100);
    };

    // 获得工单信息
    useEffect(() => {
        setSpinning(true);
        Promise.all([
            fetchData({
                url: '/ticket/detail',
                method: 'GET',
                data: { tid: tid },
                setData: ticket => {
                    setTicket(ticket);
                },
            }),
            fetchData({
                url: '/shortcut/list',
                method: 'GET',
                data: {},
                setData: setShortcuts,
            }),
        ]).then(() => {
            setSpinning(false);
        });
        setDoRefresh(false);
    }, [doRefresh, tid, type]);

    // 更新工单详情的函数
    const updateTicketDetail = async () => {
        await fetchData({
            url: '/ticket/detail',
            method: 'GET',
            data: { tid: tid },
            setData: updatedTicket => {
                setTicket(updatedTicket);
            },
        });
    };

    const toLink = (() => {
        // 如果是媒体相关工单类型且有backToMy参数，跳转到媒体管理页面
        if (type === 'backToMy' && ticket && MEDIA_TYPES.includes(ticket.type)) {
            return '/media/ticket/my';
        }
        // 如果是backToMy参数，跳转到普通工单页面
        if (type === 'backToMy') {
            return '/ticket/my';
        }
        // 其他情况跳转到分配页面
        return '/ticket/assign/' + type;
    })();

    const finishTicketActionFlow = () => {
        if (propOnActionComplete) {
            propOnActionComplete();
        } else {
            navigate(returnToMy ? '/ticket/my' : toLink);
        }
    };

    const handleWorkloadOpenChange = (nextOpen: boolean) => {
        setWorkloadModalOpen(nextOpen);
        if (!nextOpen && navigateAfterWorkload) {
            setNavigateAfterWorkload(false);
            finishTicketActionFlow();
        }
    };

    const handleTerminalActionComplete = async () => {
        await updateTicketDetail();
        setNavigateAfterWorkload(true);
        setWorkloadModalOpen(true);
    };

    // 完成本工单处理
    const formFinish = async (values: any) => {
        await submitData({
            data: {
                tid: tid,
                details: values.details,
                files: uploadedFiles,
                action: values.type || 'reply',
                templateUsage: values.templateUsage,
                manualShortReply: values.manualShortReply,
            },
            url: '/ticket/admin',
            redirectTo: '',
            successMessage: 'ticketOperate.success',
            method: 'POST',
            setIsFormDisabled: setIsFormDisabled,
            setIsModalOpen: () => {},
        });
        // 清空上传文件列表
        setUploadedFiles([]);
        form.resetFields();
        // 只更新工单详情，不刷新整个页面
        await updateTicketDetail();

        // 通知工单状态更新
        if (values.type === 'reply') {
            notifyTicketStatusUpdate(Number(tid), TicketStatus.WaitingReply);
        } else if (values.type === 'process') {
            notifyTicketStatusUpdate(Number(tid), TicketStatus.Accept);
        } else if (values.type === 'reject') {
            notifyTicketStatusUpdate(Number(tid), TicketStatus.Reject);
        }

        // 通知工单数量更新
        notifyTicketCountUpdate();
    };

    // 处理预览关闭
    const handleClosePreview = async () => {
        setPreviewEcid(null);
        setPreviewDefaultTab(undefined);
        setPreviewInitialSettings(undefined);
        // 关闭超级面板后刷新工单详情
        await updateTicketDetail();
    };

    // 处理AI回复草稿应用
    const handleApplyAIDraft = (content: string) => {
        const currentDetails = form.getFieldValue('details') || '';
        form.setFieldValue('details', currentDetails + (currentDetails ? '\n' : '') + content);
    };

    // 处理AI操作建议执行
    const handleExecuteAIAction = async (actionJson: string) => {
        try {
            const actions = JSON.parse(actionJson);
            if (!Array.isArray(actions)) {
                messageApi.error(gLang('admin.ticketAiFormatError'));
                return;
            }

            // 执行每个操作
            for (const action of actions) {
                if (!action.type || action.data === undefined) {
                    messageApi.error(gLang('admin.ticketOpFormatError'));
                    continue;
                }

                await fetchData({
                    url: '/ec/fast-action',
                    method: 'POST',
                    data: {
                        ecid: ticket?.initiator || '',
                        action: action.type,
                        value: action.data,
                        authorizer: user?.userid || '',
                        tid: tid,
                    },
                    setData: () => {
                        messageApi.success(gLang('admin.ticketOpSuccess', { type: action.type }));
                    },
                });
            }

            // 执行完毕后刷新工单详情
            await updateTicketDetail();
        } catch {
            messageApi.error(gLang('admin.ticketAiFormatOrExecFailed'));
        }
    };

    return (
        <PageShell variant="wide">
            {/* 动态页面Meta信息 */}
            {ticket && <PageMeta {...generateAdminTicketMeta(ticket)} url={window.location.href} />}

            {/* 截图图片预览 */}
            <Image
                style={{ display: 'none' }}
                preview={{
                    ...instantImagePreviewConfig,
                    visible: !!previewImage,
                    src: previewImage ?? '',
                    onVisibleChange: (vis: boolean) => {
                        if (!vis) setPreviewImage(null);
                    },
                }}
            />
            <Skeleton active loading={spinning}>
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                    {/* FB格式工单卡片：仅对 GU 显示，支持反馈格式/正常切换、按楼回复、打开管理面板 */}
                    {(ticket?.type === TicketType.Feedback ||
                        forceShowCardKeys.has('feedbackFormat')) &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['feedbackFormat'] = el;
                            }}
                        >
                            <FeedbackFormatCard
                                ticket={ticket}
                                onRefresh={updateTicketDetail}
                                feedbackFormatEnabled={feedbackFormatEnabled}
                                setFeedbackFormatEnabled={setFeedbackFormatEnabled}
                                forceShow={forceShowCardKeys.has('feedbackFormat')}
                                onFeedbackDetailLoaded={f =>
                                    setFeedbackProgressTag(f.progressTag ?? null)
                                }
                            />
                        </div>
                    ) : null}

                    {ticket?.type === TicketType.Judgement && (
                        <div
                            ref={el => {
                                cardRefsMap.current['judgementPreview'] = el;
                            }}
                        >
                            <JudgementPreviewCard
                                ticket={ticket}
                                previewEnabled={judgementPreviewEnabled}
                                setPreviewEnabled={setJudgementPreviewEnabled}
                                onRefresh={updateTicketDetail}
                            />
                        </div>
                    )}

                    {/*工单内容组件（FB 且开启反馈格式时由 FeedbackFormatCard 展示，此处隐藏）*/}
                    {!isFeedbackFormatView && !isJudgementPreviewView ? (
                        <div
                            ref={el => {
                                (
                                    ticketDetailRef as React.MutableRefObject<HTMLDivElement | null>
                                ).current = el;
                                cardRefsMap.current['ticketDetail'] = el;
                            }}
                        >
                            <TicketDetailComponent
                                ticket={ticket}
                                isAdmin={true}
                                onRefresh={updateTicketDetail}
                                onApplyAIDraft={handleApplyAIDraft}
                                onExecuteAIAction={handleExecuteAIAction}
                            />
                        </div>
                    ) : (
                        <div
                            ref={el => {
                                (
                                    ticketDetailRef as React.MutableRefObject<HTMLDivElement | null>
                                ).current = el;
                                cardRefsMap.current['ticketDetail'] = el;
                            }}
                        />
                    )}

                    {ticket?.type === TicketType.Application && (
                        <div
                            ref={el => {
                                cardRefsMap.current['recruitmentInterview'] = el;
                            }}
                        >
                            <RecruitmentInterviewControl
                                tid={ticket.tid}
                                onTicketRefresh={updateTicketDetail}
                            />
                        </div>
                    )}

                    {/* 分享按钮 */}
                    <div
                        ref={el => {
                            cardRefsMap.current['shareButtons'] = el;
                        }}
                    >
                        <ShareTicketButtons
                            ticket={ticket}
                            ticketDetailRef={ticketDetailRef}
                            isDarkMode={isDarkMode}
                            user={user}
                            setPreviewImage={setPreviewImage}
                        />
                    </div>

                    {/* 玩家操作卡片 */}
                    {(ticket && ticketWithInitiator(ticket) && ticket.initiator) ||
                    (forceShowCardKeys.has('playerActionInitiator') &&
                        (ticket?.initiator || cardNavParams.playerActionInitiator?.ecid))
                        ? (() => {
                              const ecid =
                                  ticket?.initiator ??
                                  cardNavParams.playerActionInitiator?.ecid ??
                                  '';
                              return ecid ? (
                                  <div
                                      ref={el => {
                                          cardRefsMap.current['playerActionInitiator'] = el;
                                      }}
                                  >
                                      <PlayerActionCard
                                          key={`initiator-${ticket?.tid ?? 'param'}-${ecid}`}
                                          ecid={ecid}
                                          ticketType={ticket?.type}
                                          playerType={
                                              ticket
                                                  ? gLang(
                                                        isSpecialTicketChannel(ticket.type)
                                                            ? 'ticketList.account.special'
                                                            : 'ticketList.account.' + ticket.type
                                                    )
                                                  : gLang(
                                                        'ticketOperate.cardNav.playerActionInitiator'
                                                    )
                                          }
                                          shortcuts={shortcuts.filter(sc =>
                                              ['A', 'B'].includes(sc.type)
                                          )}
                                          onPreview={(ecid, tab, settings) => {
                                              setPreviewEcid(ecid);
                                              setPreviewDefaultTab(tab);
                                              setPreviewInitialSettings(settings);
                                          }}
                                          userRole="initiator"
                                          tid={tid}
                                          ticketTitle={ticket?.title}
                                          ticketDetails={ticket?.details}
                                          updateTicketDetail={updateTicketDetail}
                                      />
                                      {/* 信誉分面板 */}
                                      <div style={{ marginTop: 8 }}>
                                          <ReputationPanel
                                              ecid={ecid}
                                              ticketTid={ticket?.tid}
                                              onReputationChange={() => updateTicketDetail?.()}
                                              isMobile={window.innerWidth < 768}
                                          />
                                      </div>
                                  </div>
                              ) : null;
                          })()
                        : null}

                    {/* 目标玩家操作卡片 */}
                    {(ticket && ticketWithTarget(ticket) && ticket.target) ||
                    (forceShowCardKeys.has('playerActionTarget') &&
                        (ticket?.target || cardNavParams.playerActionTarget?.ecid))
                        ? (() => {
                              const ecid =
                                  ticket?.target ?? cardNavParams.playerActionTarget?.ecid ?? '';
                              return ecid ? (
                                  <div
                                      ref={el => {
                                          cardRefsMap.current['playerActionTarget'] = el;
                                      }}
                                  >
                                      <PlayerActionCard
                                          key={`target-${ticket?.tid ?? 'param'}-${ecid}`}
                                          ecid={ecid}
                                          ticketType={ticket?.type}
                                          playerType={
                                              ticket
                                                  ? gLang(
                                                        isSpecialTicketChannel(ticket.type)
                                                            ? 'ticketList.target.special'
                                                            : 'ticketList.target.' + ticket.type
                                                    )
                                                  : gLang(
                                                        'ticketOperate.cardNav.playerActionTarget'
                                                    )
                                          }
                                          shortcuts={shortcuts.filter(sc =>
                                              ['A', 'B'].includes(sc.type)
                                          )}
                                          onPreview={(ecid, tab, settings) => {
                                              setPreviewEcid(ecid);
                                              setPreviewDefaultTab(tab);
                                              setPreviewInitialSettings(settings);
                                          }}
                                          userRole="target"
                                          tid={tid}
                                          ticketTitle={ticket?.title}
                                          ticketDetails={ticket?.details}
                                          updateTicketDetail={updateTicketDetail}
                                      />
                                  </div>
                              ) : null;
                          })()
                        : null}

                    {/* 媒体综合卡片（面板入口 + E点发放 + 更换兑奖账号） */}
                    {((ticket && ticketWithCreator(ticket)) ||
                        forceShowCardKeys.has('mediaPanel')) &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['mediaPanel'] = el;
                            }}
                        >
                            <MediaPanelCard ticket={ticket} onRefresh={updateTicketDetail} />
                        </div>
                    ) : null}

                    {/* 媒体月度工单面板 */}
                    {((ticket && ticketWithCreator(ticket)) ||
                        forceShowCardKeys.has('mediaMonthly')) &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['mediaMonthly'] = el;
                            }}
                        >
                            <MediaMonthlyTicketsPanel ticket={ticket} />
                        </div>
                    ) : null}

                    {/* 反馈关联状态卡片 */}
                    {ticket && (
                        <LinkedRecommendationCard
                            tid={ticket.tid}
                            refreshKey={ticket.details?.length}
                            onRevoke={updateTicketDetail}
                        />
                    )}

                    {ticket?.type === TicketType.Argument && (
                        <div
                            ref={el => {
                                cardRefsMap.current['ticketAdmission'] = el;
                            }}
                        >
                            <TicketAdmissionCard ticket={ticket} onRefresh={updateTicketDetail} />
                        </div>
                    )}

                    {ticket?.type === TicketType.ReportPlayer &&
                        ticket.judgementAttendance?.status === 'DECLINED' && (
                            <Alert
                                type={
                                    ticket.judgementAttendance.reportChannelRestrictionExpired
                                        ? 'info'
                                        : 'error'
                                }
                                showIcon
                                message={gLang('ticketDetail.judgementGuide.adminDeclinedMessage')}
                                description={
                                    ticket.judgementAttendance.reportChannelRestricted
                                        ? gLang(
                                              'ticketDetail.judgementGuide.adminRestrictedDescription',
                                              {
                                                  expiresAt: ticket.judgementAttendance
                                                      .reportChannelRestrictedUntil
                                                      ? new Date(
                                                            ticket.judgementAttendance
                                                                .reportChannelRestrictedUntil
                                                        ).toLocaleString('zh-CN')
                                                      : '-',
                                              }
                                          )
                                        : ticket.judgementAttendance.reportChannelRestrictionExpired
                                          ? gLang(
                                                'ticketDetail.judgementGuide.adminRestrictionExpiredDescription'
                                            )
                                          : gLang(
                                                'ticketDetail.judgementGuide.adminRestrictionMissingDescription'
                                            )
                                }
                            />
                        )}

                    {(ticket?.type === TicketType.Argument ||
                        ticket?.type === TicketType.ReportPlayer ||
                        forceShowCardKeys.has('judgementQuickCreate')) &&
                        ticket && (
                            <div
                                ref={el => {
                                    cardRefsMap.current['judgementQuickCreate'] = el;
                                }}
                            >
                                <JudgementQuickCreateCard
                                    ticket={ticket}
                                    onRefresh={updateTicketDetail}
                                    showWhenUnavailable={forceShowCardKeys.has(
                                        'judgementQuickCreate'
                                    )}
                                />
                            </div>
                        )}

                    {/* 反馈中心卡片（JY工单） */}
                    {((ticket && ticket.type === TicketType.Suggestion) ||
                        forceShowCardKeys.has('feedbackCenter')) &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['feedbackCenter'] = el;
                            }}
                        >
                            <FeedbackCenterCard
                                ticket={ticket}
                                onRefresh={updateTicketDetail}
                                forceShowWithoutMatch={forceShowCardKeys.has('feedbackCenter')}
                            />
                        </div>
                    ) : null}

                    {/* 工单处理向导：位于回复工单卡片上一层 */}
                    {!isFeedbackFormatView &&
                    !isJudgementPreviewView &&
                    !isSpecialChannelTicket &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['ticketTemplateGuide'] = el;
                            }}
                        >
                            <TicketTemplatePanel
                                ticket={ticket}
                                form={form}
                                onDirectSend={usage => {
                                    form.setFieldValue('templateUsage', usage);
                                    form.submit();
                                }}
                            />
                        </div>
                    ) : null}

                    {/*回复工单卡片（FB/JG 开启专用预览时由对应卡片承载，此处隐藏）*/}
                    <div
                        ref={el => {
                            cardRefsMap.current['replyForm'] = el;
                        }}
                    >
                        {!isFeedbackFormatView &&
                            !isJudgementPreviewView &&
                            canProcessSpecialChannelTicket && (
                                <>
                                    <TicketReplyForm
                                        form={form}
                                        ticket={ticket}
                                        shortcuts={shortcuts.filter(sc => sc.type === 'M')}
                                        isSubmitting={isFormDisabled}
                                        uploadedFiles={uploadedFiles}
                                        onUploadChange={setUploadedFiles}
                                        onSubmit={formFinish}
                                        onReturnToMyChange={setReturnToMy}
                                        isUploading={isUploading}
                                        setIsUploading={setIsUploading}
                                        onOpenCardNav={() => setCardNavModalOpen(true)}
                                    />
                                    {ticket && isSpecialChannelTicket && (
                                        <SpecialTicketQuickNotes ticket={ticket} />
                                    )}
                                </>
                            )}
                    </div>

                    {/*操作工单卡片*/}
                    {(ticket || forceShowCardKeys.has('ticketAction')) &&
                    ticket &&
                    canProcessSpecialChannelTicket &&
                    !(ticket.type === TicketType.Feedback && feedbackProgressTag != null) ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['ticketAction'] = el;
                            }}
                        >
                            <TicketActionCard
                                ticket={ticket}
                                form={form}
                                modal={modal}
                                formFinish={formFinish}
                                submitData={submitData}
                                setIsFormDisabled={setIsFormDisabled}
                                navigate={navigate}
                                returnToMy={returnToMy}
                                toLink={toLink}
                                tid={tid}
                                onActionComplete={
                                    propOnActionComplete
                                        ? propOnActionComplete
                                        : ticket?.type === TicketType.Feedback
                                          ? updateTicketDetail
                                          : undefined
                                }
                                onTerminalActionComplete={handleTerminalActionComplete}
                            />
                        </div>
                    ) : null}

                    {ticket && <TicketRatingAdminCard key={ticket.tid} tid={ticket.tid} />}

                    {ticket && String(ticket.advisor_uid || '') === String(user?.userid || '') && (
                        <TicketWorkloadCard
                            key={ticket.tid}
                            tid={ticket.tid}
                            ticketType={ticket.type}
                            open={workloadModalOpen}
                            onOpenChange={handleWorkloadOpenChange}
                        />
                    )}

                    {/* 申请人Openid操作面板 */}
                    {!isFeedbackFormatView &&
                    (ticket || forceShowCardKeys.has('openidPanel')) &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['openidPanel'] = el;
                            }}
                        >
                            <OpenidPanelComponent
                                openid={ticket.creator_openid || ''}
                                ticketRestrictionSourceTid={Number(ticket.tid)}
                                ticketRestrictionDefaultType={ticket.type}
                            />
                        </div>
                    ) : null}

                    {/*开发者模式*/}
                    {!isFeedbackFormatView &&
                    (ticket || forceShowCardKeys.has('quickOps')) &&
                    ticket ? (
                        <div
                            ref={el => {
                                cardRefsMap.current['quickOps'] = el;
                            }}
                        >
                            <QuickOpsComponent
                                ticket={ticket}
                                setIsFormDisabled={setIsFormDisabled}
                                messageApi={messageApi}
                                modal={modal}
                            />
                        </div>
                    ) : null}

                    {/* 卡片导航模态框 */}
                    <ResponsiveModal
                        size="compact"
                        title={gLang('ticketOperate.cardNav.title')}
                        open={cardNavModalOpen}
                        onCancel={() => setCardNavModalOpen(false)}
                        footer={null}
                    >
                        <List
                            dataSource={CARD_NAV_KEYS}
                            renderItem={(key: string) => (
                                <List.Item
                                    actions={[
                                        <Button
                                            key="jump"
                                            type="link"
                                            size="small"
                                            onClick={() => handleCardNavClick(key)}
                                        >
                                            {gLang('ticketOperate.cardNav.jump')}
                                        </Button>,
                                    ]}
                                >
                                    <List.Item.Meta title={gLang(`ticketOperate.cardNav.${key}`)} />
                                </List.Item>
                            )}
                        />
                    </ResponsiveModal>

                    {/* 跳转玩家/目标卡片时：修改 initiator 或 target（仅前端生效） */}
                    <ResponsiveModal
                        size="compact"
                        title={gLang('ticketOperate.cardNav.editInitiatorTargetTitle')}
                        open={!!playerCardEditModal}
                        onCancel={() => setPlayerCardEditModal(null)}
                        onOk={handlePlayerCardEditConfirm}
                        okText={gLang('ok')}
                        cancelText={gLang('cancel')}
                    >
                        {playerCardEditModal && (
                            <>
                                <div style={{ marginBottom: 8 }}>
                                    <span
                                        style={{
                                            color: 'var(--ant-color-text-secondary)',
                                            fontSize: 'var(--ec-font-xs)',
                                        }}
                                    >
                                        {gLang('ticketOperate.cardNav.editFrontendOnlyHint')}
                                    </span>
                                </div>
                                <div style={{ marginBottom: 16 }}>
                                    <label style={{ display: 'block', marginBottom: 4 }}>
                                        {gLang(EDIT_MODAL_LABEL_MAP[playerCardEditModal.key])}
                                    </label>
                                    <Input
                                        value={playerCardEditModal.value}
                                        onChange={e =>
                                            setPlayerCardEditModal(prev =>
                                                prev ? { ...prev, value: e.target.value } : null
                                            )
                                        }
                                        placeholder={
                                            EDIT_MODAL_PLACEHOLDER_MAP[playerCardEditModal.key]
                                        }
                                        allowClear
                                    />
                                </div>
                            </>
                        )}
                    </ResponsiveModal>

                    {/* 玩家超级面板 Modal */}
                    <ResponsiveDrawer
                        size="large"
                        title={`${gLang('ticketOperate.modifyPlayer')}${previewEcid}`}
                        open={!!previewEcid}
                        onClose={handleClosePreview}
                        footer={null}
                    >
                        <div
                            style={{
                                overflowX: 'hidden',
                                overflowY: 'scroll',
                                minHeight: '88vh',
                            }}
                        >
                            <SuperPanelPlayerComponent
                                key={previewEcid}
                                ecid={previewEcid ?? ''}
                                tid={tid ? parseInt(tid) : null}
                                defaultTab={previewDefaultTab}
                                initialSettings={previewInitialSettings}
                                setDoRefresh={() => {}}
                            />
                        </div>
                    </ResponsiveDrawer>
                </Space>
            </Skeleton>
        </PageShell>
    );
};

export default TicketOperate;
