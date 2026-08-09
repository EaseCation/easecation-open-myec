import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    App,
    Button,
    Col,
    Form,
    Input,
    InputNumber,
    Row,
    Select,
    Space,
    Switch,
    Table,
    Tag,
    Typography,
} from 'antd';
import { AdminPage } from '@common/components/PageLayout';
import usePageTitle from '@common/hooks/usePageTitle';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    AI_CENTER_CONFIG_KEYS,
    AiCenterChannelRestrictionDto,
    AiCenterChannelLimitRule,
    AiCenterConfig,
} from '@ecuc/shared/types/ai-center.types';
import { TICKET_TYPE_NAME_MAP } from '@ecuc/shared/constants/ticket.constants';

const { Text } = Typography;

const ChannelLimitAgent: React.FC = () => {
    usePageTitle();
    const { message: messageApi } = App.useApp();
    const [form] = Form.useForm();
    const [saving, setSaving] = useState(false);
    const [config, setConfig] = useState<AiCenterConfig | null>(null);

    const ticketTypeOptions = useMemo(() => {
        return Object.entries(TICKET_TYPE_NAME_MAP)
            .filter(([key]) => key && key !== 'None')
            .map(([key, label]) => ({
                value: key,
                label: `${label} (${key})`,
            }));
    }, []);

    const normalizeRules = (
        rules: AiCenterChannelLimitRule[] | undefined
    ): AiCenterChannelLimitRule[] => {
        if (!Array.isArray(rules)) {
            return [];
        }
        const timestamp = Date.now();
        const toNumberOrNull = (value: unknown): number | null => {
            if (typeof value === 'number') {
                return value;
            }
            if (typeof value === 'string' && value.trim() !== '') {
                const parsed = Number(value);
                return Number.isFinite(parsed) ? parsed : null;
            }
            return null;
        };
        return rules.map((rule, index) => ({
            id: rule.id || `rule_${timestamp}_${index}`,
            name: rule.name || '',
            enabled: typeof rule.enabled === 'boolean' ? rule.enabled : true,
            ticketTypes: Array.isArray(rule.ticketTypes) ? rule.ticketTypes.filter(Boolean) : [],
            dailyLimit: toNumberOrNull(rule.dailyLimit),
            weeklyLimit: toNumberOrNull(rule.weeklyLimit),
            activeLimit: toNumberOrNull(rule.activeLimit),
            cooldownHours: toNumberOrNull(rule.cooldownHours),
        }));
    };

    const loadConfig = useCallback(async () => {
        try {
            const resp = await fetchData<{
                config?: AiCenterConfig;
                data?: { config?: AiCenterConfig };
            }>({
                url: `/ai-center/configs/${AI_CENTER_CONFIG_KEYS.ChannelLimit}`,
                method: 'GET',
            });
            const payload = resp.config ?? resp.data?.config;
            if (!payload) {
                return;
            }
            setConfig(payload);
            const rawConfig = payload.config ?? {};
            form.setFieldsValue({
                enabled: payload.enabled,
                rules: normalizeRules(rawConfig.rules),
            });
        } catch {
            messageApi.error(gLang('aiCenter.channelLimit.loadFailed'));
        }
    }, [form, messageApi]);

    useEffect(() => {
        loadConfig();
    }, [loadConfig]);

    const handleSave = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);
            const currentConfig = config?.config ?? {};
            const nextConfig = {
                ...currentConfig,
                rules: values.rules ?? [],
            };
            await fetchData({
                url: `/ai-center/configs/${AI_CENTER_CONFIG_KEYS.ChannelLimit}`,
                method: 'PUT',
                data: {
                    enabled: values.enabled,
                    config: nextConfig,
                },
            });
            messageApi.success(gLang('aiCenter.channelLimit.saveSuccess'));
            await loadConfig();
        } catch {
            messageApi.error(gLang('aiCenter.channelLimit.saveFailed'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <AdminPage
            variant="wide"
            title={gLang('aiCenter.channelLimit.title')}
            description={gLang('aiCenter.channelLimit.intro')}
        >
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Form
                    form={form}
                    layout="vertical"
                    initialValues={{
                        rules: [],
                    }}
                >
                    <Form.Item
                        label={gLang('aiCenter.channelLimit.enabled')}
                        name="enabled"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>
                    <Form.Item label={gLang('aiCenter.channelLimit.rules.title')}>
                        <Form.List name="rules">
                            {(fields, { add, remove }) => (
                                <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                                    {fields.map(field => (
                                        <div
                                            key={field.key}
                                            style={{
                                                border: '1px solid #f0f0f0',
                                                borderRadius: 8,
                                                padding: 16,
                                            }}
                                        >
                                            <Form.Item
                                                name={[field.name, 'id']}
                                                hidden
                                                rules={[
                                                    {
                                                        required: true,
                                                        message: gLang(
                                                            'aiCenter.channelLimit.rules.idRequired'
                                                        ),
                                                    },
                                                ]}
                                            >
                                                <Input />
                                            </Form.Item>
                                            <Row gutter={[16, 8]}>
                                                <Col xs={24} sm={12} lg={6}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.enabled'
                                                        )}
                                                        name={[field.name, 'enabled']}
                                                        valuePropName="checked"
                                                    >
                                                        <Switch />
                                                    </Form.Item>
                                                </Col>
                                                <Col xs={24} sm={12} lg={6}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.dailyLimit'
                                                        )}
                                                        name={[field.name, 'dailyLimit']}
                                                    >
                                                        <InputNumber
                                                            min={0}
                                                            style={{ width: '100%' }}
                                                            placeholder={gLang(
                                                                'aiCenter.channelLimit.rules.noLimit'
                                                            )}
                                                        />
                                                    </Form.Item>
                                                </Col>
                                                <Col xs={24} sm={12} lg={6}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.weeklyLimit'
                                                        )}
                                                        name={[field.name, 'weeklyLimit']}
                                                    >
                                                        <InputNumber
                                                            min={0}
                                                            style={{ width: '100%' }}
                                                            placeholder={gLang(
                                                                'aiCenter.channelLimit.rules.noLimit'
                                                            )}
                                                        />
                                                    </Form.Item>
                                                </Col>
                                                <Col xs={24} sm={12} lg={6}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.activeLimit'
                                                        )}
                                                        name={[field.name, 'activeLimit']}
                                                    >
                                                        <InputNumber
                                                            min={0}
                                                            style={{ width: '100%' }}
                                                            placeholder={gLang(
                                                                'aiCenter.channelLimit.rules.noLimit'
                                                            )}
                                                        />
                                                    </Form.Item>
                                                </Col>
                                                <Col xs={24} sm={12} lg={6}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.cooldownHours'
                                                        )}
                                                        name={[field.name, 'cooldownHours']}
                                                    >
                                                        <InputNumber
                                                            min={0}
                                                            style={{ width: '100%' }}
                                                            placeholder={gLang(
                                                                'aiCenter.channelLimit.rules.noLimit'
                                                            )}
                                                        />
                                                    </Form.Item>
                                                </Col>
                                                <Col xs={24} lg={12}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.name'
                                                        )}
                                                        name={[field.name, 'name']}
                                                        rules={[
                                                            {
                                                                required: true,
                                                                message: gLang(
                                                                    'aiCenter.channelLimit.rules.nameRequired'
                                                                ),
                                                            },
                                                        ]}
                                                    >
                                                        <Input
                                                            placeholder={gLang(
                                                                'aiCenter.channelLimit.rules.namePlaceholder'
                                                            )}
                                                        />
                                                    </Form.Item>
                                                </Col>
                                                <Col xs={24} lg={12}>
                                                    <Form.Item
                                                        label={gLang(
                                                            'aiCenter.channelLimit.rules.ticketTypes'
                                                        )}
                                                        name={[field.name, 'ticketTypes']}
                                                    >
                                                        <Select
                                                            mode="multiple"
                                                            allowClear
                                                            options={ticketTypeOptions}
                                                            placeholder={gLang(
                                                                'aiCenter.channelLimit.rules.ticketTypesPlaceholder'
                                                            )}
                                                        />
                                                    </Form.Item>
                                                </Col>
                                            </Row>
                                            <Button
                                                danger
                                                type="link"
                                                onClick={() => remove(field.name)}
                                            >
                                                {gLang('aiCenter.channelLimit.rules.remove')}
                                            </Button>
                                        </div>
                                    ))}
                                    <Button
                                        onClick={() =>
                                            add({
                                                id: `rule_${Date.now()}_${fields.length}`,
                                                name: '',
                                                enabled: true,
                                                ticketTypes: [],
                                                dailyLimit: null,
                                                weeklyLimit: null,
                                                activeLimit: null,
                                                cooldownHours: null,
                                            })
                                        }
                                    >
                                        {gLang('aiCenter.channelLimit.rules.add')}
                                    </Button>
                                </Space>
                            )}
                        </Form.List>
                    </Form.Item>
                    <Text type="secondary">{gLang('aiCenter.channelLimit.tip')}</Text>
                </Form>
                <Button type="primary" loading={saving} onClick={handleSave}>
                    {gLang('aiCenter.channelLimit.saveButton')}
                </Button>
                <div>
                    <Typography.Title level={4}>
                        {gLang('aiCenter.channelLimit.systemRestrictions.title')}
                    </Typography.Title>
                    <Text type="secondary">
                        {gLang('aiCenter.channelLimit.systemRestrictions.description')}
                    </Text>
                    <Table<AiCenterChannelRestrictionDto>
                        style={{ marginTop: 'var(--ec-space-4)' }}
                        rowKey="id"
                        size="small"
                        pagination={false}
                        scroll={{ x: 1050 }}
                        dataSource={config?.systemRestrictions ?? []}
                        locale={{
                            emptyText: gLang(
                                'aiCenter.channelLimit.systemRestrictions.empty'
                            ),
                        }}
                        columns={[
                            {
                                title: gLang(
                                    'aiCenter.channelLimit.systemRestrictions.channel'
                                ),
                                dataIndex: 'ticketType',
                                width: 120,
                                render: value => <Tag>{value}</Tag>,
                            },
                            {
                                title: gLang(
                                    'aiCenter.channelLimit.systemRestrictions.openid'
                                ),
                                dataIndex: 'openid',
                                width: 220,
                            },
                            {
                                title: gLang(
                                    'aiCenter.channelLimit.systemRestrictions.source'
                                ),
                                dataIndex: 'sourceRef',
                                width: 160,
                            },
                            {
                                title: gLang(
                                    'aiCenter.channelLimit.systemRestrictions.reason'
                                ),
                                dataIndex: 'reason',
                            },
                            {
                                title: gLang(
                                    'aiCenter.channelLimit.systemRestrictions.expiresAt'
                                ),
                                dataIndex: 'expiresAt',
                                width: 190,
                            },
                            {
                                title: gLang(
                                    'aiCenter.channelLimit.systemRestrictions.createdAt'
                                ),
                                dataIndex: 'createdAt',
                                width: 190,
                            },
                        ]}
                    />
                </div>
            </Space>
        </AdminPage>
    );
};

export default ChannelLimitAgent;
