import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    App,
    Button,
    Card,
    Checkbox,
    Col,
    DatePicker,
    Empty,
    Form,
    Input,
    Row,
    Select,
    Space,
    Statistic,
    Table,
    Tabs,
    Tag,
    Typography,
} from 'antd';
import {
    CheckCircleOutlined,
    CloseCircleOutlined,
    ReloadOutlined,
    SwapOutlined,
} from '@ant-design/icons';
import { Link, useLocation, useNavigate } from 'react-router';
import TicketDetailComponent from '../../../components/TicketDetailComponent';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    TicketQualityDrawResponse,
    TicketQualityExceptionAction,
    TicketQualityExceptionDto,
    TicketQualityMyReviewsResponse,
    TicketQualityRecordDto,
    TicketQualityReviewRequest,
    TicketQualitySeverity,
    TicketQualityStatsResponse,
    TicketTemplateLibraryDto,
    TicketTemplateLibraryListResponse,
} from '@ecuc/shared/types/ticket-quality.types';
import type { Ticket } from '@ecuc/shared/types/ticket.types';
import { AdminPage } from '@common/components/PageLayout';
import './TicketQuality.css';
import { ResponsiveModal } from '@common/components/Overlay';

const tq = (key: string, params?: { [key: string]: string | number }) =>
    gLang(`ticketQuality.${key}`, params);

const FAILURE_REASON_OPTIONS = [
    { label: tq('failureReason.wrongConclusion'), value: 'WRONG_CONCLUSION' },
    { label: tq('failureReason.insufficientEvidence'), value: 'INSUFFICIENT_EVIDENCE' },
    { label: tq('failureReason.badTemplate'), value: 'BAD_TEMPLATE' },
    { label: tq('failureReason.toneProblem'), value: 'TONE_PROBLEM' },
    { label: tq('failureReason.missingAction'), value: 'MISSING_ACTION' },
    { label: tq('failureReason.insufficientNote'), value: 'INSUFFICIENT_NOTE' },
];

const severityColor: Record<TicketQualitySeverity, string> = {
    P1: 'red',
    P2: 'orange',
    P3: 'blue',
};

const issueStatus = (status: string) =>
    status === 'REJECTED' ? tq('status.noIssue') : tq('status.hasIssue');

const reviewResult = (decision: TicketQualityRecordDto['decision']) =>
    decision === 'PASS' ? tq('status.noIssue') : tq('status.hasIssue');

const failureReasonLabel = (reason: string) =>
    FAILURE_REASON_OPTIONS.find(option => option.value === reason)?.label ?? reason;

