import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Space, Tag, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import AttachmentPreview from '@common/components/AttachmentPreview';
import { gLang } from '@common/language';
import { useUploadProps } from '@common/utils/uploadUtils';

interface FeedbackAttachmentEditorProps {
    attachments: string[];
    onChange: (attachments: string[]) => void;
    disabled?: boolean;
    maxCount?: number;
    onUploadingChange?: (uploading: boolean) => void;
}

const displayName = (attachment: string): string => {
    const fileName = attachment.substring(attachment.lastIndexOf('/') + 1) || attachment;
    return fileName.replace(/^\d{14}_/, '');
};

const FeedbackAttachmentEditor: React.FC<FeedbackAttachmentEditorProps> = ({
    attachments,
    onChange,
    disabled = false,
    maxCount = 10,
    onUploadingChange,
}) => {
    const normalized = useMemo(
        () => [...new Set(attachments.map(item => item.trim()).filter(Boolean))].slice(0, maxCount),
        [attachments, maxCount]
    );
    const attachmentsRef = useRef(normalized);
    const activeUploadsRef = useRef(0);
    const [isUploading, setIsUploading] = useState(false);

    useEffect(() => {
        attachmentsRef.current = normalized;
    }, [normalized]);

    const emitChange = (next: string[]) => {
        const sanitized = [...new Set(next.map(item => item.trim()).filter(Boolean))].slice(
            0,
            maxCount
        );
        attachmentsRef.current = sanitized;
        onChange(sanitized);
    };

    const { uploadProps } = useUploadProps(
        maxCount,
        normalized,
        next => emitChange([...attachmentsRef.current, ...next]),
        uploading => {
            activeUploadsRef.current = Math.max(0, activeUploadsRef.current + (uploading ? 1 : -1));
            const hasActiveUploads = activeUploadsRef.current > 0;
            setIsUploading(hasActiveUploads);
            onUploadingChange?.(hasActiveUploads);
        }
    );

    return (
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
            {normalized.length > 0 && <AttachmentPreview attachments={normalized} thumbSize={64} />}
            {normalized.length > 0 && (
                <Space wrap size={[4, 4]}>
                    {normalized.map(attachment => (
                        <Tag
                            key={attachment}
                            closable={!disabled}
                            title={attachment}
                            onClose={event => {
                                event.preventDefault();
                                emitChange(normalized.filter(item => item !== attachment));
                            }}
                        >
                            {displayName(attachment)}
                        </Tag>
                    ))}
                </Space>
            )}
            <Upload {...uploadProps} showUploadList={false} disabled={disabled || isUploading}>
                <Button
                    icon={<UploadOutlined />}
                    loading={isUploading}
                    disabled={disabled || isUploading || normalized.length >= maxCount}
                >
                    {gLang('feedback.uploadAttachments')} ({normalized.length}/{maxCount})
                </Button>
            </Upload>
        </Space>
    );
};

export default FeedbackAttachmentEditor;
