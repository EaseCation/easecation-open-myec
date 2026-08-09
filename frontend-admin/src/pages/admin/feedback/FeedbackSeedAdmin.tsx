import { useMemo, useState } from 'react';
import {
    App,
    Button,
    Card,
    Descriptions,
    Form,
    Grid,
    Input,
    InputNumber,
    Space,
    Table,
    Tag,
    Typography,
} from 'antd';
import { SearchOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { AdminPage } from '@common/components/PageLayout';

const { Text } = Typography;

type SeedLogItem = {
    id: number;
    source: string;
    changeType: string;
    amount: number;
    balanceAfter: number;
    operatorOpenid: string | null;
    reason: string;
    seedAction: string;
    tid: number | null;
    detailId: number | null;
    itemTitle: string | null;
    rewardLabel: string | null;
    createdAt: string;
};

type SeedAdminDetail = {
    openid: string;
    ecids: string[];
    balance: number;
    total: number;
    page: number;
    pageSize: number;
    logs: SeedLogItem[];
};

const getActionLabel = (log: SeedLogItem) => {
    const action = log.seedAction;
    if (action === 'checkin') return gLang('feedback.seedAdmin.actionCheckin');
    if (action === 'feedback_publish') return gLang('feedback.seedAdmin.actionPublish');
    if (action === 'feedback_comment') return gLang('feedback.seedAdmin.actionComment');
    if (action === 'feedback_subscribe') return gLang('feedback.seedAdmin.actionSubscribe');
    if (action === 'feedback_subscribed_by_other')
        return gLang('feedback.seedAdmin.actionSubscribedByOther');
    if (action === 'feedback_progress') return gLang('feedback.seedAdmin.actionProgress');
    if (action === 'draw_consume') return gLang('feedback.seedAdmin.actionDraw');
    if (action === 'share_grant') return gLang('feedback.seedAdmin.actionShare');
    if (action === 'admin_adjust') return gLang('feedback.seedAdmin.actionAdminAdjust');
    return action || log.changeType;
};

const getSourceLabel = (source: string) => {
    if (source === 'system') return gLang('feedback.seedAdmin.sourceSystem');
    if (source === 'admin') return gLang('feedback.seedAdmin.sourceAdmin');
    if (source === 'player') return gLang('feedback.seedAdmin.sourcePlayer');
    return source;
};

export default function FeedbackSeedAdmin() {
    const screens = Grid.useBreakpoint();
    const { message: messageApi } = App.useApp();
    const [identifier, setIdentifier] = useState('');
    const [loading, setLoading] = useState(false);
    const [adjusting, setAdjusting] = useState(false);
    const [detail, setDetail] = useState<SeedAdminDetail | null>(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [form] = Form.useForm<{ amount: number; reason?: string }>();

    const loadDetail = async (nextPage = page, nextPageSize = pageSize) => {
        const value = identifier.trim();
        if (!value) {
            messageApi.warning(gLang('feedback.seedAdmin.identifierPlaceholder'));
            return;
        }
        setLoading(true);
        try {
            await fetchData({
                url: `/feedback/admin/seed-history?identifier=${encodeURIComponent(value)}&page=${nextPage}&pageSize=${nextPageSize}`,
                method: 'GET',
                data: {},
                setData: (data: any) => {
                    const payload = data?.data ?? data;
                    setDetail(payload);
                    setPage(Number(payload?.page ?? nextPage));
                    setPageSize(Number(payload?.pageSize ?? nextPageSize));
                },
            });
        } catch {
            messageApi.error(gLang('feedback.seedAdmin.queryFailed'));
        } finally {
            setLoading(false);
        }
    };

    const handleAdjust = async (values: { amount: number; reason?: string }) => {
        const value = identifier.trim();
        if (!value) {
            messageApi.warning(gLang('feedback.seedAdmin.identifierPlaceholder'));
            return;
        }
        setAdjusting(true);
        try {
            await fetchData({
                url: '/feedback/admin/seed-adjust',
                method: 'POST',
                data: {
                    identifier: value,
                    amount: values.amount,
                    reason: values.reason,
                },
                setData: (data: any) => {
                    setDetail(data?.data ?? data);
                    setPage(1);
                    form.resetFields();
                    messageApi.success(gLang('feedback.seedAdmin.adjustSuccess'));
                },
            });
        } catch {
            messageApi.error(gLang('feedback.seedAdmin.adjustFailed'));
        } finally {
            setAdjusting(false);
        }
    };

    const columns = useMemo(
        () => [
            {
                title: gLang('feedback.seedAdmin.columnTime'),
                dataIndex: 'createdAt',
                width: 180,
                render: (value: string) => new Date(value).toLocaleString(),
            },
            {
                title: gLang('feedback.seedAdmin.columnAction'),
                width: 150,
                render: (_: unknown, log: SeedLogItem) => (
                    <Space size={4} wrap>
                        <Tag color={log.source === 'admin' ? 'purple' : 'blue'}>
                            {getSourceLabel(log.source)}
                        </Tag>
                        <Tag>{getActionLabel(log)}</Tag>
                    </Space>
                ),
            },
            {
                title: gLang('feedback.seedAdmin.columnAmount'),
                dataIndex: 'amount',
                width: 100,
                render: (value: number) => (
                    <Text type={value >= 0 ? 'success' : 'danger'}>
                        {value > 0 ? `+${value}` : value}
                    </Text>
                ),
            },
            {
                title: gLang('feedback.seedAdmin.columnBalance'),
                dataIndex: 'balanceAfter',
                width: 100,
            },
            {
                title: gLang('feedback.seedAdmin.columnReason'),
                render: (_: unknown, log: SeedLogItem) => (
                    <Space direction="vertical" size={0}>
                        <Text>{log.reason || '-'}</Text>
                        {log.tid ? (
                            <Text type="secondary">
                                {gLang('feedback.seedAdmin.tid', { id: log.tid })}
                            </Text>
                        ) : null}
                        {log.detailId ? (
                            <Text type="secondary">
                                {gLang('feedback.seedAdmin.detailId', { id: log.detailId })}
                            </Text>
                        ) : null}
                        {log.itemTitle ? <Text type="secondary">{log.itemTitle}</Text> : null}
                        {log.rewardLabel ? <Text type="secondary">{log.rewardLabel}</Text> : null}
                    </Space>
                ),
            },
        ],
        []
    );

    return (
        <AdminPage
            variant="wide"
            title={gLang('feedback.seedAdmin.title')}
            description={gLang('feedback.seedAdmin.intro')}
        >
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Card>
                    <Space.Compact style={{ width: '100%' }}>
                        <Input
                            value={identifier}
                            onChange={event => setIdentifier(event.target.value)}
                            onPressEnter={() => loadDetail(1, pageSize)}
                            placeholder={gLang('feedback.seedAdmin.identifierPlaceholder')}
                        />
                        <Button
                            type="primary"
                            icon={<SearchOutlined />}
                            loading={loading}
                            onClick={() => loadDetail(1, pageSize)}
                        >
                            {gLang('feedback.seedAdmin.query')}
                        </Button>
                    </Space.Compact>
                </Card>

                {detail ? (
                    <>
                        <Card>
                            <Descriptions column={{ xs: 1, md: 3 }} size="small">
                                <Descriptions.Item label={gLang('feedback.seedAdmin.openid')}>
                                    <Text copyable>{detail.openid}</Text>
                                </Descriptions.Item>
                                <Descriptions.Item label={gLang('feedback.seedAdmin.boundEcids')}>
                                    {detail.ecids.length > 0 ? detail.ecids.join(', ') : '-'}
                                </Descriptions.Item>
                                <Descriptions.Item
                                    label={gLang('feedback.seedAdmin.currentBalance')}
                                >
                                    <Text strong>{detail.balance}</Text>
                                </Descriptions.Item>
                            </Descriptions>
                        </Card>

                        <Card>
                            <Form
                                form={form}
                                layout={screens.md ? 'inline' : 'vertical'}
                                onFinish={handleAdjust}
                            >
                                <Form.Item
                                    name="amount"
                                    label={gLang('feedback.seedAdmin.adjustAmount')}
                                    tooltip={gLang('feedback.seedAdmin.adjustAmountHelp')}
                                    rules={[{ required: true, type: 'number' }]}
                                >
                                    <InputNumber
                                        precision={0}
                                        style={{ width: screens.md ? 140 : '100%' }}
                                    />
                                </Form.Item>
                                <Form.Item
                                    name="reason"
                                    label={gLang('feedback.seedAdmin.adjustReason')}
                                >
                                    <Input
                                        style={{ width: screens.md ? 280 : '100%' }}
                                        placeholder={gLang(
                                            'feedback.seedAdmin.adjustReasonPlaceholder'
                                        )}
                                    />
                                </Form.Item>
                                <Form.Item>
                                    <Button
                                        type="primary"
                                        icon={<ThunderboltOutlined />}
                                        htmlType="submit"
                                        loading={adjusting}
                                    >
                                        {gLang('feedback.seedAdmin.adjust')}
                                    </Button>
                                </Form.Item>
                            </Form>
                        </Card>

                        <Card title={gLang('feedback.seedAdmin.history')}>
                            <Table
                                rowKey="id"
                                loading={loading}
                                columns={columns as any}
                                dataSource={detail.logs}
                                scroll={{ x: 820 }}
                                locale={{ emptyText: gLang('feedback.seedAdmin.emptyHistory') }}
                                pagination={{
                                    current: page,
                                    pageSize,
                                    total: detail.total,
                                    showSizeChanger: true,
                                    onChange: (nextPage, nextPageSize) => {
                                        setPage(nextPage);
                                        setPageSize(nextPageSize);
                                        loadDetail(nextPage, nextPageSize);
                                    },
                                }}
                            />
                        </Card>
                    </>
                ) : null}
            </Space>
        </AdminPage>
    );
}