const DrawQualityTab: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [drawResult, setDrawResult] = useState<TicketQualityDrawResponse | null>(null);
    const [ticketDetail, setTicketDetail] = useState<Ticket>();
    const [ticketDetailLoading, setTicketDetailLoading] = useState(false);
    const [reviewingFailure, setReviewingFailure] = useState(false);
    const [days, setDays] = useState(30);
    const [form] = Form.useForm();
    const { message: messageApi } = App.useApp();

    const draw = useCallback(async () => {
        setLoading(true);
        setReviewingFailure(false);
        form.resetFields();
        await fetchData<TicketQualityDrawResponse>({
            url: '/ticket-quality/draw',
            method: 'GET',
            data: { days },
            setData: setDrawResult,
            setSpin: setLoading,
        });
    }, [days, form]);

    useEffect(() => {
        void draw();
    }, [draw]);

    const currentTicketId = drawResult?.ticket?.ticket.tid;

    const loadTicketDetail = useCallback(async () => {
        if (!currentTicketId) {
            setTicketDetail(undefined);
            return;
        }

        setTicketDetailLoading(true);
        try {
            await fetchData<Ticket>({
                url: '/ticket/detail',
                method: 'GET',
                data: { tid: currentTicketId },
                setData: setTicketDetail,
            });
        } finally {
            setTicketDetailLoading(false);
        }
    }, [currentTicketId]);

    useEffect(() => {
        void loadTicketDetail();
    }, [loadTicketDetail]);

    const submitReview = async (payload: TicketQualityReviewRequest) => {
        await fetchData({
            url: '/ticket-quality/reviews',
            method: 'POST',
            data: payload,
        });
        messageApi.success(tq('messages.reviewSaved'));
        setReviewingFailure(false);
        form.resetFields();
        await draw();
    };

    const submitFailure = async (values: {
        failureReasons: string[];
        severity: TicketQualitySeverity;
        description: string;
        addToExceptionPool?: boolean;
    }) => {
        if (!currentTicketId) return;
        await submitReview({
            ticketId: currentTicketId,
            decision: 'FAIL',
            failureReasons: values.failureReasons,
            severity: values.severity,
            description: values.description,
            followUpAction: values.addToExceptionPool ? 'ADD_TO_EXCEPTION_POOL' : 'RECORD_ONLY',
        });
    };

    return (
        <div className="ticket-quality-draw">
            <aside className="ticket-quality-draw__controls">
                <div>
                    <Typography.Text strong>{tq('draw.rangeLabel')}</Typography.Text>
                    <Typography.Paragraph type="secondary">
                        {tq('draw.rangeHint')}
                    </Typography.Paragraph>
                </div>
                <Select
                    value={days}
                    onChange={setDays}
                    options={[
                        { label: tq('ranges.days7'), value: 7 },
                        { label: tq('ranges.days30'), value: 30 },
                        { label: tq('ranges.days90'), value: 90 },
                        { label: tq('ranges.days180'), value: 180 },
                    ]}
                />
                <Button type="primary" icon={<ReloadOutlined />} onClick={draw} loading={loading}>
                    {tq('actions.drawRandom')}
                </Button>
                <Button
                    icon={<SwapOutlined />}
                    disabled={!currentTicketId}
                    onClick={() =>
                        currentTicketId &&
                        submitReview({ ticketId: currentTicketId, decision: 'SKIP' })
                    }
                >
                    {tq('actions.skip')}
                </Button>
                {drawResult?.ticket && (
                    <div className="ticket-quality-draw__sample">
                        <Typography.Text type="secondary">
                            {tq('draw.currentSample')}
                        </Typography.Text>
                        <Link to={`/ticket/operate/backToMy/${drawResult.ticket.ticket.tid}`}>
                            #{drawResult.ticket.ticket.tid}
                        </Link>
                        <Typography.Text ellipsis={{ tooltip: drawResult.ticket.ticket.title }}>
                            {drawResult.ticket.ticket.title}
                        </Typography.Text>
                        {/*
                            {tq('fields.lastHandler')}：{drawResult.ticket.lastHandlerUid}
                        */}
                        <Typography.Text type="secondary">
                            {tq('fields.lastHandler')}
                            {' · '}
                            {drawResult.ticket.lastHandlerUid}
                        </Typography.Text>
                    </div>
                )}
            </aside>

            <main className="ticket-quality-draw__ticket">
                {drawResult?.ticket ? (
                    <Card
                        loading={ticketDetailLoading}
                        className="ticket-quality-draw__ticket-card"
                    >
                        <TicketDetailComponent
                            ticket={ticketDetail}
                            isAdmin={true}
                            onRefresh={loadTicketDetail}
                        />
                    </Card>
                ) : (
                    <Empty
                        description={
                            drawResult?.reason || tq('messages.noDrawableTicket', { days })
                        }
                    />
                )}
            </main>

            <aside className="ticket-quality-draw__decision">
                <Typography.Title level={4}>{tq('draw.decisionTitle')}</Typography.Title>
                <Typography.Paragraph type="secondary">
                    {tq('draw.decisionHint')}
                </Typography.Paragraph>
                <div className="ticket-quality-draw__decision-actions">
                    <Button
                        type="primary"
                        icon={<CheckCircleOutlined />}
                        disabled={!currentTicketId}
                        onClick={() =>
                            currentTicketId &&
                            submitReview({ ticketId: currentTicketId, decision: 'PASS' })
                        }
                    >
                        {tq('actions.pass')}
                    </Button>
                    <Button
                        danger
                        icon={<CloseCircleOutlined />}
                        disabled={!currentTicketId}
                        onClick={() => setReviewingFailure(true)}
                    >
                        {tq('actions.reject')}
                    </Button>
                </div>
                {reviewingFailure && (
                    <Form form={form} layout="vertical" onFinish={submitFailure}>
                        <Form.Item
                            name="failureReasons"
                            label={tq('fields.failureReasons')}
                            rules={[{ required: true }]}
                        >
                            <Select mode="multiple" options={FAILURE_REASON_OPTIONS} />
                        </Form.Item>
                        <Form.Item
                            name="severity"
                            label={tq('fields.severity')}
                            rules={[{ required: true }]}
                        >
                            <Select
                                options={[
                                    { label: 'P1', value: 'P1' },
                                    { label: 'P2', value: 'P2' },
                                    { label: 'P3', value: 'P3' },
                                ]}
                            />
                        </Form.Item>
                        <Form.Item
                            name="description"
                            label={tq('fields.description')}
                            rules={[{ required: true }]}
                        >
                            <Input.TextArea rows={5} />
                        </Form.Item>
                        <Form.Item name="addToExceptionPool" valuePropName="checked">
                            <Checkbox>{tq('followUp.addToExceptionPool')}</Checkbox>
                        </Form.Item>
                        <Button type="primary" danger block htmlType="submit">
                            {tq('actions.submitReject')}
                        </Button>
                    </Form>
                )}
            </aside>
        </div>
    );
};

