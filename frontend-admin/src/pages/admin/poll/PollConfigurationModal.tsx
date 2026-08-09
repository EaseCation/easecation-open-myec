import React, { useCallback, useEffect, useState } from 'react';
import { Alert, App, Form, Spin } from 'antd';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { ResponsiveModal } from '@common/components/Overlay';
import { PollAdminDetail, PollConfigurationInput } from '@ecuc/shared/types/poll.types';
import PollConfigurationFields, { DEFAULT_POLL_CONFIGURATION } from './PollConfigurationFields';

const toLocalDateTime = (value?: string | null): string | null => {
    if (!value) return null;
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return null;
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const normalizePollFormConfiguration = (
    values: PollConfigurationInput
): PollConfigurationInput => ({
    ...values,
    maxSelections: values.voteMode === 'SINGLE' ? 1 : Number(values.maxSelections),
    endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : null,
    options: values.options.map(option => ({
        ...(option.id ? { id: option.id } : {}),
        title: option.title,
        description: option.description || null,
    })),
    weightRules: values.weightRules ?? [],
});

interface PollConfigurationModalProps {
    open: boolean;
    tid: number;
    existing: boolean;
    onClose: () => void;
    onSaved?: () => void;
}

const PollConfigurationModal: React.FC<PollConfigurationModalProps> = ({
    open,
    tid,
    existing,
    onClose,
    onSaved,
}) => {
    const [form] = Form.useForm<PollConfigurationInput>();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [ended, setEnded] = useState(false);
    const { message: messageApi } = App.useApp();

    const load = useCallback(async () => {
        if (!open) return;
        if (!existing) {
            form.setFieldsValue(DEFAULT_POLL_CONFIGURATION);
            setEnded(false);
            return;
        }
        setLoading(true);
        try {
            const result = await fetchData<PollAdminDetail>({
                url: `/feedback/poll/${tid}/admin`,
                method: 'GET',
            });
            form.setFieldsValue({
                options: result.options.map(option => ({
                    id: option.id,
                    title: option.title,
                    description: option.description,
                })),
                voteMode: result.voteMode,
                maxSelections: result.maxSelections,
                resultVisibility: result.resultVisibility,
                endsAt: toLocalDateTime(result.endsAt),
                weightRules: result.weightRules,
            });
            setEnded(result.status === 'ENDED');
        } catch {
            messageApi.error(gLang('poll.admin.loadFailed'));
            onClose();
        } finally {
            setLoading(false);
        }
    }, [existing, form, messageApi, onClose, open, tid]);

    useEffect(() => {
        void load();
    }, [load]);

    const save = async () => {
        const values = await form.validateFields();
        setSaving(true);
        try {
            await fetchData({
                url: `/feedback/poll/${tid}`,
                method: existing ? 'PUT' : 'POST',
                data: normalizePollFormConfiguration(values),
            });
            messageApi.success(gLang('poll.admin.saved'));
            onSaved?.();
            onClose();
        } finally {
            setSaving(false);
        }
    };

    return (
        <ResponsiveModal
            size="standard"
            open={open}
            title={
                existing
                    ? gLang('poll.admin.configurationTitle')
                    : gLang('poll.admin.enableForFeedback')
            }
            onCancel={onClose}
            onOk={() => void save()}
            okText={existing ? gLang('common.save') : gLang('poll.admin.enable')}
            confirmLoading={saving}
            okButtonProps={{ disabled: ended }}
        >
            <Spin spinning={loading}>
                {ended && (
                    <Alert
                        type="info"
                        showIcon
                        message={gLang('poll.admin.endedReadOnly')}
                        style={{ marginBottom: 16 }}
                    />
                )}
                <Form
                    form={form}
                    layout="vertical"
                    initialValues={DEFAULT_POLL_CONFIGURATION}
                    disabled={ended}
                    preserve={false}
                    style={{ width: '100%', maxWidth: '100%' }}
                >
                    <PollConfigurationFields />
                </Form>
            </Spin>
        </ResponsiveModal>
    );
};

export default PollConfigurationModal;
