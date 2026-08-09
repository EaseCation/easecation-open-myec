// 管理端创建反馈模态框

import React, { useEffect, useState } from 'react';
import { App, Form, Input, Segmented } from 'antd';
import { ResponsiveModal } from '@common/components/Overlay';
import MarkdownEditor from '@common/components/MarkdownEditor/MarkdownEditor';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { useNavigate } from 'react-router';
import FeedbackTagSelect from '@common/components/Feedback/FeedbackTagSelect';
import FeedbackAttachmentEditor from './components/FeedbackAttachmentEditor';

interface CreateFeedbackModalProps {
    open: boolean;
    onClose: () => void;
}

const CreateFeedbackModal: React.FC<CreateFeedbackModalProps> = ({ open, onClose }) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [attachments, setAttachments] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const navigate = useNavigate();
    const { message: messageApi } = App.useApp();

    useEffect(() => {
        if (!open) {
            form.resetFields();
            setAttachments([]);
            setIsUploading(false);
        }
    }, [open, form]);

    const handleSubmit = async (values: {
        title: string;
        details: string;
        isPublic: boolean;
        subscriptions?: string;
        publicTagIds?: number[];
        internalTagIds?: number[];
    }) => {
        setLoading(true);
        try {
            // 解析订阅列表（每行一个openid）
            const subscriptionsList: string[] = values.subscriptions
                ? values.subscriptions
                      .split('\n')
                      .map(line => line.trim())
                      .filter(line => line.length > 0)
                : [];

            // 创建GU类型工单（反馈），不走正常工单流程
            // 使用fetchData来获取返回的tid
            let tid: number | null = null;
            await fetchData({
                url: '/feedback/create',
                method: 'POST',
                data: {
                    title: values.title,
                    details: values.details,
                    isPublic: values.isPublic ?? true, // 默认为公开
                    subscriptions: subscriptionsList,
                    files: attachments,
                    publicTagIds: values.publicTagIds ?? [],
                    internalTagIds: values.internalTagIds ?? [],
                },
                setData: (response: any) => {
                    if (response?.tid) {
                        tid = response.tid;
                    }
                },
            });

            messageApi.success(gLang('feedback.createSuccess'));
            form.resetFields();
            setAttachments([]);
            onClose();

            // 跳转到管理端工单操作页面
            if (tid) {
                navigate(`/ticket/operate/backToMy/${tid}`);
            }
        } catch {
            messageApi.error(gLang('feedback.createFeedbackFailed'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <ResponsiveModal
                size="standard"
                title={gLang('feedback.createFeedbackTitle')}
                open={open}
                onCancel={() => {
                    form.resetFields();
                    onClose();
                }}
                onOk={() => form.submit()}
                okText={gLang('feedback.createFeedback')}
                cancelText={gLang('cancel')}
                confirmLoading={loading}
                okButtonProps={{ disabled: isUploading }}
            >
                <Form form={form} layout="vertical" onFinish={handleSubmit} preserve={false}>
                    <Form.Item
                        name="isPublic"
                        label={gLang('feedback.statusLabel')}
                        initialValue={true}
                        style={{ marginBottom: 16 }}
                    >
                        <Segmented
                            value={form.getFieldValue('isPublic')}
                            onChange={val => form.setFieldValue('isPublic', val)}
                            options={[
                                { value: true, label: gLang('feedback.public') },
                                { value: false, label: gLang('feedback.private') },
                            ]}
                        />
                    </Form.Item>

                    <Form.Item
                        name="title"
                        label={gLang('feedback.newTitle')}
                        rules={[
                            { required: true, message: gLang('required') },
                            { max: 100, message: gLang('feedback.titleMaxLength') },
                        ]}
                    >
                        <Input placeholder={gLang('feedback.titleIntro')} />
                    </Form.Item>

                    <Form.Item
                        name="details"
                        label={gLang('feedback.addition')}
                        rules={[{ required: true, message: gLang('required') }]}
                    >
                        <MarkdownEditor
                            placeholder={gLang('feedback.additionIntro')}
                            minRows={6}
                            maxRows={16}
                        />
                    </Form.Item>

                    <Form.Item
                        name="publicTagIds"
                        label={gLang('feedback.publicTag')}
                        initialValue={[]}
                    >
                        <FeedbackTagSelect
                            admin
                            allowCreate
                            scope="PUBLIC"
                            placeholder={gLang('feedback.selectOrCreatePublicTag')}
                            style={{ width: '100%' }}
                        />
                    </Form.Item>

                    <Form.Item
                        name="internalTagIds"
                        label={gLang('feedback.internalTag')}
                        initialValue={[]}
                    >
                        <FeedbackTagSelect
                            admin
                            allowCreate
                            scope="INTERNAL"
                            placeholder={gLang('feedback.selectOrCreateInternalTag')}
                            style={{ width: '100%' }}
                        />
                    </Form.Item>

                    <Form.Item
                        label={gLang('feedback.attachmentsLabel')}
                        extra={gLang('feedback.attachmentManageHint')}
                    >
                        <FeedbackAttachmentEditor
                            attachments={attachments}
                            onChange={setAttachments}
                            onUploadingChange={setIsUploading}
                        />
                    </Form.Item>

                    <Form.Item
                        name="subscriptions"
                        label={gLang('feedback.subscriptions')}
                        help={gLang('feedback.subscriptionsHelp')}
                    >
                        <Input.TextArea
                            rows={4}
                            placeholder={gLang('feedback.subscriptionsPlaceholder')}
                        />
                    </Form.Item>
                </Form>
            </ResponsiveModal>
        </>
    );
};

export default CreateFeedbackModal;