const ExceptionPoolTab: React.FC = () => {
    const [exceptions, setExceptions] = useState<TicketQualityExceptionDto[]>([]);
    const [loading, setLoading] = useState(false);
    const { modal } = App.useApp();

    const load = () => {
        setLoading(true);
        fetchData<{ exceptions: TicketQualityExceptionDto[] }>({
            url: '/ticket-quality/exceptions',
            method: 'GET',
            data: {},
            setData: data => setExceptions(data.exceptions),
            setSpin: setLoading,
        });
    };

    useEffect(() => {
        load();
    }, []);

    const updateException = async (id: number, action: TicketQualityExceptionAction) => {
        await fetchData({
            url: `/ticket-quality/exceptions/${id}/actions`,
            method: 'POST',
            data: { action },
        });
        load();
    };

    return (
        <Table
            rowKey="id"
            loading={loading}
            dataSource={exceptions}
            scroll={{ x: 1100 }}
            columns={[
                {
                    title: tq('fields.ticket'),
                    dataIndex: 'ticketId',
                    render: (tid: number) => (
                        <Link to={`/ticket/operate/backToMy/${tid}`}>#{tid}</Link>
                    ),
                },
                {
                    title: tq('fields.status'),
                    dataIndex: 'status',
                    render: (status: string) => (
                        <Tag color={status === 'REJECTED' ? 'default' : 'volcano'}>
                            {issueStatus(status)}
                        </Tag>
                    ),
                },
                {
                    title: tq('fields.severity'),
                    dataIndex: 'severity',
                    render: (v: TicketQualitySeverity | null) =>
                        v ? <Tag color={severityColor[v]}>{v}</Tag> : '-',
                },
                { title: tq('fields.reviewer'), dataIndex: 'reviewerUid' },
                { title: tq('fields.lastHandler'), dataIndex: 'lastHandlerUid' },
                {
                    title: tq('fields.reason'),
                    dataIndex: 'failureReasons',
                    render: (items: string[]) => (
                        <Space wrap>
                            {items.map(item => (
                                <Tag key={item}>{failureReasonLabel(item)}</Tag>
                            ))}
                        </Space>
                    ),
                },
                { title: tq('fields.note'), dataIndex: 'description', ellipsis: true },
                { title: tq('fields.updatedAt'), dataIndex: 'updatedAt' },
                {
                    title: tq('fields.action'),
                    fixed: 'right',
                    width: 160,
                    render: (_: unknown, row: TicketQualityExceptionDto) => (
                        <Space wrap>
                            <Button
                                size="small"
                                type="primary"
                                onClick={() =>
                                    modal.confirm({
                                        title: tq('actions.confirmIssue'),
                                        content: tq('messages.confirmIssueHint'),
                                        onOk: () => updateException(row.id, 'CONFIRM'),
                                    })
                                }
                            >
                                {tq('actions.confirmIssue')}
                            </Button>
                            <Button
                                size="small"
                                onClick={() =>
                                    modal.confirm({
                                        title: tq('actions.dismissIssue'),
                                        content: tq('messages.dismissIssueHint'),
                                        onOk: () => updateException(row.id, 'REJECT'),
                                    })
                                }
                            >
                                {tq('actions.dismissIssue')}
                            </Button>
                        </Space>
                    ),
                },
            ]}
        />
    );
};

