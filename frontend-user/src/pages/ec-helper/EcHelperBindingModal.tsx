// EC 小助手（QQ-RL-BOT）快捷绑定验证码弹窗组件

import React, { useEffect, useState } from 'react';
import { App, Form, Button, Select, Typography, Alert } from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { PlayerBindListData } from '@ecuc/shared/types/player.types';
import { ResponsiveModal } from '@common/components/Overlay';

const { Paragraph, Text } = Typography;

interface EcHelperBindingModalProps {
    isOpen: boolean;
    onClose: () => void;
}

interface BotBindCodeResult {
    code: number;
    ecid: string;
    expireTime?: string;
}

const EcHelperBindingModal: React.FC<EcHelperBindingModalProps> = ({ isOpen, onClose }) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [bindPlayers, setBindPlayers] = useState<PlayerBindListData[]>([]);
    const [codeResult, setCodeResult] = useState<BotBindCodeResult | null>(null);
    const { message: messageApi } = App.useApp();

    // 获取用户绑定的账号列表
    useEffect(() => {
        if (isOpen) {
            fetchData({
                url: '/ec/list',
                method: 'GET',
                data: {},
                setData: result => {
                    setBindPlayers(result || []);
                },
            });
            setCodeResult(null);
            form.resetFields();
        }
    }, [isOpen, form]);

    // 获取快捷绑定验证码
    const handleGetCode = async (values: { ecid: string }) => {
        if (!values.ecid) {
            messageApi.error(gLang('ecHelperBinding.selectEcid'));
            return;
        }

        setLoading(true);
        setCodeResult(null);
        try {
            await fetchData({
                url: `/botbind/vercode?ecid=${values.ecid}`,
                method: 'GET',
                data: {},
                setData: (result: { data: BotBindCodeResult }) => {
                    setCodeResult(result.data);
                    messageApi.success(gLang('ecHelperBinding.codeSuccess'));
                },
            });
        } catch (error: any) {
            messageApi.error(error.message || gLang('ecHelperBinding.codeFailed'));
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        form.resetFields();
        setCodeResult(null);
        onClose();
    };

    // 完整指令文本：/快捷绑定 <验证码>
    const commandText = codeResult ? `/${gLang('ecHelperBinding.command')} ${codeResult.code}` : '';

    const handleCopyCommand = async () => {
        try {
            await navigator.clipboard.writeText(commandText);
            messageApi.success(gLang('ecHelperBinding.copied'));
        } catch {
            messageApi.error(gLang('ecHelperBinding.codeFailed'));
        }
    };

    return (
        <>
            <ResponsiveModal
                size="standard"
                title={gLang('ecHelperBinding.getCode')}
                open={isOpen}
                onCancel={handleClose}
                onOk={() => form.submit()}
                okText={gLang('ecHelperBinding.getCodeButton')}
                cancelText={gLang('cancel')}
                confirmLoading={loading}
            >
                <Typography>
                    <Paragraph>{gLang('ecHelperBinding.modalDesc')}</Paragraph>

                    <Form
                        form={form}
                        layout="vertical"
                        onFinish={handleGetCode}
                        autoComplete="off"
                        disabled={loading}
                        preserve={false}
                    >
                        <Form.Item
                            name="ecid"
                            label={gLang('ecHelperBinding.ecidLabel')}
                            rules={[{ required: true, message: gLang('required') }]}
                            extra={gLang('ecHelperBinding.ecidExtra')}
                        >
                            <Select placeholder={gLang('ecHelperBinding.ecidPlaceholder')}>
                                {bindPlayers.map(player => (
                                    <Select.Option key={player.ecid} value={player.ecid}>
                                        {player.ecid}{' '}
                                        {player.vip === 999
                                            ? gLang('ecHelperBinding.frozenAccount')
                                            : ''}
                                    </Select.Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Form>

                    {codeResult && (
                        <>
                            <Alert
                                message={gLang('ecHelperBinding.codeTitle')}
                                description={
                                    <div>
                                        <p>
                                            <strong>
                                                {gLang('ecHelperBinding.ecidValueLabel')}
                                            </strong>{' '}
                                            {codeResult.ecid}
                                        </p>
                                        <p>
                                            <strong>
                                                {gLang('ecHelperBinding.codeValueLabel')}
                                            </strong>{' '}
                                            <span
                                                style={{
                                                    fontSize: 'var(--ec-font-xl)',
                                                    fontWeight: 'bold',
                                                    color: '#1890ff',
                                                }}
                                            >
                                                {codeResult.code}
                                            </span>
                                        </p>
                                        <p style={{ marginBottom: 0 }}>
                                            {gLang('ecHelperBinding.expireHint')}
                                        </p>
                                    </div>
                                }
                                type="success"
                                showIcon
                                style={{ marginBottom: 16 }}
                            />

                            <Paragraph strong>
                                {gLang('ecHelperBinding.instructionTitle')}
                            </Paragraph>
                            <ol style={{ paddingLeft: 20, marginBottom: 16 }}>
                                <li>{gLang('ecHelperBinding.step1')}</li>
                                <li>
                                    {gLang('ecHelperBinding.step2')}
                                    <div style={{ marginTop: 8 }}>
                                        <Text code style={{ fontSize: 'var(--ec-font-md)' }}>
                                            {commandText}
                                        </Text>
                                        <Button
                                            type="link"
                                            size="small"
                                            icon={<CopyOutlined />}
                                            onClick={handleCopyCommand}
                                        >
                                            {gLang('ecHelperBinding.copyCommand')}
                                        </Button>
                                    </div>
                                </li>
                                <li>{gLang('ecHelperBinding.step3')}</li>
                            </ol>
                        </>
                    )}
                </Typography>
            </ResponsiveModal>
        </>
    );
};

export default EcHelperBindingModal;
