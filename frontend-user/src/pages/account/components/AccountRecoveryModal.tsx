// 找回账号模态框组件

import React, { useState } from 'react';
import { App, Form, Input, Space, Alert } from 'antd';
import { UserOutlined, MailOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import { submitData } from '@common/axiosConfig';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import { ResponsiveModal } from '@common/components/Overlay';

interface AccountRecoveryModalProps {
    open: boolean;
    onCancel: () => void;
}

const AccountRecoveryModal: React.FC<AccountRecoveryModalProps> = ({ open, onCancel }) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const { isCustomThemeActive, customTheme } = useTheme();
    const { message: messageApi } = App.useApp();

    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBlackOrangeActive = isCustomThemeActive && customTheme === 'blackOrange';

    const handleSubmit = async (values: { email: string; ecid: string }) => {
        try {
            setLoading(true);

            await submitData({
                url: '/account/recovery',
                method: 'POST',
                data: {
                    email: values.email,
                    ecid: values.ecid,
                },
                successMessage: gLang('ecDetail.accountRecovery.success'),
                setIsFormDisabled: () => {},
                setIsModalOpen: () => {},
                messageApi: messageApi,
            });

            messageApi.success(gLang('ecDetail.accountRecovery.emailSent'));
            form.resetFields();
            onCancel();
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <ResponsiveModal
                size="compact"
                title={gLang('ecDetail.accountRecovery.title')}
                open={open}
                onCancel={onCancel}
                cancelText={gLang('cancel')}
                okText={gLang('ecDetail.accountRecovery.submitButton')}
                onOk={() => form.submit()}
                confirmLoading={loading}
            >
                <Space orientation="vertical" style={{ width: '100%' }} size={16}>
                    <Alert
                        message={gLang('ecDetail.accountRecovery.description')}
                        type="info"
                        showIcon
                        style={
                            isBlackOrangeActive
                                ? {
                                      background: palette.surfaceAlt,
                                      borderColor: palette.border,
                                      color: palette.textPrimary,
                                  }
                                : undefined
                        }
                    />

                    <Form form={form} onFinish={handleSubmit} layout="vertical" preserve={false}>
                        <Form.Item
                            label={gLang('ecDetail.accountRecovery.emailLabel')}
                            name="email"
                            rules={[
                                {
                                    required: true,
                                    message: gLang('accountRecovery.emailPlaceholder'),
                                },
                                { type: 'email', message: gLang('accountRecovery.emailInvalid') },
                            ]}
                        >
                            <Input
                                prefix={<MailOutlined />}
                                placeholder={gLang('ecDetail.accountRecovery.emailPlaceholder')}
                                style={
                                    isBlackOrangeActive
                                        ? {
                                              background: palette.surfaceAlt,
                                              borderColor: palette.border,
                                              color: palette.textPrimary,
                                          }
                                        : undefined
                                }
                            />
                        </Form.Item>

                        <Form.Item
                            label={gLang('ecDetail.accountRecovery.ecidLabel')}
                            name="ecid"
                            rules={[
                                {
                                    required: true,
                                    message: gLang('accountRecovery.ecidPlaceholder'),
                                },
                                { min: 3, message: gLang('accountRecovery.ecidMinLength') },
                            ]}
                        >
                            <Input
                                prefix={<UserOutlined />}
                                placeholder={gLang('ecDetail.accountRecovery.ecidPlaceholder')}
                                style={
                                    isBlackOrangeActive
                                        ? {
                                              background: palette.surfaceAlt,
                                              borderColor: palette.border,
                                              color: palette.textPrimary,
                                          }
                                        : undefined
                                }
                            />
                        </Form.Item>
                    </Form>
                </Space>
            </ResponsiveModal>
        </>
    );
};

export default AccountRecoveryModal;