const MyReviewsTab: React.FC = () => {
    const [records, setRecords] = useState<TicketQualityRecordDto[]>([]);
    const [loading, setLoading] = useState(false);
    const [range, setRange] = useState<[string, string] | null>(null);

    const load = () => {
        setLoading(true);
        fetchData<TicketQualityMyReviewsResponse>({
            url: '/ticket-quality/my-reviews',
            method: 'GET',
            data: range ? { startTime: range[0], endTime: range[1] } : {},
            setData: data => setRecords(data.records),
            setSpin: setLoading,
        });
    };

    useEffect(() => {
        load();
    }, [range]);

    return (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Space wrap>
                <DatePicker.RangePicker
                    showTime
                    onChange={values =>
                        setRange(
                            values ? [values[0]!.toISOString(), values[1]!.toISOString()] : null
                        )
                    }
                />
                <Button onClick={load} loading={loading}>
                    {tq('actions.refresh')}
                </Button>
            </Space>
            <Table
                rowKey="id"
                loading={loading}
                dataSource={records}
                scroll={{ x: 1000 }}
                columns={[
                    {
                        title: tq('fields.ticket'),
                        dataIndex: 'ticketId',
                        render: (tid: number) => (
                            <Link to={`/ticket/operate/backToMy/${tid}`}>#{tid}</Link>
                        ),
                    },
                    { title: tq('fields.lastHandler'), dataIndex: 'lastHandlerUid' },
                    {
                        title: tq('fields.qualityResult'),
                        dataIndex: 'decision',
                        render: (decision: TicketQualityRecordDto['decision']) => (
                            <Tag color={decision === 'PASS' ? 'green' : 'volcano'}>
                                {reviewResult(decision)}
                            </Tag>
                        ),
                    },
                    {
                        title: tq('fields.failureReasons'),
                        dataIndex: 'failureReasons',
                        render: (items: string[]) =>
                            items.length ? (
                                <Space wrap>
                                    {items.map(item => (
                                        <Tag key={item}>{failureReasonLabel(item)}</Tag>
                                    ))}
                                </Space>
                            ) : (
                                '-'
                            ),
                    },
                    { title: tq('fields.description'), dataIndex: 'description', ellipsis: true },
                    { title: tq('fields.updatedAt'), dataIndex: 'createdAt' },
                ]}
            />
        </Space>
    );
};

