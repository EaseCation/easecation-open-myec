import React from 'react';
import Progress from 'antd/es/progress';
import Tag from 'antd/es/tag';
import Typography from 'antd/es/typography';
import { gLang } from '@common/language';
import type { UploadProgressState } from '@common/utils/uploadUtils';

interface AttachmentUploadStatusProps {
    uploadedFiles: string[];
    uploadProgress: UploadProgressState | null;
    onRemove: (file: string) => void;
}

const displayFileName = (file: string) =>
    file
        .split('/')
        .pop()
        ?.replace(/^\d{14}_/, '') || file;

const AttachmentUploadStatus: React.FC<AttachmentUploadStatusProps> = ({
    uploadedFiles,
    uploadProgress,
    onRemove,
}) => {
    if (!uploadProgress && uploadedFiles.length === 0) return null;

    return (
        <div
            style={{
                width: '100%',
                marginTop: 'var(--ec-space-2)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--ec-space-2)',
            }}
        >
            {uploadProgress && (
                <div>
                    <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                        {gLang('files.uploading', { name: uploadProgress.fileName })}
                    </Typography.Text>
                    <Progress
                        percent={uploadProgress.percent}
                        size="small"
                        status="active"
                        showInfo
                    />
                </div>
            )}
            {uploadedFiles.length > 0 && (
                <div>
                    <Typography.Text type="secondary" style={{ fontSize: 'var(--ec-font-xs)' }}>
                        {gLang('files.uploadedAttachments', { count: uploadedFiles.length })}
                    </Typography.Text>
                    <div
                        style={{
                            marginTop: 'var(--ec-space-1)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 'var(--ec-space-1)',
                        }}
                    >
                        {uploadedFiles.map(file => {
                            const fileName = displayFileName(file);
                            return (
                                <Tag
                                    key={file}
                                    closable
                                    title={fileName}
                                    style={{
                                        maxWidth: '100%',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                    onClose={event => {
                                        event.preventDefault();
                                        onRemove(file);
                                    }}
                                >
                                    {fileName}
                                </Tag>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AttachmentUploadStatus;
