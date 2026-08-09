// OpenID面板组件

import React, { useCallback, useEffect, useState } from 'react';
import { App, Form, Grid, Input, InputNumber, Select, Spin } from 'antd';
import {
    CheckCircleOutlined,
    DisconnectOutlined,
    QuestionCircleOutlined,
    StopOutlined,
} from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { Ticket, TicketType } from '@ecuc/shared/types/ticket.types';
import { CreateAiCenterChannelRestrictionsRequest } from '@ecuc/shared/types/ai-center.types';
import { TICKET_TYPE_NAME_MAP } from '@ecuc/shared/constants/ticket.constants';
import { BindPlayer } from '@ecuc/shared/types/player.types';
import { UserBindStatus } from '@ecuc/shared/types';
import UserBindingSummary from './UserBindingSummary';
import OpenIDTicketModal from './OpenIDTicketModal';
import TicketDetailModal from './TicketDetailModal';
import AccountManagementModal from './AccountManagementModal';
import BindingHistoryModal from './BindingHistoryModal';
import PunishmentManagementModal from './PunishmentManagementModal';
import { invalidatePlayerBasicCache } from '@common/hooks/usePlayerBasicCache';
import { notifyOpenidNotesChanged, useOpenidNotes } from '@common/hooks/useOpenidNotes';
import { ResponsiveModal } from '@common/components/Overlay';
import { useAuth } from '@common/contexts/AuthContext';

const { useBreakpoint } = Grid;

interface OpenidPanelComponentProps {
    openid: string;
    defaultExpanded?: boolean;
    ticketRestrictionSourceTid?: number;
    ticketRestrictionDefaultType?: TicketType;
}