const StatsTab: React.FC = () => {
    const [stats, setStats] = useState<TicketQualityStatsResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [range, setRange] = useState<[string, string] | null>(null);

    const load = () => {
        setLoading(true);
        fetchData<TicketQualityStatsResponse>({
            url: '/ticket-quality/stats',
            method: 'GET',
            data: range ? { startTime: range[0], endTime: range[1] } : {},
            setData: setStats,
            setSpin: setLoading,
        });
    };

    useEffect(() => {
        load();
    }, [range]);

    const simpleColumns = useMemo(
        () => [
            { title: tq('fields.dimension'), dataIndex: 'key' },
            { title: tq('fields.total'), dataIndex: 'total' },
            { title: tq('fields.fail'), dataIndex: 'fail' },
        ],
        []
    );

    return (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Space wrap>
                <DatePicker.RangePicker
                    showTime
                    onChange={values =>
                        setRange(
                            values ? [values[0]!.toISOString(), values[1]!.toISOString()] : null
                        )
                    }
                />
                <Button onClick={load} loading={loading}>
                    {tq('actions.refresh')}
                </Button>
            </Space>
            <Row gutter={[16, 16]}>
                <Col xs={24} md={6}>
                    <Card>
                        <Statistic title={tq('fields.total')} value={stats?.total ?? 0} />
                    </Card>
                </Col>
            </Row>
            <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                    <Card title={tq('panels.byLastHandler')}>
                        <Table
                            rowKey="key"
                            size="small"
                            pagination={false}
                            dataSource={stats?.byLastHandler ?? []}
                            columns={[
                                { title: tq('fields.lastHandler'), dataIndex: 'key' },
                                { title: tq('fields.total'), dataIndex: 'total' },
                                { title: tq('fields.pass'), dataIndex: 'pass' },
                                { title: tq('fields.fail'), dataIndex: 'fail' },
                                { title: tq('fields.needsReview'), dataIndex: 'needsReview' },
                            ]}
                        />
                    </Card>
                </Col>
                <Col xs={24} lg={12}>
                    <Card title={tq('panels.byChannel')}>
                        <Table
                            rowKey="key"
                            size="small"
                            pagination={false}
                            dataSource={stats?.byChannel ?? []}
                            columns={simpleColumns}
                        />
                    </Card>
                </Col>
                <Col xs={24} lg={12}>
                    <Card title={tq('panels.byFailureReason')}>
                        <Table
                            rowKey="key"
                            size="small"
                            pagination={false}
                            dataSource={stats?.byFailureReason ?? []}
                            columns={[
                                { title: tq('fields.reason'), dataIndex: 'key' },
                                { title: tq('fields.count'), dataIndex: 'total' },
                            ]}
                        />
                    </Card>
                </Col>
                <Col xs={24} lg={12}>
                    <Card title={tq('panels.byTemplate')}>
                        <Table
                            rowKey="key"
                            size="small"
                            pagination={false}
                            dataSource={stats?.byTemplate ?? []}
                            columns={simpleColumns}
                        />
                    </Card>
                </Col>
            </Row>
        </Space>
    );
};

