// 媒体管理中心
import {
    App,
    Button,
    Col,
    Popconfirm,
    Row,
    Select,
    Space,
    theme,
    Typography,
} from 'antd';
import { Link, useLocation } from 'react-router';
import { gLang } from '@common/language';
import {
    CarryOutOutlined,
    ContactsOutlined,
    ContainerOutlined,
    GiftOutlined,
    IssuesCloseOutlined,
    LikeOutlined,
    NotificationOutlined,
    PictureOutlined,
    RocketOutlined,
    UnorderedListOutlined,
    SearchOutlined,
    VideoCameraOutlined,
} from '@ant-design/icons';
import React, { useEffect, useState } from 'react';
import AdminStatLinkItem from '../../components/AdminStatLinkItem';

import { MediaTicketCountPublic } from '@ecuc/shared/types/ticket.types';
import { fetchData } from '@common/axiosConfig';
import useIsPC from '@common/hooks/useIsPC';
import { useTicketCountUpdate } from '@common/hooks/useTicketStatusUpdate';
import UtilityToolEntry from '../../components/UtilityToolEntry';
import MediaEventStatsModal from './components/MediaEventStatsModal';
import { managementWeeklyReportService } from '../management-weekly-report/management-weekly-report-service';
import { AdminPage } from '@common/components/PageLayout';
import { ResponsiveModal } from '@common/components/Overlay';
import styles from './MediaAdminPanel.module.css';

type UserInfoLite = { permission?: string[] };

