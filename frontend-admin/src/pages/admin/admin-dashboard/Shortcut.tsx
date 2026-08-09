// 快捷方式编辑页

import {
    Button,
    Card,
    Divider,
    Flex,
    Form,
    Grid,
    Input,
    Popconfirm,
    Select,
    Space,
    Typography,
} from 'antd';
import { gLang } from '@common/language';
import { useEffect, useState } from 'react';
import { fetchData, submitData } from '@common/axiosConfig';
import TextArea from 'antd/es/input/TextArea';
import { StaffShortcut } from '@ecuc/shared/types/player.types';
import { AdminPage } from '@common/components/PageLayout';
import { ResponsiveModal } from '@common/components/Overlay';

const Shortcut = () => {
    const { Title, Paragraph, Text } = Typography;
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isFormDisabled, setIsFormDisabled] = useState(false);
    const [shortcuts, setShortcuts] = useState<StaffShortcut[]>([]);
    const [form] = Form.useForm();

    useEffect(() => {
        fetchData({
            url: '/shortcut/list',
            method: 'GET',
            data: {},
            setData: setShortcuts,
        });
    }, []);

    return (
        <AdminPage
            variant="wide"
            title={gLang('shortcut.title')}
            description={gLang('shortcut.intro')}
            actions={
                <Button type="primary" onClick={() => setIsModalOpen(true)}>
                    {gLang('shortcut.newBtn')}
                </Button>
            }
        >
            <Space direction="vertical" style={{ width: '100%' }}>
                <Flex wrap gap="small">
                    {shortcuts.map((shortcut, index) => (
                        <Card
                            key={`shortcut-card-${shortcut.uid ?? 'noid'}-${index}`}
                            title={gLang('shortcut.' + shortcut.type) + ' - ' + shortcut.title}
                            extra={
                                <Popconfirm
                                    title={gLang('shortcut.deleteConfirm')}
                                    description={gLang('shortcut.deleteDetail')}
                                    onConfirm={() =>
                                        submitData({
                                            data: { title: shortcut.title },
                                            url: '/shortcut/delete',
                                            successMessage: 'success',
                                            method: 'GET',
                                            redirectTo: '/shortcut',
                                            setIsFormDisabled: () => {},
                                            setIsModalOpen: () => {},
                                        })
                                    }
                                    okText={gLang('shortcut.deleteBtnConfirm')}
                                    cancelText={gLang('shortcut.deleteBtnCancel')}
                                    okButtonProps={{ danger: true }}
                                >
                                    <Button type="link" danger size="small">
                                        {gLang('shortcut.deleteBtn')}
                                    </Button>
                                </Popconfirm>
                            }
                            style={{ width: isMobile ? '100%' : 300 }}
                        >
                            <Paragraph>{shortcut.content}</Paragraph>
                        </Card>
                    ))}
                </Flex>

                <ResponsiveModal
                    size="standard"
                    title={gLang('shortcut.newBtn')}
                    open={isModalOpen}
                    onCancel={() => setIsModalOpen(false)}
                    onOk={() => form.submit()}
                    okText={gLang('shortcut.newSubmit')}
                    cancelText={gLang('cancel')}
                    confirmLoading={isFormDisabled}
                >
                    <Form
                        preserve={false}
                        name="basic"
                        form={form}
                        onFinish={values => {
                            submitData({
                                data: {
                                    type: values.type,
                                    title: values.title,
                                    content: values.content,
                                },
                                url: '/shortcut/add',
                                successMessage: 'success',
                                method: 'POST',
                                redirectTo: '/shortcut',
                                setIsFormDisabled: setIsFormDisabled,
                                setIsModalOpen: setIsModalOpen,
                            }).then();
                        }}
                        autoComplete="off"
                        disabled={isFormDisabled}
                    >
                        <Form.Item
                            label={gLang('shortcut.newType')}
                            name="type"
                            rules={[
                                {
                                    required: true,
                                    message: gLang('required'),
                                },
                            ]}
                        >
                            <Select
                                options={[
                                    { value: 'M', label: gLang('admin.message') },
                                    { value: 'A', label: gLang('admin.operation') },
                                ]}
                            />
                        </Form.Item>
                        <Form.Item
                            label={gLang('shortcut.newTitle')}
                            name="title"
                            rules={[
                                {
                                    required: true,
                                    message: gLang('required'),
                                },
                            ]}
                        >
                            <Input />
                        </Form.Item>
                        <Form.Item
                            label={gLang('shortcut.newDetail')}
                            extra={gLang('shortcut.newDetailIntro')}
                            name="content"
                            dependencies={['type']}
                            rules={[
                                ({ getFieldValue }) => ({
                                    validator: (_, value) => {
                                        const type = getFieldValue('type');
                                        if (type === 'A') {
                                            if (!value)
                                                return Promise.reject(new Error(gLang('required')));
                                            try {
                                                JSON.parse(value);
                                                return Promise.resolve();
                                            } catch {
                                                return Promise.reject(
                                                    new Error(gLang('shortcut.jsonFormat'))
                                                );
                                            }
                                        }
                                        return value
                                            ? Promise.resolve()
                                            : Promise.reject(new Error(gLang('required')));
                                    },
                                }),
                            ]}
                        >
                            <TextArea autoSize={{ minRows: 2, maxRows: 4 }} />
                        </Form.Item>
                    </Form>

                    <Divider />
                    <Typography>
                        <Title level={4}>{gLang('shortcut.docs.title')}</Title>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.overview')}
                        </Paragraph>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.jsonFormat')}
                        </Paragraph>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.typeRules')}
                        </Paragraph>
                        <Title level={5}>{gLang('shortcut.docs.exampleTitle')}</Title>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.examples')}
                        </Paragraph>

                        <Text style={{ fontWeight: 'bold' }}>
                            {gLang('overwatch.operationHack')}
                        </Text>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.hackExamples', {
                                time: gLang('admin.fillPunishTime'),
                            })}
                        </Paragraph>

                        <Text style={{ fontWeight: 'bold' }}>
                            {gLang('overwatch.operationBan')}
                        </Text>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.banExamples', {
                                time: gLang('admin.fillPunishTime'),
                            })}
                        </Paragraph>

                        <Text style={{ fontWeight: 'bold' }}>
                            {gLang('shortcut.docs.freezeTitle')}
                        </Text>
                        <Paragraph style={{ whiteSpace: 'pre-wrap' }}>
                            {gLang('shortcut.docs.freezeExamples')}
                        </Paragraph>

                        <Text style={{ fontWeight: 'bold' }}>
                            {gLang('shortcut.docs.unbanTitle')}
                        </Text>
                        <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                            {gLang('shortcut.docs.unbanExamples')}
                        </Paragraph>
                    </Typography>
                </ResponsiveModal>
            </Space>
        </AdminPage>
    );
};

export default Shortcut;