const TemplateLibraryTab: React.FC = () => {
    const [templates, setTemplates] = useState<TicketTemplateLibraryDto[]>([]);
    const [channels, setChannels] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<TicketTemplateLibraryDto | null>(null);
    const [keyword, setKeyword] = useState('');
    const [channel, setChannel] = useState<string | undefined>();
    const [pagination, setPagination] = useState({ current: 1, pageSize: 50, total: 0 });
    const [form] = Form.useForm();
    const { message: messageApi } = App.useApp();

    const loadChannels = () => {
        fetchData<{ channels: string[] }>({
            url: '/ticket-quality/templates/channels',
            method: 'GET',
            data: {},
            setData: data => setChannels(data.channels),
        });
    };

    const loadTemplates = (page = pagination.current, pageSize = pagination.pageSize) => {
        setLoading(true);
        fetchData<TicketTemplateLibraryListResponse>({
            url: '/ticket-quality/templates',
            method: 'GET',
            data: { keyword, channel, page, pageSize },
            setData: data => {
                setTemplates(data.templates);
                setPagination({ current: data.page, pageSize: data.pageSize, total: data.total });
            },
            setSpin: setLoading,
        });
    };

    useEffect(() => {
        loadChannels();
        loadTemplates(1, pagination.pageSize);
    }, []);

    const openCreate = () => {
        setEditing(null);
        form.resetFields();
        form.setFieldsValue({ publicReply: true });
        setModalOpen(true);
    };

    const openEdit = (template: TicketTemplateLibraryDto) => {
        setEditing(template);
        form.setFieldsValue({
            ...template,
            variablesText: template.variables.join('\n'),
            rawText: JSON.stringify(template.raw || {}, null, 2),
        });
        setModalOpen(true);
    };

    const submitTemplate = async () => {
        const values = await form.validateFields();
        let raw: Record<string, unknown> | undefined;
        if (values.rawText?.trim()) {
            try {
                raw = JSON.parse(values.rawText);
            } catch {
                messageApi.error(tq('messages.rawJsonInvalid'));
                return;
            }
        }

        const variables = String(values.variablesText || '')
            .split(/[\n,，]+/)
            .map(item =>
                item
                    .trim()
                    .replace(/^\{\{\s*/, '')
                    .replace(/\s*\}\}$/, '')
            )
            .filter(Boolean);

        await fetchData({
            url: '/ticket-quality/templates',
            method: 'POST',
            data: {
                id: values.id,
                channel: values.channel,
                groupName: values.groupName || values.channel,
                scenario: values.scenario || null,
                name: values.name,
                difficulty: values.difficulty || null,
                outcome: values.outcome || null,
                publicReply: values.publicReply !== false,
                variables,
                body: values.body,
                internalAction: values.internalAction || null,
                recommendedNextAction: values.recommendedNextAction || null,
                whenToUse: values.whenToUse || null,
                raw,
            },
        });
        messageApi.success(tq('messages.templateSaved'));
        setModalOpen(false);
        loadChannels();
        loadTemplates();
    };

    return (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Space wrap>
                <Input.Search
                    allowClear
                    placeholder={tq('templates.searchPlaceholder')}
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                    onSearch={() => loadTemplates(1, pagination.pageSize)}
                    style={{ width: 320 }}
                />
                <Select
                    allowClear
                    placeholder={tq('fields.channel')}
                    value={channel}
                    onChange={value => setChannel(value)}
                    onClear={() => setChannel(undefined)}
                    options={channels.map(item => ({ label: item, value: item }))}
                    style={{ width: 220 }}
                />
                <Button onClick={() => loadTemplates(1, pagination.pageSize)}>
                    {tq('actions.filter')}
                </Button>
                <Button type="primary" onClick={openCreate}>
                    {tq('actions.createTemplate')}
                </Button>
            </Space>

            <Table
                rowKey="id"
                loading={loading}
                dataSource={templates}
                scroll={{ x: 1300 }}
                pagination={{
                    current: pagination.current,
                    pageSize: pagination.pageSize,
                    total: pagination.total,
                    showSizeChanger: true,
                    pageSizeOptions: [20, 50, 100, 200],
                    onChange: (page, pageSize) => loadTemplates(page, pageSize),
                }}
                columns={[
                    { title: tq('fields.templateId'), dataIndex: 'id', width: 120, fixed: 'left' },
                    { title: tq('fields.channel'), dataIndex: 'channel', width: 160 },
                    {
                        title: tq('fields.scenario'),
                        dataIndex: 'scenario',
                        width: 180,
                        ellipsis: true,
                    },
                    { title: tq('fields.name'), dataIndex: 'name', width: 180, ellipsis: true },
                    { title: tq('fields.difficulty'), dataIndex: 'difficulty', width: 80 },
                    { title: tq('fields.outcome'), dataIndex: 'outcome', width: 120 },
                    {
                        title: tq('fields.variables'),
                        dataIndex: 'variables',
                        width: 180,
                        render: (items: string[]) => (
                            <Space wrap>
                                {items.slice(0, 3).map(item => (
                                    <Tag key={item}>{item}</Tag>
                                ))}
                                {items.length > 3 ? <Tag>+{items.length - 3}</Tag> : null}
                            </Space>
                        ),
                    },
                    { title: tq('fields.updatedAt'), dataIndex: 'updatedAt', width: 180 },
                    {
                        title: tq('fields.action'),
                        width: 100,
                        fixed: 'right',
                        render: (_: unknown, row: TicketTemplateLibraryDto) => (
                            <Button size="small" onClick={() => openEdit(row)}>
                                {tq('actions.edit')}
                            </Button>
                        ),
                    },
                ]}
            />

            <ResponsiveModal
                size="standard"
                title={
                    editing
                        ? tq('templates.editTitle', { id: editing.id })
                        : tq('actions.createTemplate')
                }
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={submitTemplate}
            >
                <Form form={form} layout="vertical" preserve={false}>
                    <Row gutter={16}>
                        <Col xs={24} md={8}>
                            <Form.Item
                                name="id"
                                label={tq('fields.templateId')}
                                rules={[{ required: true }]}
                            >
                                <Input
                                    disabled={Boolean(editing)}
                                    placeholder={tq('templates.idPlaceholder')}
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item
                                name="channel"
                                label={tq('fields.channel')}
                                rules={[{ required: true }]}
                            >
                                <Input />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item name="groupName" label={tq('fields.group')}>
                                <Input />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item name="scenario" label={tq('fields.scenario')}>
                                <Input />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="name"
                                label={tq('fields.name')}
                                rules={[{ required: true }]}
                            >
                                <Input />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Row gutter={16}>
                        <Col xs={24} md={8}>
                            <Form.Item name="difficulty" label={tq('fields.difficulty')}>
                                <Select
                                    allowClear
                                    options={['L0', 'L1', 'L2', 'L3'].map(item => ({
                                        label: item,
                                        value: item,
                                    }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item name="outcome" label={tq('fields.outcomeType')}>
                                <Input />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item name="publicReply" label={tq('fields.publicReply')}>
                                <Select
                                    options={[
                                        { label: tq('boolean.yes'), value: true },
                                        { label: tq('boolean.no'), value: false },
                                    ]}
                                />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Form.Item name="variablesText" label={tq('fields.variables')}>
                        <Input.TextArea
                            rows={2}
                            placeholder={tq('templates.variablesPlaceholder')}
                        />
                    </Form.Item>
                    <Form.Item name="body" label={tq('fields.body')} rules={[{ required: true }]}>
                        <Input.TextArea rows={6} />
                    </Form.Item>
                    <Form.Item name="internalAction" label={tq('fields.internalAction')}>
                        <Input.TextArea rows={2} />
                    </Form.Item>
                    <Form.Item
                        name="recommendedNextAction"
                        label={tq('fields.recommendedNextAction')}
                    >
                        <Input.TextArea rows={2} />
                    </Form.Item>
                    <Form.Item name="whenToUse" label={tq('fields.whenToUse')}>
                        <Input.TextArea rows={2} />
                    </Form.Item>
                    <Form.Item name="rawText" label={tq('fields.rawJson')}>
                        <Input.TextArea rows={5} />
                    </Form.Item>
                </Form>
            </ResponsiveModal>
        </Space>
    );
};

const TicketQuality: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const activeKey = location.pathname.includes('/exceptions')
        ? 'exceptions'
        : location.pathname.includes('/my-reviews')
          ? 'my-reviews'
          : location.pathname.includes('/stats')
            ? 'stats'
            : location.pathname.includes('/templates')
              ? 'templates'
              : 'draw';

    return (
        <AdminPage
            variant="wide"
            title={tq('title')}
            description={gLang('utilityTools.ticketQuality.desc')}
        >
            <Tabs
                activeKey={activeKey}
                onChange={key =>
                    navigate(key === 'draw' ? '/ticket-quality' : `/ticket-quality/${key}`)
                }
                items={[
                    { key: 'draw', label: tq('tabs.draw'), children: <DrawQualityTab /> },
                    { key: 'my-reviews', label: tq('tabs.myReviews'), children: <MyReviewsTab /> },
                    {
                        key: 'exceptions',
                        label: tq('tabs.exceptions'),
                        children: <ExceptionPoolTab />,
                    },
                    { key: 'stats', label: tq('tabs.stats'), children: <StatsTab /> },
                    {
                        key: 'templates',
                        label: tq('tabs.templates'),
                        children: <TemplateLibraryTab />,
                    },
                ]}
            />
        </AdminPage>
    );
};

export default TicketQuality;
