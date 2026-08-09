import React, { useEffect, useState } from 'react';
import {
    Card,
    Col,
    Grid,
    Input,
    Row,
    Space,
    Statistic,
    Table,
    Tag,
    Button,
    Form,
    InputNumber,
    Descriptions,
} from 'antd';
import {
    CheckCircleOutlined,
    ExclamationCircleOutlined,
    StopOutlined,
    SearchOutlined,
    SettingOutlined,
} from '@ant-design/icons';
import { fetchData, submitData } from '@common/axiosConfig';
import { ReputationStatus, ReputationActionType } from '@ecuc/shared/types/ticket-reputation.types';
import { gLang } from '@common/language';
import ReputationBadge from '@common/components/Reputation/ReputationBadge';
import { AdminPage } from '@common/components/PageLayout';
import { ResponsiveModal } from '@common/components/Overlay';

const { useBreakpoint } = Grid;

interface ReputationStats {
    total: number;
    normal: number;
    warning: number;
    restricted: number;
}

interface PlayerReputation {
    reputation: {
        ecid: string;
        score: number;
        status: ReputationStatus;
        updated_at: string;
    };
    logs: Array<{
        id: number;
        delta: number;
        scoreBefore: number;
        scoreAfter: number;
        reason: string;
        source: string;
        externalRef: string | null;
        operator: string | null;
        createdAt: string;
    }>;
    logTotal: number;
}

const SOURCE_LABEL: Record<string, string> = {
    [ReputationActionType.ReportConfirmed]: gLang('admin.reputation.presetReportConfirmed'),
    [ReputationActionType.AddEvidence]: gLang('admin.reputation.presetAddEvidence'),
    [ReputationActionType.AutoRecover]: gLang('admin.reputation.presetAutoRecover'),
    [ReputationActionType.AdminAdd]: gLang('admin.reputation.presetAdminAdd'),
    [ReputationActionType.DuplicateSubmit]: gLang('admin.reputation.presetDuplicateSubmit'),
    [ReputationActionType.FalseReport]: gLang('admin.reputation.presetFalseReport'),
    [ReputationActionType.Spam]: gLang('admin.reputation.presetSpam'),
    [ReputationActionType.AbusiveContent]: gLang('admin.reputation.presetAbusiveContent'),
    [ReputationActionType.SevereViolation]: gLang('admin.reputation.presetSevereViolation'),
    [ReputationActionType.Amnesty]: gLang('admin.reputation.presetAmnesty'),
    [ReputationActionType.AdminDeduct]: gLang('admin.reputation.presetAdminDeduct'),
};

