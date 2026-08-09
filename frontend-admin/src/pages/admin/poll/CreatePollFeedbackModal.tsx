import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Alert, Checkbox, Form, Input, Select, Space, Spin, Switch, Typography } from 'antd';
import { ResponsiveModal } from '@common/components/Overlay';
import { useNavigate } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { CreatePollFeedbackInput, PollConfigurationInput } from '@ecuc/shared/types/poll.types';
import PollConfigurationFields, { DEFAULT_POLL_CONFIGURATION } from './PollConfigurationFields';
import { normalizePollFormConfiguration } from './PollConfigurationModal';
import FeedbackAttachmentEditor from '../feedback/components/FeedbackAttachmentEditor';

type MigrationComment = {
    id: number;
    content: string;
    attachments: string[];
    displayTitle: string;
    isOfficial: boolean;
    anonymous: boolean;
    createdAt: string;
};

type MigrationSource = {
    tid: number;
    title: string;
    content: string;
    attachments: string[];
    feedbackType: 'SUGGESTION' | 'BUG';
    comments: MigrationComment[];
};

type EditableComment = MigrationComment & { selected: boolean };
type CreateFormValues = {
    title: string;
    content: string;
    feedbackType: 'SUGGESTION' | 'BUG';
    poll: PollConfigurationInput;
};

interface CreatePollFeedbackModalProps {
    open: boolean;
    sourceTid: number;
    onClose: () => void;
    onSaved?: () => void;
}

