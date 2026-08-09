import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Form, Input, Select, Space, Switch, Typography } from 'antd';
import { AdminPage } from '@common/components/PageLayout';
import usePageTitle from '@common/hooks/usePageTitle';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { AI_CENTER_CONFIG_KEYS, AiCenterConfig } from '@ecuc/shared/types/ai-center.types';
import { TICKET_TYPE_NAME_MAP } from '@ecuc/shared/constants/ticket.constants';
import { TICKET_AI_MODEL } from '@ecuc/shared/constants/ai.constants';

const { TextArea } = Input;
const { Text } = Typography;

const SystemRiskControlAgent: React.FC = () => {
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

    const loadConfig = useCallback(async () => {
        try {
            const resp = await fetchData<{
                config?: AiCenterConfig;
                data?: { config?: AiCenterConfig };
            }>({
                url: `/ai-center/configs/${AI_CENTER_CONFIG_KEYS.SystemRiskControl}`,
                method: 'GET',
            });
            const payload = resp.config ?? resp.data?.config;
            if (!payload) {
                return;
            }
            setConfig(payload);
            form.setFieldsValue({
                enabled: payload.enabled,
                prompt: payload.prompt,
                ticketTypes: payload.config?.ticketTypes ?? [],
            });
        } catch {
            messageApi.error(gLang('aiCenter.autoReject.loadFailed'));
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
                ticketTypes: values.ticketTypes ?? [],
                model: TICKET_AI_MODEL,
            };
            await fetchData({
                url: `/ai-center/configs/${AI_CENTER_CONFIG_KEYS.SystemRiskControl}`,
                method: 'PUT',
                data: {
                    enabled: values.enabled,
                    prompt: values.prompt,
                    config: nextConfig,
                },
            });
            messageApi.success(gLang('aiCenter.autoReject.saveSuccess'));
            await loadConfig();
        } catch {
            messageApi.error(gLang('aiCenter.autoReject.saveFailed'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <AdminPage
            variant="wide"
            title={gLang('aiCenter.autoReject.title')}
            description={gLang('aiCenter.autoReject.intro')}
        >
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Form form={form} layout="vertical">
                    <Form.Item
                        label={gLang('aiCenter.autoReject.enabled')}
                        name="enabled"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>
                    <Form.Item label={gLang('aiCenter.autoReject.ticketTypes')} name="ticketTypes">
                        <Select
                            mode="multiple"
                            allowClear
                            options={ticketTypeOptions}
                            placeholder={gLang('aiCenter.autoReject.ticketTypesPlaceholder')}
                        />
                    </Form.Item>
                    <Form.Item
                        label={gLang('aiCenter.autoReject.model')}
                        extra={gLang('aiCenter.autoReject.modelFixedHint')}
                    >
                        <Input value={TICKET_AI_MODEL} readOnly />
                    </Form.Item>
                    <Form.Item
                        label={gLang('aiCenter.autoReject.prompt')}
                        name="prompt"
                        rules={[
                            {
                                required: true,
                                message: gLang('aiCenter.autoReject.promptRequired'),
                            },
                        ]}
                    >
                        <TextArea
                            rows={10}
                            placeholder={gLang('aiCenter.autoReject.promptPlaceholder')}
                        />
                    </Form.Item>
                </Form>
                <Text type="secondary">{gLang('aiCenter.autoReject.tip')}</Text>
                <Button type="primary" loading={saving} onClick={handleSave}>
                    {gLang('aiCenter.autoReject.saveButton')}
                </Button>
            </Space>
        </AdminPage>
    );
};

export default SystemRiskControlAgent;