const OpenidPanelComponent: React.FC<OpenidPanelComponentProps> = ({
    openid,
    defaultExpanded = false,
    ticketRestrictionSourceTid,
    ticketRestrictionDefaultType,
}) => {
    const { user } = useAuth();
    const screens = useBreakpoint();

    // 状态变量
    const [spinAll, setSpinAll] = useState<boolean>(true);
    const [ticketList, setTicketList] = useState<Ticket[]>([]);
    const [bindList, setBindList] = useState<BindPlayer[]>([]);
    const { notes } = useOpenidNotes(openid);
    const [previewTid, setPreviewTid] = useState<number | null>(null);
    const [ticketDetail, setTicketDetail] = useState<Ticket | null>(null);
    const { message: messageApi } = App.useApp();
    // 模态框状态
    const [ticketsModalVisible, setTicketsModalVisible] = useState<boolean>(false);
    const [bindingModalVisible, setBindingModalVisible] = useState<boolean>(false);
    const [bindingHistoryModalVisible, setBindingHistoryModalVisible] = useState<boolean>(false);
    const [punishmentModalVisible, setPunishmentModalVisible] = useState<boolean>(false);
    const [noteModalVisible, setNoteModalVisible] = useState<boolean>(false);
    const [restrictionModalVisible, setRestrictionModalVisible] = useState<boolean>(false);
    const [noteSubmitting, setNoteSubmitting] = useState<boolean>(false);
    const [restrictionSubmitting, setRestrictionSubmitting] = useState<boolean>(false);
    const [modalLoading, setModalLoading] = useState<boolean>(false);
    const [detailLoading, setDetailLoading] = useState<boolean>(false);
    const [noteForm] = Form.useForm<{ note: string }>();
    const [restrictionForm] = Form.useForm<CreateAiCenterChannelRestrictionsRequest>();
    const ticketTypeOptions = React.useMemo(
        () =>
            Object.entries(TICKET_TYPE_NAME_MAP)
                .filter(
                    ([type]) =>
                        type &&
                        type !== TicketType.None &&
                        (type !== TicketType.Application || user?.permission?.includes('ticket.AP'))
                )
                .map(([type, name]) => ({ value: type, label: `${name}（${type}）` })),
        [user?.permission]
    );

    const fetchUserBindings = useCallback(() => {
        setSpinAll(true);

        // 请求绑定的游戏账号列表
        fetchData({
            url: '/user/userBindList',
            method: 'GET',
            data: { openid },
            setData: value => {
                setBindList(value.result ?? []);
                setSpinAll(false);
            },
        });
    }, [openid]);

    useEffect(() => {
        fetchUserBindings();
    }, [fetchUserBindings]);

    const handleAddNote = async ({ note }: { note: string }) => {
        setNoteSubmitting(true);
        try {
            await fetchData({
                url: '/user/openid-notes',
                method: 'POST',
                data: { openid, note },
            });
            messageApi.success(gLang('openidPanel.addNoteSuccess'));
            setNoteModalVisible(false);
            noteForm.resetFields();
            invalidatePlayerBasicCache(bindList.map(binding => binding.ecid));
            notifyOpenidNotesChanged([openid]);
        } finally {
            setNoteSubmitting(false);
        }
    };

    const openRestrictionModal = () => {
        setRestrictionModalVisible(true);
    };

    useEffect(() => {
        if (!restrictionModalVisible) return;
        const defaultTicketType =
            ticketRestrictionDefaultType &&
            ticketTypeOptions.some(option => option.value === ticketRestrictionDefaultType)
                ? ticketRestrictionDefaultType
                : TicketType.ReportPlayer;
        restrictionForm.setFieldsValue({
            openid,
            ticketTypes: [defaultTicketType],
            days: 7,
            reason: '',
            sourceTid: ticketRestrictionSourceTid,
        });
    }, [
        openid,
        restrictionForm,
        restrictionModalVisible,
        ticketRestrictionDefaultType,
        ticketRestrictionSourceTid,
        ticketTypeOptions,
    ]);

    const handleCreateRestrictions = async (values: CreateAiCenterChannelRestrictionsRequest) => {
        setRestrictionSubmitting(true);
        try {
            await fetchData({
                url: '/ai-center/channel-restrictions',
                method: 'POST',
                data: {
                    ...values,
                    openid,
                    sourceTid: ticketRestrictionSourceTid,
                },
            });
            messageApi.success(gLang('openidPanel.restrictTicketsSuccess'));
            setRestrictionModalVisible(false);
            restrictionForm.resetFields();
        } finally {
            setRestrictionSubmitting(false);
        }
    };

    // ---------- 打开工单列表模态框 ----------
    const showTicketsModal = () => {
        setTicketsModalVisible(true);
        setModalLoading(true);

        fetchData({
            url: '/ticket/listByOpenId',
            method: 'POST',
            data: { type: 'public', openid },
            setData: data => {
                setTicketList(data);
                setModalLoading(false);
            },
            setSpin: setModalLoading,
        });
    };

    // ---------- 打开绑定管理模态框 ----------
    const showBindingModal = () => {
        setBindingModalVisible(true);
    };

    // ---------- 打开绑定历史模态框 ----------
    const showBindingHistoryModal = () => {
        setBindingHistoryModalVisible(true);
    };

    // ---------- 打开处罚管理模态框 ----------
    const showPunishmentModal = () => {
        setPunishmentModalVisible(true);
    };

    const closeTicketsModal = () => {
        setTicketsModalVisible(false);
        setPreviewTid(null);
    };

    const closeBindingModal = () => {
        setBindingModalVisible(false);
    };

    const closeBindingHistoryModal = () => {
        setBindingHistoryModalVisible(false);
    };

    const closePunishmentModal = () => {
        setPunishmentModalVisible(false);
    };

    // ---------- 更新单个绑定状态 ----------
    const handleUpdateStatus = async (ecid: string, newStatus: string) => {
        try {
            setModalLoading(true);
            await fetchData({
                url: '/user/updateBindByOpenid',
                method: 'POST',
                data: { openid, ecid, status: newStatus },
                setData: () => {},
            });
            messageApi.success(gLang('superPanel.updateSuccess'));
            fetchUserBindings();
        } catch (error) {
            messageApi.error(gLang('superPanel.updateFailed'));
            throw error;
        } finally {
            setModalLoading(false);
        }
    };

    // ---------- 冻结/解冻所有账号 ----------
    const freezeAllAccounts = async () => {
        try {
            setModalLoading(true);
            await fetchData({
                url: '/user/updateAllBindByOpenid',
                method: 'POST',
                data: { openid, status: UserBindStatus.Frozen },
                setData: () => {},
            });
            messageApi.success(gLang('superPanel.freezeAllSuccess'));
            fetchUserBindings();
        } catch (error) {
            messageApi.error(gLang('superPanel.freezeAllFailed'));
            throw error;
        } finally {
            setModalLoading(false);
        }
    };

    const unfreezeAllAccounts = async () => {
        try {
            setModalLoading(true);
            await fetchData({
                url: '/user/updateAllBindByOpenid',
                method: 'POST',
                data: { openid, status: UserBindStatus.Open },
                setData: () => {},
            });
            messageApi.success(gLang('superPanel.unfreezeAllSuccess'));
            fetchUserBindings();
        } catch (error) {
            messageApi.error(gLang('superPanel.unfreezeAllFailed'));
            throw error;
        } finally {
            setModalLoading(false);
        }
    };

    // ---------- 拉取选中工单详情 ----------
    const fetchTicketDetail = useCallback(() => {
        if (previewTid) {
            setDetailLoading(true);
            // 清除之前的数据，避免显示错误的工单信息
            setTicketDetail(null);

            fetchData({
                url: '/ticket/detail',
                method: 'GET',
                data: { tid: previewTid },
                setData: data => {
                    setTicketDetail(data);
                    setDetailLoading(false);
                },
                setSpin: () => {},
            }).catch(() => {
                // 如果加载失败，确保清除数据并停止加载状态
                setTicketDetail(null);
                setDetailLoading(false);
            });
        } else {
            setTicketDetail(null);
        }
    }, [previewTid]);

    useEffect(() => {
        fetchTicketDetail();
    }, [fetchTicketDetail]);

    const handleTicketClick = (tid: number) => {
        setPreviewTid(prev => (prev === tid ? null : tid));
    };

    // ---------- 计算绑定状态统计 ----------
    const bindingStats = React.useMemo(() => {
        const total = bindList.length;
        const normal = bindList.filter(item => item.status === UserBindStatus.Open).length;
        const frozen = bindList.filter(item => item.status === UserBindStatus.Frozen).length;
        const unbound = bindList.filter(item => item.status === UserBindStatus.Unbound).length;
        return { total, normal, frozen, unbound };
    }, [bindList]);

    // 对绑定列表进行去重处理
    const uniqueBindList = React.useMemo(() => {
        const ecidSet = new Set();
        return bindList.filter(item => {
            if (ecidSet.has(item.ecid)) {
                return false;
            }
            ecidSet.add(item.ecid);
            return true;
        });
    }, [bindList]);

    // ---------- 根据状态返回标签颜色 ----------
    const getStatusColor = (status: string) => {
        switch (status) {
            case UserBindStatus.Open:
                return 'success';
            case UserBindStatus.Frozen:
                return 'error';
            case UserBindStatus.Unbound:
                return 'default';
            default:
                return 'processing';
        }
    };

    // ---------- 根据状态返回图标 ----------
    const getStatusIcon = (status: string) => {
        switch (status) {
            case UserBindStatus.Open:
                return <CheckCircleOutlined />;
            case UserBindStatus.Frozen:
                return <StopOutlined />;
            case UserBindStatus.Unbound:
                return <DisconnectOutlined />;
            default:
                return <QuestionCircleOutlined />;
        }
    };

    return (
        <div>
            {/* 全局加载遮罩 */}
            <Spin spinning={spinAll}>
                {/* 概览卡片 */}
                <UserBindingSummary
                    bindList={bindList}
                    notes={notes}
                    onViewDetailsClick={e => {
                        e.stopPropagation();
                        showTicketsModal();
                    }}
                    onAddNoteClick={e => {
                        e.stopPropagation();
                        setNoteModalVisible(true);
                    }}
                    onRestrictTicketsClick={
                        ticketRestrictionSourceTid && openid
                            ? e => {
                                  e.stopPropagation();
                                  openRestrictionModal();
                              }
                            : undefined
                    }
                    defaultExpanded={defaultExpanded}
                />

                <ResponsiveModal
                    size="compact"
                    title={gLang('openidPanel.addNote')}
                    open={noteModalVisible}
                    confirmLoading={noteSubmitting}
                    okText={gLang('openidPanel.addNote')}
                    cancelText={gLang('cancel')}
                    onOk={() => noteForm.submit()}
                    onCancel={() => {
                        setNoteModalVisible(false);
                        noteForm.resetFields();
                    }}
                >
                    <Form
                        preserve={false}
                        form={noteForm}
                        layout="vertical"
                        onFinish={handleAddNote}
                    >
                        <Form.Item
                            name="note"
                            label={gLang('openidPanel.note')}
                            rules={[
                                {
                                    required: true,
                                    whitespace: true,
                                    message: gLang('openidPanel.noteRequired'),
                                },
                            ]}
                        >
                            <Input.TextArea
                                autoSize={{ minRows: 3, maxRows: 8 }}
                                placeholder={gLang('openidPanel.notePlaceholder')}
                            />
                        </Form.Item>
                    </Form>
                </ResponsiveModal>

                <ResponsiveModal
                    size="compact"
                    title={gLang('openidPanel.restrictTickets')}
                    open={restrictionModalVisible}
                    confirmLoading={restrictionSubmitting}
                    okText={gLang('openidPanel.confirmRestriction')}
                    cancelText={gLang('cancel')}
                    onOk={() => restrictionForm.submit()}
                    onCancel={() => {
                        setRestrictionModalVisible(false);
                        restrictionForm.resetFields();
                    }}
                >
                    <Form
                        preserve={false}
                        form={restrictionForm}
                        layout="vertical"
                        onFinish={handleCreateRestrictions}
                    >
                        <Form.Item
                            name="ticketTypes"
                            label={gLang('openidPanel.restrictedChannels')}
                            rules={[
                                {
                                    required: true,
                                    type: 'array',
                                    min: 1,
                                    message: gLang('openidPanel.restrictedChannelsRequired'),
                                },
                            ]}
                        >
                            <Select
                                mode="multiple"
                                allowClear
                                options={ticketTypeOptions}
                                placeholder={gLang('openidPanel.restrictedChannelsPlaceholder')}
                            />
                        </Form.Item>
                        <Form.Item
                            name="days"
                            label={gLang('openidPanel.restrictionDays')}
                            rules={[{ required: true, message: gLang('required') }]}
                        >
                            <InputNumber
                                min={1}
                                max={3650}
                                precision={0}
                                style={{ width: '100%' }}
                            />
                        </Form.Item>
                        <Form.Item name="reason" label={gLang('openidPanel.restrictionReason')}>
                            <Input.TextArea
                                maxLength={500}
                                autoSize={{ minRows: 3, maxRows: 6 }}
                                placeholder={gLang('openidPanel.restrictionReasonPlaceholder')}
                            />
                        </Form.Item>
                    </Form>
                </ResponsiveModal>

                {/* 工单列表模态框 */}
                <OpenIDTicketModal
                    openid={openid}
                    visible={ticketsModalVisible}
                    onClose={closeTicketsModal}
                    onBindingManage={showBindingModal}
                    onBindingHistory={showBindingHistoryModal}
                    onPunishmentManage={showPunishmentModal}
                    onTicketClick={handleTicketClick}
                    ticketList={ticketList}
                    loading={modalLoading}
                />

                {/* 工单详情模态框 */}
                <TicketDetailModal
                    tid={previewTid}
                    visible={previewTid !== null}
                    onClose={() => setPreviewTid(null)}
                    ticket={ticketDetail}
                    loading={detailLoading}
                />

                {/* 绑定账号管理模态框 */}
                <AccountManagementModal
                    openid={openid}
                    visible={bindingModalVisible}
                    onClose={closeBindingModal}
                    bindList={bindList}
                    uniqueBindList={uniqueBindList}
                    bindingStats={bindingStats}
                    loading={modalLoading}
                    onUpdateStatus={handleUpdateStatus}
                    onFreezeAll={freezeAllAccounts}
                    onUnfreezeAll={unfreezeAllAccounts}
                    screens={screens}
                    getStatusIcon={getStatusIcon}
                    getStatusColor={getStatusColor}
                />

                {/* 绑定历史模态框 */}
                <BindingHistoryModal
                    openid={openid}
                    visible={bindingHistoryModalVisible}
                    onClose={closeBindingHistoryModal}
                    bindList={bindList}
                    loading={modalLoading}
                    screens={screens}
                    getStatusIcon={getStatusIcon}
                    getStatusColor={getStatusColor}
                />

                {/* 处罚管理模态框 */}
                <PunishmentManagementModal
                    openid={openid}
                    visible={punishmentModalVisible}
                    onClose={closePunishmentModal}
                />
            </Spin>
        </div>
    );
};

export default OpenidPanelComponent;