const CreatePollFeedbackModal: React.FC<CreatePollFeedbackModalProps> = ({
    open,
    sourceTid,
    onClose,
    onSaved,
}) => {
    const navigate = useNavigate();
    const [form] = Form.useForm<CreateFormValues>();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [comments, setComments] = useState<EditableComment[]>([]);
    const [attachments, setAttachments] = useState<string[]>([]);
    const [uploadingKeys, setUploadingKeys] = useState<Set<string>>(new Set());
    const [anonymizeAll, setAnonymizeAll] = useState(false);
    const { message: messageApi } = App.useApp();

    const load = useCallback(async () => {
        if (!open || !sourceTid) return;
        setLoading(true);
        try {
            const source = await fetchData<MigrationSource>({
                url: `/feedback/poll/migration-source/${sourceTid}`,
                method: 'GET',
            });
            form.setFieldsValue({
                title: source.title,
                content: source.content,
                feedbackType: source.feedbackType,
                poll: DEFAULT_POLL_CONFIGURATION,
            });
            setComments((source.comments ?? []).map(comment => ({ ...comment, selected: true })));
            setAttachments(source.attachments ?? []);
            setUploadingKeys(new Set());
            setAnonymizeAll(false);
        } catch {
            messageApi.error(gLang('poll.admin.migrationLoadFailed'));
            onClose();
        } finally {
            setLoading(false);
        }
    }, [form, messageApi, onClose, open, sourceTid]);

    useEffect(() => {
        void load();
    }, [load]);

    const selectedCount = useMemo(
        () => comments.filter(comment => comment.selected).length,
        [comments]
    );

    const patchComment = (id: number, patch: Partial<EditableComment>) => {
        setComments(current =>
            current.map(comment => (comment.id === id ? { ...comment, ...patch } : comment))
        );
    };

    const markUploading = useCallback((key: string, uploading: boolean) => {
        setUploadingKeys(current => {
            const next = new Set(current);
            if (uploading) next.add(key);
            else next.delete(key);
            return next;
        });
    }, []);

    const save = async () => {
        const values = await form.validateFields();
        setSaving(true);
        try {
            const payload: CreatePollFeedbackInput = {
                sourceFeedbackTid: sourceTid,
                title: values.title,
                content: values.content,
                attachments,
                feedbackType: values.feedbackType,
                anonymizeAllComments: anonymizeAll,
                comments: comments
                    .filter(comment => comment.selected)
                    .map(comment => ({
                        sourceDetailId: comment.id,
                        content: comment.content,
                        anonymous: anonymizeAll || comment.anonymous,
                        attachments: comment.attachments,
                    })),
                poll: normalizePollFormConfiguration(values.poll),
            };
            const result = await fetchData<{ feedbackTid: number }>({
                url: '/feedback/poll/new',
                method: 'POST',
                data: payload,
            });
            messageApi.success(gLang('poll.admin.newFeedbackCreated'));
            onSaved?.();
            onClose();
            navigate(`/ticket/operate/backToMy/${result.feedbackTid}`);
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <ResponsiveModal
                size="standard"
                open={open}
                title={gLang('poll.admin.createPollFeedback')}
                onCancel={onClose}
                onOk={() => void save()}
                okText={gLang('poll.admin.createAndEnable')}
                confirmLoading={saving}
                okButtonProps={{ disabled: uploadingKeys.size > 0 }}
            >
                <Spin spinning={loading}>
                    <Alert
                        type="info"
                        showIcon
                        message={gLang('poll.admin.createPollFeedbackHint')}
                        style={{ marginBottom: 16 }}
                    />
                    <Form
                        form={form}
                        layout="vertical"
                        initialValues={{ poll: DEFAULT_POLL_CONFIGURATION }}
                        preserve={false}
                    >
                        <Space wrap align="start" style={{ width: '100%' }}>
                            <Form.Item
                                name="title"
                                label={gLang('feedback.feedbackTitle')}
                                rules={[{ required: true }]}
                                style={{ flex: 2, minWidth: 320 }}
                            >
                                <Input maxLength={100} showCount />
                            </Form.Item>
                            <Form.Item
                                name="feedbackType"
                                label={gLang('feedback.typeLabel')}
                                rules={[{ required: true }]}
                                style={{ flex: 1, minWidth: 180 }}
                            >
                                <Select
                                    options={[
                                        {
                                            value: 'SUGGESTION',
                                            label: gLang('feedback.typeSuggestion'),
                                        },
                                        { value: 'BUG', label: gLang('feedback.typeBug') },
                                    ]}
                                />
                            </Form.Item>
                        </Space>
                        <Form.Item
                            name="content"
                            label={gLang('poll.admin.feedbackContent')}
                            rules={[{ required: true }]}
                        >
                            <Input.TextArea rows={6} autoSize={{ minRows: 5, maxRows: 12 }} />
                        </Form.Item>
                        <Form.Item
                            label={gLang('poll.admin.attachments')}
                            extra={gLang('poll.admin.attachmentsHint')}
                        >
                            <FeedbackAttachmentEditor
                                attachments={attachments}
                                onChange={setAttachments}
                                onUploadingChange={uploading => markUploading('main', uploading)}
                            />
                        </Form.Item>

                        <Space direction="vertical" style={{ width: '100%', marginBottom: 24 }}>
                            <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                                <div>
                                    <Typography.Text strong>
                                        {gLang('poll.admin.migrateComments')}
                                    </Typography.Text>
                                    <Typography.Text type="secondary">
                                        {' '}
                                        {gLang('poll.admin.selectedComments', {
                                            count: selectedCount,
                                        })}
                                    </Typography.Text>
                                </div>
                                <Space wrap>
                                    <Checkbox
                                        checked={
                                            comments.length > 0 &&
                                            comments.every(comment => comment.selected)
                                        }
                                        indeterminate={
                                            selectedCount > 0 && selectedCount < comments.length
                                        }
                                        onChange={event =>
                                            setComments(current =>
                                                current.map(comment => ({
                                                    ...comment,
                                                    selected: event.target.checked,
                                                }))
                                            )
                                        }
                                    >
                                        {gLang('poll.admin.selectAllComments')}
                                    </Checkbox>
                                    <Space size="small">
                                        <Typography.Text>
                                            {gLang('poll.admin.anonymizeAllComments')}
                                        </Typography.Text>
                                        <Switch checked={anonymizeAll} onChange={setAnonymizeAll} />
                                    </Space>
                                </Space>
                            </Space>
                            {comments.length === 0 ? (
                                <Typography.Text type="secondary">
                                    {gLang('poll.admin.noCommentsToMigrate')}
                                </Typography.Text>
                            ) : (
                                comments.map(comment => (
                                    <div
                                        key={comment.id}
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '28px minmax(0, 1fr)',
                                            gap: 8,
                                            padding: 10,
                                            border: '1px solid var(--ant-color-border-secondary)',
                                            borderRadius: 8,
                                            opacity: comment.selected ? 1 : 0.55,
                                        }}
                                    >
                                        <Checkbox
                                            checked={comment.selected}
                                            onChange={event =>
                                                patchComment(comment.id, {
                                                    selected: event.target.checked,
                                                })
                                            }
                                        />
                                        <Space
                                            direction="vertical"
                                            size="small"
                                            style={{ width: '100%' }}
                                        >
                                            <Space wrap style={{ justifyContent: 'space-between' }}>
                                                <Typography.Text type="secondary">
                                                    {comment.displayTitle}
                                                </Typography.Text>
                                                <Space size="small">
                                                    <Typography.Text>
                                                        {gLang('poll.admin.anonymousComment')}
                                                    </Typography.Text>
                                                    <Switch
                                                        size="small"
                                                        checked={anonymizeAll || comment.anonymous}
                                                        disabled={anonymizeAll || !comment.selected}
                                                        onChange={anonymous =>
                                                            patchComment(comment.id, { anonymous })
                                                        }
                                                    />
                                                </Space>
                                            </Space>
                                            <Input.TextArea
                                                value={comment.content}
                                                disabled={!comment.selected}
                                                autoSize={{ minRows: 2, maxRows: 8 }}
                                                onChange={event =>
                                                    patchComment(comment.id, {
                                                        content: event.target.value,
                                                    })
                                                }
                                            />
                                            <div>
                                                <Typography.Text
                                                    type="secondary"
                                                    style={{ display: 'block', marginBottom: 6 }}
                                                >
                                                    {gLang('poll.admin.commentAttachments')}
                                                </Typography.Text>
                                                <FeedbackAttachmentEditor
                                                    attachments={comment.attachments}
                                                    disabled={!comment.selected}
                                                    onChange={nextAttachments =>
                                                        patchComment(comment.id, {
                                                            attachments: nextAttachments,
                                                        })
                                                    }
                                                    onUploadingChange={uploading =>
                                                        markUploading(
                                                            `comment:${comment.id}`,
                                                            uploading
                                                        )
                                                    }
                                                />
                                            </div>
                                        </Space>
                                    </div>
                                ))
                            )}
                        </Space>

                        <Typography.Title level={5}>
                            {gLang('poll.admin.configurationTitle')}
                        </Typography.Title>
                        <PollConfigurationFields prefix={['poll']} />
                    </Form>
                </Spin>
            </ResponsiveModal>
        </>
    );
};

export default CreatePollFeedbackModal;
