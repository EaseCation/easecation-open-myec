// 反馈回复组件 - 包含回复表单和相关功能

import React, { useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import Form from 'antd/es/form';
import Button from 'antd/es/button';
import Upload from 'antd/es/upload';
import { SendOutlined, UploadOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import { Ticket, TicketStatus } from '@ecuc/shared/types/ticket.types';
import { useTheme } from '@common/contexts/ThemeContext';
import { useUploadProps } from '@common/utils/uploadUtils';
import MarkdownEditor from '@common/components/MarkdownEditor/MarkdownEditor';
import { buildEnterMotionStyle } from '@common/utils/motion';
import AttachmentUploadStatus from './AttachmentUploadStatus';

interface FeedbackReplyProps {
    ticket: Ticket;
    onReply: (values: any, parent_detail_id?: number) => void;
    onCancelReply: () => void;
    replyingToDetailId: number | null;
    isFormDisabled: boolean;
    animationDelay: number;
    cardIndex: React.MutableRefObject<number>;
    mainPost: any;
    replies: any[];
    formWidth?: string;
    formLeft?: number;
    placeholder?: string;
    submitLabel?: string;
    composerExtra?: React.ReactNode;
    validateBeforeSubmit?: (values: any, parent_detail_id?: number) => boolean;
    detailsRequired?: boolean;
    hideAttachments?: boolean;
    hideDetails?: boolean;
    /** fixed：悬浮底栏；inline：文档流内嵌，不遮挡上方内容 */
    composerLayout?: 'fixed' | 'inline';
    /** 外层已展示回复对象提示时隐藏表单内重复条 */
    hideReplyTargetLabel?: boolean;
}

const FeedbackReply: React.FC<FeedbackReplyProps> = ({
    ticket,
    onReply,
    onCancelReply,
    replyingToDetailId,
    isFormDisabled,
    animationDelay,
    cardIndex,
    mainPost,
    replies,
    placeholder,
    submitLabel,
    composerExtra,
    validateBeforeSubmit,
    detailsRequired = true,
    hideAttachments = false,
    hideDetails = false,
    composerLayout = 'fixed',
    hideReplyTargetLabel,
}) => {
    const { getThemeColor } = useTheme();
    const isInlineComposer = composerLayout === 'inline';
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<{
        fileName: string;
        percent: number;
    } | null>(null);
    const [formWidth, setFormWidth] = useState<string>('100%');
    const [formLeft, setFormLeft] = useState<number>(0);
    const replyFormRef = useRef<HTMLDivElement>(null);
    /** 文档流内锚点：Portal 后仍用于对齐评论区宽度与水平位置 */
    const anchorRef = useRef<HTMLDivElement>(null);
    const [form] = Form.useForm();

    const { uploadProps } = useUploadProps(
        10,
        uploadedFiles,
        setUploadedFiles,
        setIsUploading,
        setUploadProgress
    );

    const canReply = ticket.status !== TicketStatus.Accept && ticket.status !== TicketStatus.Reject;

    const handleCancelReply = () => {
        onCancelReply();
        form.resetFields(['details']);
    };

    const handleSubmit = (values: any) => {
        const submitValues = { ...values, files: uploadedFiles };
        const parentDetailId = replyingToDetailId || undefined;
        if (validateBeforeSubmit && !validateBeforeSubmit(submitValues, parentDetailId)) {
            return;
        }
        onReply(submitValues, parentDetailId);
        setUploadedFiles([]);
        form.resetFields();
    };

    // 动态计算回复框的位置，确保与评论区对齐（仅 fixed 模式）
    useLayoutEffect(() => {
        if (isInlineComposer) return;

        const updateFormPosition = () => {
            let commentContainer = anchorRef.current;

            while (commentContainer && !commentContainer.querySelector('.ant-card')) {
                commentContainer = commentContainer.parentElement as HTMLDivElement | null;
            }

            if (commentContainer) {
                const rect = commentContainer.getBoundingClientRect();
                setFormWidth(`${rect.width}px`);
                setFormLeft(rect.left);
            }
        };

        updateFormPosition();
        const timer = window.setTimeout(updateFormPosition, 100);

        window.addEventListener('resize', updateFormPosition);
        window.addEventListener('scroll', updateFormPosition, true);

        const resizeObserver =
            typeof ResizeObserver !== 'undefined' && anchorRef.current?.parentElement
                ? new ResizeObserver(updateFormPosition)
                : null;
        if (resizeObserver && anchorRef.current?.parentElement) {
            resizeObserver.observe(anchorRef.current.parentElement);
        }

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('resize', updateFormPosition);
            window.removeEventListener('scroll', updateFormPosition, true);
            resizeObserver?.disconnect();
        };
    }, [isInlineComposer]);

    const borderColor = getThemeColor({ light: '#f0f0f0', dark: '#303030' });
    const surfaceColor = getThemeColor({ light: '#ffffff', dark: '#141414' });
    const mutedTextColor = getThemeColor({ light: '#666', dark: '#999' });

    const replyTargetLabel =
        replyingToDetailId != null
            ? (() => {
                  const repliedComment = [...(mainPost ? [mainPost] : []), ...replies].find(
                      d => d.id === replyingToDetailId
                  );
                  if (!repliedComment) return null;
                  return (
                      gLang('feedback.replyToUser').replace(
                          '{user}',
                          repliedComment.displayTitle || ''
                      ) + ' '
                  );
              })()
            : null;

    const composerPanel = (
        <div
            ref={replyFormRef}
            className={isInlineComposer ? 'ec-feedback-reply-composer-panel' : undefined}
            style={{
                borderRadius: 8,
                border: `1px solid ${borderColor}`,
                padding: '8px',
                background: surfaceColor,
                width: '100%',
                boxShadow: isInlineComposer ? 'none' : '0 0 10px rgba(0, 0, 0, 0.1)',
                ...buildEnterMotionStyle(cardIndex.current++, {
                    staggerVar: `${Math.round(animationDelay * 1000)}ms`,
                }),
            }}
        >
            {replyTargetLabel && !hideReplyTargetLabel && (
                <div
                    style={{
                        marginBottom: 8,
                        fontSize: 'var(--ec-font-xs)',
                        color: mutedTextColor,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <div>
                        {replyTargetLabel}
                        <Button
                            type="link"
                            size="small"
                            style={{
                                padding: 0,
                                height: 'auto',
                                verticalAlign: 'baseline',
                                fontSize: 'var(--ec-font-xs)',
                            }}
                            onClick={handleCancelReply}
                        >
                            {gLang('feedback.cancelReply')}
                        </Button>
                    </div>
                </div>
            )}
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
                autoComplete="off"
                disabled={isFormDisabled}
            >
                <div style={{ position: 'relative' }}>
                    {composerExtra}
                    {!hideDetails && (
                        <Form.Item
                            name="details"
                            style={{ marginBottom: 8 }}
                            rules={
                                detailsRequired
                                    ? [
                                          {
                                              required: true,
                                              message: gLang('required'),
                                          },
                                      ]
                                    : undefined
                            }
                        >
                            <MarkdownEditor
                                placeholder={placeholder || gLang('feedback.additionIntro')}
                                maxLength={2000}
                                minRows={isInlineComposer ? 2 : 3}
                                maxRows={isInlineComposer ? 4 : 5}
                                style={{ marginBottom: 0 }}
                            />
                        </Form.Item>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                        <Button
                            type="primary"
                            htmlType="submit"
                            disabled={isUploading || isFormDisabled}
                            size="small"
                            icon={<SendOutlined />}
                            style={{
                                height: 32,
                                padding: '0 16px',
                                marginRight: 8,
                            }}
                        >
                            {submitLabel || gLang('feedback.sendReply')}
                        </Button>
                        {!hideAttachments && (
                            <Form.Item
                                name="files"
                                valuePropName="fileList"
                                getValueFromEvent={e => (Array.isArray(e) ? e : e?.fileList || [])}
                                noStyle
                                style={{ marginLeft: 8 }}
                            >
                                <Upload {...uploadProps} showUploadList={false}>
                                    <Button
                                        icon={<UploadOutlined />}
                                        size="small"
                                        loading={isUploading}
                                        disabled={isUploading}
                                        style={{ height: 32 }}
                                    >
                                        {gLang('feedback.attachment')}
                                    </Button>
                                </Upload>
                            </Form.Item>
                        )}
                    </div>
                    {!hideAttachments && (
                        <AttachmentUploadStatus
                            uploadedFiles={uploadedFiles}
                            uploadProgress={uploadProgress}
                            onRemove={file =>
                                setUploadedFiles(currentFiles =>
                                    currentFiles.filter(currentFile => currentFile !== file)
                                )
                            }
                        />
                    )}
                </div>
            </Form>
        </div>
    );

    if (!canReply) {
        return (
            <div
                style={{
                    borderRadius: 8,
                    border: `1px solid ${borderColor}`,
                    padding: '8px',
                    background: surfaceColor,
                    ...buildEnterMotionStyle(cardIndex.current++, {
                        staggerVar: `${Math.round(animationDelay * 1000)}ms`,
                    }),
                }}
            >
                <div
                    style={{
                        textAlign: 'center',
                        color: getThemeColor({ light: '#999', dark: '#666' }),
                    }}
                >
                    {ticket.status === TicketStatus.Accept
                        ? gLang('feedback.completedCannotReply')
                        : gLang('feedback.rejectedCannotReply')}
                </div>
            </div>
        );
    }

    if (isInlineComposer) {
        return <div className="ec-feedback-reply-composer is-inline">{composerPanel}</div>;
    }

    // 悬浮底栏：Portal 到 body，避免路由入场 transform 创建 containing block 导致错位
    const floatingComposer =
        typeof document !== 'undefined'
            ? createPortal(
                  <div
                      className="ec-feedback-reply-composer is-fixed"
                      style={{
                          position: 'fixed',
                          bottom: 20,
                          left: formLeft,
                          zIndex: 'var(--ec-z-sticky)',
                          width: formWidth,
                          padding: 0,
                          pointerEvents: 'auto',
                      }}
                  >
                      {composerPanel}
                  </div>,
                  document.body
              )
            : null;

    return (
        <>
            <div
                ref={anchorRef}
                className="ec-feedback-reply-composer-anchor"
                aria-hidden
                style={{ height: 0, width: '100%', overflow: 'visible', pointerEvents: 'none' }}
            />
            {floatingComposer}
        </>
    );
};

export default FeedbackReply;