const MediaAdminPanel = () => {
    const { pathname } = useLocation();
    const { Title } = Typography;

    const isPC = useIsPC();
    const { useToken } = theme;
    const { token } = useToken();

    const [ticketCount, setTicketCount] = useState<MediaTicketCountPublic>();
    const [userInfo, setUserInfo] = useState<UserInfoLite | null>(null);
    const [showMediaEventStatsModal, setShowMediaEventStatsModal] = useState(false);
    const [openReportWeek, setOpenReportWeek] = useState<number | null>(null);
    const [selectedReportWeek, setSelectedReportWeek] = useState(5);
    const [showWeeklyReportModal, setShowWeeklyReportModal] = useState(false);
    const [savingReportWeek, setSavingReportWeek] = useState(false);
    const { message: messageApi } = App.useApp();

    // 使用实时更新hook
    const countUpdateTrigger = useTicketCountUpdate();
    const hasMediaAdminPermission = userInfo?.permission?.includes('ticket.media') ?? false;

    useEffect(() => {
        fetchData({
            url: '/ticket/media/count',
            method: 'GET',
            data: { type: 'admin' },
            setData: value => {
                setTicketCount(value);
            },
        }).then();
        // 获取用户信息
        fetchData({
            url: '/user/info',
            method: 'GET',
            data: {},
            setData: value => {
                setUserInfo(value);
            },
        });
    }, [pathname, countUpdateTrigger]);

    useEffect(() => {
        if (!hasMediaAdminPermission) return;
        managementWeeklyReportService
            .getUserWeeklyReportConfig()
            .then(config => {
                setOpenReportWeek(config.maxReportWeek);
                setSelectedReportWeek(config.maxReportWeek);
            })
            .catch(() => setOpenReportWeek(null));
    }, [hasMediaAdminPermission]);

    const currentReportWeek = openReportWeek ?? 5;
    const nextReportWeek = currentReportWeek + 1;
    const reportWeekOptions = [
        {
            label: gLang('mediaAdmin.weeklyReport.keepCurrentWeek', { week: currentReportWeek }),
            value: currentReportWeek,
        },
        {
            label: gLang('mediaAdmin.weeklyReport.weekOption', { week: nextReportWeek }),
            value: nextReportWeek,
        },
    ];

    const openWeeklyReportModal = () => {
        setSelectedReportWeek(nextReportWeek);
        setShowWeeklyReportModal(true);
    };

    const openMediaEventStats = () => {
        setShowMediaEventStatsModal(true);
    };

    const saveUserWeeklyReportWeek = async () => {
        setSavingReportWeek(true);
        try {
            const config =
                await managementWeeklyReportService.setUserWeeklyReportWeek(selectedReportWeek);
            setOpenReportWeek(config.maxReportWeek);
            setSelectedReportWeek(config.maxReportWeek);
            setShowWeeklyReportModal(false);
            messageApi.success(
                gLang('mediaAdmin.weeklyReport.openNextSuccess', {
                    week: config.maxReportWeek,
                })
            );
        } catch {
            messageApi.error(gLang('mediaAdmin.weeklyReport.openNextFailed'));
        } finally {
            setSavingReportWeek(false);
        }
    };

    const rollbackUserWeeklyReportWeek = async () => {
        setSavingReportWeek(true);
        try {
            const config = await managementWeeklyReportService.rollbackUserWeeklyReportWeek();
            setOpenReportWeek(config.maxReportWeek);
            setSelectedReportWeek(config.maxReportWeek);
            messageApi.success(
                gLang('mediaAdmin.weeklyReport.rollbackSuccess', {
                    week: config.maxReportWeek,
                })
            );
        } catch {
            messageApi.error(gLang('mediaAdmin.weeklyReport.rollbackFailed'));
        } finally {
            setSavingReportWeek(false);
        }
    };

    const containerStyle = {
        width: '100%',
        ['--admin-primary-color']: token.colorPrimary,
    } as React.CSSProperties;

    return (
        <AdminPage
            variant="wide"
            title={gLang('mediaAdmin.welcomeTitle')}
            description={gLang('mediaAdmin.tagline')}
        >
            <Space direction="vertical" size="large" style={containerStyle}>
                <Space direction="vertical" style={{ width: '100%' }}>
                    <Title level={4} style={{ marginBottom: 4 }}>
                        {gLang('mediaAdmin.ticketQueue.pendingChannel')}
                    </Title>

                    {isPC && (
                        <Space
                            direction="horizontal"
                            size="large"
                            style={{ width: '100%', display: 'flex' }}
                            styles={{ item: { display: 'flex', flex: 1 } }}
                        >
                            <AdminStatLinkItem
                                to="/media/ticket/assign/auditMedia"
                                count={ticketCount?.count_waiting_audit}
                                isPC={isPC}
                                icon={<CarryOutOutlined />}
                                title={gLang('mediaAdmin.ticket.mediaAudit')}
                                loading={!ticketCount}
                            />
                            <AdminStatLinkItem
                                to="/media/ticket/assign/monthlyMedia"
                                count={ticketCount?.count_waiting_monthly}
                                isPC={isPC}
                                icon={<IssuesCloseOutlined />}
                                title={gLang('mediaAdmin.ticket.monthlyMediaReview')}
                                loading={!ticketCount}
                            />
                            <AdminStatLinkItem
                                to="/media/ticket/assign/updateMedia"
                                count={ticketCount?.count_waiting_update}
                                isPC={isPC}
                                icon={<ContactsOutlined />}
                                title={gLang('mediaAdmin.ticket.changePermissionNumber')}
                                loading={!ticketCount}
                            />
                            <AdminStatLinkItem
                                to="/media/ticket/assign/mediaEvent"
                                count={ticketCount?.count_waiting_event}
                                isPC={isPC}
                                icon={<LikeOutlined />}
                                title={gLang('mediaAdmin.ticket.mediaEvent')}
                                loading={!ticketCount}
                            />
                        </Space>
                    )}

                    {!isPC && (
                        <Row gutter={[12, 12]}>
                            <Col span={12}>
                                <AdminStatLinkItem
                                    to="/media/ticket/assign/auditMedia"
                                    count={ticketCount?.count_waiting_audit}
                                    isPC={false}
                                    icon={<CarryOutOutlined />}
                                    title={gLang('mediaAdmin.ticket.mediaAudit')}
                                />
                            </Col>
                            <Col span={12}>
                                <AdminStatLinkItem
                                    to="/media/ticket/assign/monthlyMedia"
                                    count={ticketCount?.count_waiting_monthly}
                                    isPC={false}
                                    icon={<IssuesCloseOutlined />}
                                    title={gLang('mediaAdmin.ticket.monthlyMediaReview')}
                                />
                            </Col>
                            <Col span={12}>
                                <AdminStatLinkItem
                                    to="/media/ticket/assign/updateMedia"
                                    count={ticketCount?.count_waiting_update}
                                    isPC={false}
                                    icon={<ContactsOutlined />}
                                    title={gLang('mediaAdmin.ticket.changePermissionNumber')}
                                />
                            </Col>
                            <Col span={12}>
                                <AdminStatLinkItem
                                    to="/media/ticket/assign/mediaEvent"
                                    count={ticketCount?.count_waiting_event}
                                    isPC={false}
                                    icon={<LikeOutlined />}
                                    title={gLang('mediaAdmin.ticket.mediaEvent')}
                                />
                            </Col>
                        </Row>
                    )}
                </Space>

                <UtilityToolEntry
                    onClick={openMediaEventStats}
                    Icon={LikeOutlined}
                    title={gLang('admin.mediaEventStatsModal.viewButton')}
                    description={gLang('mediaAdmin.toolDescriptions.mediaEventStats')}
                />

                <Space direction="vertical" style={{ width: '100%' }}>
                    <Title level={4} style={{ marginBottom: 4 }}>
                        {gLang('mediaAdmin.ticketQueue.ticketQueue')}
                    </Title>

                    {isPC && (
                        <Space
                            direction="horizontal"
                            size="large"
                            style={{ width: '100%', display: 'flex' }}
                            styles={{ item: { display: 'flex', flex: 1 } }}
                        >
                            <AdminStatLinkItem
                                to="/media/ticket/assign/upgradeMedia"
                                count={ticketCount?.count_waiting_my?.upgrade}
                                isPC={isPC}
                                icon={<IssuesCloseOutlined />}
                                title={gLang('mediaAdmin.ticket.upgradeQueue')}
                                loading={!ticketCount}
                            />
                            <AdminStatLinkItem
                                to="/media/ticket/assign/myMedia"
                                count={ticketCount?.count_waiting_my?.my}
                                isPC={isPC}
                                icon={<ContainerOutlined />}
                                title={gLang('mediaAdmin.ticket.myProcessingQueue')}
                                loading={!ticketCount}
                            />
                        </Space>
                    )}

                    {!isPC && (
                        <Row gutter={[12, 12]}>
                            <Col span={12}>
                                <AdminStatLinkItem
                                    to="/media/ticket/assign/upgradeMedia"
                                    count={ticketCount?.count_waiting_my?.upgrade}
                                    isPC={false}
                                    icon={<IssuesCloseOutlined />}
                                    title={gLang('mediaAdmin.ticket.upgradeQueue')}
                                />
                            </Col>
                            <Col span={12}>
                                <AdminStatLinkItem
                                    to="/media/ticket/assign/myMedia"
                                    count={ticketCount?.count_waiting_my?.my}
                                    isPC={false}
                                    icon={<ContainerOutlined />}
                                    title={gLang('mediaAdmin.ticket.myProcessingQueue')}
                                />
                            </Col>
                            <Col span={24}>
                                <Link to={'/media/ticket/my'}>
                                    <Button size="large" block icon={<VideoCameraOutlined />}>
                                        {gLang('mediaAdmin.ticket.my')}
                                    </Button>
                                </Link>
                            </Col>
                            <Col span={24}>
                                <Link to={'/media/ticket/query'}>
                                    <Button size="large" block icon={<SearchOutlined />}>
                                        {gLang('mediaAdmin.ticket.query')}
                                    </Button>
                                </Link>
                            </Col>
                        </Row>
                    )}
                </Space>

                <Space direction="vertical" style={{ width: '100%' }}>
                    <Title level={4} style={{ marginBottom: 4 }}>
                        {gLang('mediaAdmin.labs')}
                    </Title>
                    <div className={styles['tool-grid']}>
                        {userInfo?.permission?.includes('shop') && (
                            <UtilityToolEntry
                                to="/media/shop"
                                Icon={GiftOutlined}
                                title={gLang('mediaAdmin.ecExchangeManage')}
                                description={gLang('mediaAdmin.toolDescriptions.shop')}
                            />
                        )}
                        <UtilityToolEntry
                            to="/media/list"
                            Icon={UnorderedListOutlined}
                            title={gLang('mediaAdmin.mediaList')}
                            description={gLang('mediaAdmin.toolDescriptions.mediaList')}
                        />
                        <UtilityToolEntry
                            to="/media/announcements"
                            Icon={NotificationOutlined}
                            title={gLang('mediaAdmin.announcements')}
                            description={gLang('mediaAdmin.toolDescriptions.announcements')}
                        />
                        <UtilityToolEntry
                            to="/media/tools/management-weekly-report"
                            Icon={PictureOutlined}
                            title={gLang('managementWeeklyReport.pageTitle')}
                            description={gLang('managementWeeklyReport.description')}
                        />
                        {hasMediaAdminPermission && (
                            <UtilityToolEntry
                                onClick={openWeeklyReportModal}
                                Icon={RocketOutlined}
                                title={gLang('mediaAdmin.weeklyReport.cardTitle')}
                                description={gLang('mediaAdmin.toolDescriptions.weeklyReport')}
                            />
                        )}
                    </div>
                </Space>
                <MediaEventStatsModal
                    open={showMediaEventStatsModal}
                    onCancel={() => setShowMediaEventStatsModal(false)}
                />
                <ResponsiveModal
                    size="compact"
                    title={gLang('mediaAdmin.weeklyReport.modalTitle')}
                    open={showWeeklyReportModal}
                    onCancel={() => setShowWeeklyReportModal(false)}
                    onOk={saveUserWeeklyReportWeek}
                    okText={gLang('mediaAdmin.weeklyReport.save')}
                    cancelText={gLang('cancel')}
                    confirmLoading={savingReportWeek}
                >
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                        <Typography.Text type="secondary">
                            {gLang('mediaAdmin.weeklyReport.currentWeek', {
                                week: openReportWeek ?? '-',
                            })}
                        </Typography.Text>
                        <Select
                            size="large"
                            style={{ width: '100%' }}
                            value={selectedReportWeek}
                            options={reportWeekOptions}
                            onChange={setSelectedReportWeek}
                        />
                        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
                            {gLang('mediaAdmin.weeklyReport.tip')}
                        </Typography.Paragraph>
                        <Popconfirm
                            title={gLang('mediaAdmin.weeklyReport.rollbackConfirmTitle')}
                            description={gLang(
                                'mediaAdmin.weeklyReport.rollbackConfirmDescription',
                                {
                                    week: currentReportWeek - 1,
                                }
                            )}
                            okText={gLang('mediaAdmin.weeklyReport.rollbackConfirm')}
                            cancelText={gLang('cancel')}
                            okButtonProps={{ danger: true }}
                            onConfirm={rollbackUserWeeklyReportWeek}
                            disabled={currentReportWeek <= 1 || savingReportWeek}
                        >
                            <Button danger disabled={currentReportWeek <= 1 || savingReportWeek}>
                                {gLang('mediaAdmin.weeklyReport.rollbackButton', {
                                    week: currentReportWeek - 1,
                                })}
                            </Button>
                        </Popconfirm>
                    </Space>
                </ResponsiveModal>
            </Space>
        </AdminPage>
    );
};

export default MediaAdminPanel;
