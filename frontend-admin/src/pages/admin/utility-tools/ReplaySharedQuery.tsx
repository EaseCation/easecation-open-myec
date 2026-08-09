import React, { useMemo, useState } from 'react';
import {
    App,
    Button,
    Card,
    DatePicker,
    Form,
    Input,
    Space,
    Table,
    Tag,
    Typography,
    Grid,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CopyOutlined, SearchOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { AdminPage } from '@common/components/PageLayout';
import { gLang } from '@common/language';
import {
    querySharedReplayRecords,
    type SharedReplayRecord,
    type SharedReplayResult,
} from './replay-shared-query.service';
import {
    formatUtc8DateTime,
    getUtc8DayRange,
    normalizeUtc8DateTimeInput,
} from './replay-shared-query.utils';

const { RangePicker } = DatePicker;

type FormValues = {
    timeRange?: [Dayjs, Dayjs];
    mobileStartTime?: string;
    mobileEndTime?: string;
    ecids: string;
    game?: string;
};

const splitEcids = (value: string): string[] =>
    Array.from(
        new Set(
            value
                .split(/[\n,，;；]+/)
                .map(item => item.trim())
                .filter(Boolean)
        )
    );

const ReplaySharedQuery: React.FC = () => {
    const [form] = Form.useForm<FormValues>();
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const { message: messageApi } = App.useApp();
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<SharedReplayResult | null>(null);
    const initialTimeRange = useMemo(() => getUtc8DayRange(), []);

    const copyText = async (text: string, successText: string) => {
        try {
            await navigator.clipboard.writeText(text);
            messageApi.success(successText);
        } catch {
            messageApi.error(gLang('replayAssistant.copyFailed'));
        }
    };

    const handleSearch = async (values: FormValues) => {
        const startTime = isMobile
            ? normalizeUtc8DateTimeInput(values.mobileStartTime)
            : values.timeRange?.[0]?.format('YYYY-MM-DD HH:mm:ss');
        const endTime = isMobile
            ? normalizeUtc8DateTimeInput(values.mobileEndTime)
            : values.timeRange?.[1]?.format('YYYY-MM-DD HH:mm:ss');
        const ecids = splitEcids(values.ecids);
        if (!startTime || !endTime) {
            messageApi.warning(gLang('replayAssistant.selectTimeRange'));
            return;
        }
        if (ecids.length === 0) {
            messageApi.warning(gLang('replayAssistant.enterAtLeastOneEcid'));
            return;
        }
        if (ecids.length > 20) {
            messageApi.warning(gLang('replayAssistant.maxEcids'));
            return;
        }

        setLoading(true);
        try {
            const queryResult = await querySharedReplayRecords({
                ecids,
                startTime,
                endTime,
                game: values.game?.trim() || '',
            });
            setResult(queryResult);
        } catch (error: any) {
            messageApi.error(
                error?.response?.data?.message || gLang('replayAssistant.queryFailed')
            );
        } finally {
            setLoading(false);
        }
    };

    const replayIdsText = useMemo(() => result?.replayIds.join('\n') ?? '', [result]);

    const columns: ColumnsType<SharedReplayRecord> = [
        {
            title: gLang('replayAssistant.columns.recordId'),
            dataIndex: 'recordId',
            key: 'recordId',
            width: 130,
            render: value => (
                <Button
                    type="link"
                    style={{ padding: 0 }}
                    onClick={() => copyText(String(value), gLang('replayAssistant.copiedRecordId'))}
                >
                    {value}
                </Button>
            ),
        },
        {
            title: gLang('replayAssistant.columns.createTime'),
            dataIndex: 'createTime',
            key: 'createTime',
            width: 180,
            render: value => formatUtc8DateTime(value),
        },
        {
            title: gLang('replayAssistant.columns.game'),
            dataIndex: 'game',
            key: 'game',
            width: 160,
            render: value => value || '-',
        },
        {
            title: gLang('replayAssistant.columns.map'),
            key: 'map',
            render: (_, record) => record.mapNameZh || record.mapNameEn || record.map || '-',
        },
        {
            title: gLang('replayAssistant.columns.matchedEcids'),
            dataIndex: 'matchedEcids',
            key: 'matchedEcids',
            render: value => (
                <Space size={[4, 4]} wrap>
                    {(value || []).map((ecid: string) => (
                        <Tag key={ecid}>{ecid}</Tag>
                    ))}
                </Space>
            ),
        },
        {
            title: gLang('replayAssistant.columns.archive'),
            dataIndex: 'archiveAvailable',
            key: 'archiveAvailable',
            width: 90,
            render: value =>
                value === false ? (
                    <Tag color="error">{gLang('replayAssistant.archiveUnavailable')}</Tag>
                ) : (
                    <Tag>{gLang('replayAssistant.archiveAvailable')}</Tag>
                ),
        },
    ];

    return (
        <AdminPage
            variant="wide"
            title={gLang('replayAssistant.title')}
            description={gLang('replayAssistant.description')}
        >
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Card>
                    <Form
                        form={form}
                        layout="vertical"
                        initialValues={{
                            timeRange: [
                                dayjs(initialTimeRange.startTime),
                                dayjs(initialTimeRange.endTime),
                            ],
                            mobileStartTime: initialTimeRange.startTime,
                            mobileEndTime: initialTimeRange.endTime,
                            game: '',
                        }}
                        onFinish={handleSearch}
                    >
                        {isMobile ? (
                            <Space direction="vertical" size={0} style={{ width: '100%' }}>
                                <Form.Item
                                    label={gLang('replayAssistant.startTime')}
                                    name="mobileStartTime"
                                    rules={[
                                        {
                                            required: true,
                                            message: gLang('replayAssistant.selectStartTime'),
                                        },
                                    ]}
                                >
                                    <Input type="datetime-local" step={1} />
                                </Form.Item>
                                <Form.Item
                                    label={gLang('replayAssistant.endTime')}
                                    name="mobileEndTime"
                                    dependencies={['mobileStartTime']}
                                    rules={[
                                        {
                                            required: true,
                                            message: gLang('replayAssistant.selectEndTime'),
                                        },
                                        ({ getFieldValue }) => ({
                                            validator(_, value) {
                                                const start = normalizeUtc8DateTimeInput(
                                                    getFieldValue('mobileStartTime') as
                                                        string | undefined
                                                );
                                                const end = normalizeUtc8DateTimeInput(value);
                                                if (!start || !end || end >= start) {
                                                    return Promise.resolve();
                                                }
                                                return Promise.reject(
                                                    new Error(
                                                        gLang('replayAssistant.endBeforeStartTime')
                                                    )
                                                );
                                            },
                                        }),
                                    ]}
                                >
                                    <Input type="datetime-local" step={1} />
                                </Form.Item>
                            </Space>
                        ) : (
                            <Form.Item
                                label={gLang('replayAssistant.timeRange')}
                                name="timeRange"
                                rules={[
                                    {
                                        required: true,
                                        message: gLang('replayAssistant.selectTimeRange'),
                                    },
                                ]}
                            >
                                <RangePicker
                                    allowClear={false}
                                    showTime={{ format: 'HH:mm:ss' }}
                                    format="YYYY-MM-DD HH:mm:ss"
                                    style={{ width: '100%' }}
                                />
                            </Form.Item>
                        )}
                        <Form.Item
                            label="ECID"
                            name="ecids"
                            rules={[
                                { required: true, message: gLang('replayAssistant.enterEcid') },
                            ]}
                        >
                            <Input.TextArea
                                rows={6}
                                placeholder={gLang('replayAssistant.ecidPlaceholder')}
                            />
                        </Form.Item>
                        <Form.Item label={gLang('replayAssistant.game')} name="game">
                            <Input
                                placeholder={gLang('replayAssistant.gamePlaceholder')}
                                allowClear
                            />
                        </Form.Item>
                        <Button
                            type="primary"
                            htmlType="submit"
                            icon={<SearchOutlined />}
                            loading={loading}
                        >
                            {gLang('replayAssistant.queryButton')}
                        </Button>
                    </Form>
                </Card>

                {result && (
                    <Card
                        title={gLang('replayAssistant.resultTitle', { count: result.count })}
                        extra={
                            <Space>
                                <Button
                                    icon={<CopyOutlined />}
                                    disabled={!replayIdsText}
                                    onClick={() =>
                                        copyText(
                                            replayIdsText,
                                            gLang('replayAssistant.copiedAllRecordIds')
                                        )
                                    }
                                >
                                    {gLang('replayAssistant.copyRecordIds')}
                                </Button>
                            </Space>
                        }
                    >
                        <Space direction="vertical" size={12} style={{ width: '100%' }}>
                            <Typography.Text type="secondary">
                                {gLang('replayAssistant.resultMeta', {
                                    startTime: result.startTime,
                                    endTime: result.endTime,
                                })}
                                {result.game
                                    ? gLang('replayAssistant.resultGame', { game: result.game })
                                    : gLang('replayAssistant.resultAllGames')}
                            </Typography.Text>
                            <Space size={[8, 8]} wrap>
                                {result.perEcid.map(item => (
                                    <Tag key={item.ecid}>
                                        {item.ecid}: {item.count}
                                    </Tag>
                                ))}
                            </Space>
                            <Table
                                rowKey={record => String(record.recordId)}
                                columns={columns}
                                dataSource={result.records}
                                loading={loading}
                                pagination={{ pageSize: 20, showSizeChanger: true }}
                                scroll={{ x: 900 }}
                            />
                        </Space>
                    </Card>
                )}
            </Space>
        </AdminPage>
    );
};

export default ReplaySharedQuery;