const ReputationManage: React.FC = () => {
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const [stats, setStats] = useState<ReputationStats | null>(null);
    const [playerData, setPlayerData] = useState<PlayerReputation | null>(null);
    const [searchEcid, setSearchEcid] = useState('');
    const [loading, setLoading] = useState(false);
    const [statsLoading, setStatsLoading] = useState(true);
    const [adjustModalOpen, setAdjustModalOpen] = useState(false);
    const [form] = Form.useForm();

    useEffect(() => {
        fetchData({
            url: '/ticket-reputation/admin/stats',
            method: 'GET',
            data: {},
            setData: setStats,
            setSpin: setStatsLoading,
        });
    }, []);

    const handleSearch = () => {
        if (!searchEcid.trim()) return;
        setLoading(true);
        fetchData({
            url: `/ticket-reputation/admin/player/${searchEcid.trim()}`,
            method: 'GET',
            data: {},
            setData: setPlayerData,
            setSpin: setLoading,
        });
    };

    const handleAdjust = async () => {
        try {
            const values = await form.validateFields();
            await submitData({
                data: {
                    ecid: searchEcid.trim(),
                    scoreChange: values.scoreChange,
                    actionType:
                        values.scoreChange > 0
                            ? ReputationActionType.AdminAdd
                            : ReputationActionType.AdminDeduct,
                    reason: values.reason,
                },
                url: '/ticket-reputation/admin/adjust',
                method: 'POST',
                successMessage: gLang('admin.reputation.adjustSuccess'),
                setIsFormDisabled: () => {},
                setIsModalOpen: setAdjustModalOpen,
            });
            form.resetFields();
            handleSearch();
        } catch {
            // 表单验证失败
        }
    };

    const logColumns: any[] = [
        {
            title: gLang('admin.reputation.logActionType'),
            dataIndex: 'source',
            key: 'source',
            render: (source: string) => SOURCE_LABEL[source] || source,
        },
        {
            title: gLang('admin.reputation.logDelta'),
            dataIndex: 'delta',
            key: 'delta',
            render: (change: number) => (
                <Tag color={change > 0 ? 'green' : 'red'}>{change > 0 ? `+${change}` : change}</Tag>
            ),
        },
        {
            title: gLang('admin.reputation.logBefore'),
            dataIndex: 'scoreBefore',
            key: 'scoreBefore',
        },
        {
            title: gLang('admin.reputation.logAfter'),
            dataIndex: 'scoreAfter',
            key: 'scoreAfter',
        },
        {
            title: gLang('admin.reputation.logReason'),
            dataIndex: 'reason',
            key: 'reason',
            ellipsis: true,
        },
        {
            title: gLang('admin.reputation.logTicket'),
            dataIndex: 'externalRef',
            key: 'externalRef',
            render: (ref: string | null) => (ref ? `#${ref}` : '-'),
        },
        {
            title: gLang('admin.reputation.logOperator'),
            dataIndex: 'operator',
            key: 'operator',
        },
        {
            title: gLang('admin.reputation.logTime'),
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (t: string) => new Date(t).toLocaleString(),
        },
    ];

    return (
        <AdminPage
            variant="wide"
            title={gLang('utilityTools.reputation.title')}
            description={gLang('utilityTools.reputation.desc')}
        >
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Card
                    title={gLang('admin.reputation.statsTitle')}
                    loading={statsLoading}
                    size={isMobile ? 'small' : 'default'}
                >
                    <Row gutter={[16, 16]}>
                        <Col xs={12} sm={12} md={6}>
                            <Statistic
                                title={gLang('admin.reputation.statsTotal')}
                                value={stats?.total ?? 0}
                                valueStyle={{ color: '#1890ff' }}
                            />
                        </Col>
                        <Col xs={12} sm={12} md={6}>
                            <Statistic
                                title={gLang('admin.reputation.statsNormal')}
                                value={stats?.normal ?? 0}
                                valueStyle={{ color: '#52c41a' }}
                                prefix={<CheckCircleOutlined />}
                            />
                        </Col>
                        <Col xs={12} sm={12} md={6}>
                            <Statistic
                                title={gLang('admin.reputation.statsWarning')}
                                value={stats?.warning ?? 0}
                                valueStyle={{ color: '#faad14' }}
                                prefix={<ExclamationCircleOutlined />}
                            />
                        </Col>
                        <Col xs={12} sm={12} md={6}>
                            <Statistic
                                title={gLang('admin.reputation.statsRestricted')}
                                value={stats?.restricted ?? 0}
                                valueStyle={{ color: '#ff4d4f' }}
                                prefix={<StopOutlined />}
                            />
                        </Col>
                    </Row>
                </Card>

                <Card
                    title={gLang('admin.reputation.searchTitle')}
                    size={isMobile ? 'small' : 'default'}
                >
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Input
                            placeholder={gLang('admin.reputation.searchPlaceholder')}
                            value={searchEcid}
                            onChange={e => setSearchEcid(e.target.value)}
                            onPressEnter={handleSearch}
                            style={{ flex: 1, minWidth: 180 }}
                        />
                        <Button
                            type="primary"
                            icon={<SearchOutlined />}
                            onClick={handleSearch}
                            loading={loading}
                        >
                            {gLang('admin.reputation.searchButton')}
                        </Button>
                        {playerData && (
                            <Button
                                icon={<SettingOutlined />}
                                onClick={() => setAdjustModalOpen(true)}
                            >
                                {gLang('admin.reputation.adjustTitle')}
                            </Button>
                        )}
                    </div>
                </Card>

                {playerData && (
                    <>
                        <Card
                            title={gLang('admin.reputation.playerInfo')}
                            size={isMobile ? 'small' : 'default'}
                        >
                            <Descriptions column={{ xs: 1, sm: 2, md: 3 }}>
                                <Descriptions.Item label="ECID">
                                    {playerData.reputation.ecid}
                                </Descriptions.Item>
                                <Descriptions.Item label={gLang('admin.reputation.score')}>
                                    <ReputationBadge
                                        score={playerData.reputation.score}
                                        status={playerData.reputation.status}
                                    />
                                </Descriptions.Item>
                                <Descriptions.Item label={gLang('admin.reputation.lastUpdate')}>
                                    {new Date(playerData.reputation.updated_at).toLocaleString()}
                                </Descriptions.Item>
                            </Descriptions>
                        </Card>

                        <Card
                            title={gLang('admin.reputation.logTitle')}
                            size={isMobile ? 'small' : 'default'}
                        >
                            <Table
                                dataSource={playerData.logs}
                                columns={logColumns}
                                rowKey="id"
                                size="small"
                                pagination={{ pageSize: 10, size: 'small' }}
                                scroll={isMobile ? { x: 400 } : undefined}
                            />
                        </Card>
                    </>
                )}

                <ResponsiveModal
                    size="standard"
                    title={gLang('admin.reputation.adjustTitle')}
                    open={adjustModalOpen}
                    onCancel={() => {
                        setAdjustModalOpen(false);
                        form.resetFields();
                    }}
                    onOk={handleAdjust}
                >
                    <Form preserve={false} form={form} layout="vertical">
                        <Form.Item label={gLang('admin.reputation.adjustTarget')}>
                            <Input value={searchEcid} disabled />
                        </Form.Item>
                        <Form.Item
                            name="scoreChange"
                            label={gLang('admin.reputation.adjustDelta')}
                            rules={[
                                {
                                    required: true,
                                    message: gLang('admin.reputation.adjustDeltaPlaceholder'),
                                },
                                {
                                    type: 'number',
                                    min: -100,
                                    max: 100,
                                    message: gLang('admin.reputation.adjustDeltaRange'),
                                },
                            ]}
                        >
                            <InputNumber
                                style={{ width: '100%' }}
                                placeholder={gLang('admin.reputation.adjustDeltaRule')}
                            />
                        </Form.Item>
                        <Form.Item
                            name="reason"
                            label={gLang('admin.reputation.adjustReason')}
                            rules={[
                                {
                                    required: true,
                                    message: gLang('admin.reputation.adjustReasonPlaceholder'),
                                },
                            ]}
                        >
                            <Input.TextArea
                                rows={3}
                                placeholder={gLang('admin.reputation.adjustReasonHint')}
                            />
                        </Form.Item>
                    </Form>
                </ResponsiveModal>
            </Space>
        </AdminPage>
    );
};

export default ReputationManage;
