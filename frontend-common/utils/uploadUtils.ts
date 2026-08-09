import { App, Upload } from 'antd';
import type { UploadProps } from 'antd';

import type { UploadRequestOption } from 'rc-upload/lib/interface';
import { gLang } from '../language';
import { convertUTCToFormat } from '../components/TimeConverter';
import { getGlobalMessageApi } from './messageApiHolder';
import { fetchData } from '../axiosConfig';

export interface UploadProgressState {
    fileName: string;
    percent: number;
}

export const useUploadProps = (
    maxCount: number,
    uploadedFiles: string[],
    setUploadedFiles: (newFileName: string[]) => void,
    setIsUploading?: (uploading: boolean) => void,
    setUploadProgress?: (progress: UploadProgressState | null) => void
) => {
    const { message: messageApi } = App.useApp();

    const uploadProps = getUploadProps(
        maxCount,
        uploadedFiles,
        setUploadedFiles,
        messageApi,
        setIsUploading,
        setUploadProgress
    );

    return { uploadProps };
};

export const getUploadProps = (
    maxCount: number,
    uploadedFiles: string[],
    setUploadedFiles: (newFileName: string[]) => void,
    messageApi: any,
    setIsUploading?: (uploading: boolean) => void,
    setUploadProgress?: (progress: UploadProgressState | null) => void
): UploadProps => ({
    name: 'file',
    maxCount: maxCount,
    // Keep the picker aligned with the backend extension allowlist.
    accept: '.mp4,.mov,.webm,.jpg,.jpeg,.png,.gif,.bmp,.webp,.svg,.pdf,.txt,.md,.log,.csv,.zip',
    customRequest: (options: UploadRequestOption<any>) => {
        const { onSuccess, onProgress, file } = options;
        // 文件已在 beforeUpload 中完成上传，这里只同步 Ant Design 的展示状态。
        setTimeout(() => {
            if (onProgress) {
                onProgress({ percent: 100 });
            }
            if (onSuccess) {
                onSuccess('ok', file);
            }
        }, 0);
    },
    beforeUpload: async file => {
        // 检查文件类型
        const allowedExtensions = [
            '.mp4',
            '.mov',
            '.webm',
            '.jpg',
            '.jpeg',
            '.png',
            '.gif',
            '.bmp',
            '.webp',
            '.svg',
            '.pdf',
            '.txt',
            '.md',
            '.log',
            '.csv',
            '.zip',
        ];
        const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (!allowedExtensions.includes(fileExtension)) {
            messageApi.error(gLang('files.unsupportedFormat'));
            return Upload.LIST_IGNORE;
        }

        // 检查文件名是否包含#符号
        if (file.name.includes('#')) {
            messageApi.error(gLang('files.noHashSymbol'));
            return Upload.LIST_IGNORE;
        }

        // 设置上传状态为true
        if (setIsUploading) {
            setIsUploading(true);
        }
        setUploadProgress?.({ fileName: file.name, percent: 0 });

        // 显示上传中的消息，不自动关闭
        const loadingKey = `uploading_${file.name}`;
        messageApi.loading({
            content: gLang('files.uploading', { name: file.name }),
            key: loadingKey,
            duration: 0,
        });

        // 检测是否已经上传了超过 maxCount 个文件
        if (uploadedFiles.length >= maxCount) {
            messageApi.error({
                content: gLang('files.limitExceeded'),
                key: loadingKey,
            });
            // 设置上传状态为false
            if (setIsUploading) {
                setIsUploading(false);
            }
            setUploadProgress?.(null);
            return Upload.LIST_IGNORE;
        }
        const fileNameNew = fileNameModifier(file.name);
        const objectKey = await beforeUpload(
            file,
            fileNameNew,
            messageApi,
            loadingKey,
            setUploadProgress
        );

        // 设置上传状态为false
        if (setIsUploading) {
            setIsUploading(false);
        }
        setUploadProgress?.(null);

        if (objectKey) {
            setUploadedFiles([...uploadedFiles, objectKey]);
            return true;
        } else {
            // 阻止文件上传
            return Upload.LIST_IGNORE;
        }
    },
    onRemove: file => {
        // 清空所有 uploadedFiles 数据
        const files = uploadedFiles.filter(uploadFile => {
            const underscoreIndex = uploadFile.indexOf('_');
            const fileNameAfterUnderscore = uploadFile.substring(underscoreIndex + 1);
            // 如果有任意一个fileList元素的name相等就保存 否则移除
            return fileNameAfterUnderscore !== file.name;
        });
        setUploadedFiles(files);
    },
});

interface UploadUrlResponse {
    objectKey: string;
    uploadUrl: string;
    method: 'PUT';
    headers?: Record<string, string>;
}

interface SignedUrlResponse {
    url: string;
}

async function requestUploadUrl(file: File, newFileName: string): Promise<UploadUrlResponse> {
    return fetchData<UploadUrlResponse>({
        url: '/callback/oss/upload-url',
        method: 'POST',
        data: {
            fileName: newFileName,
            contentType: file.type || 'application/octet-stream',
            contentLength: file.size,
        },
        silentError: true,
    });
}

function uploadWithSignedUrl(
    file: File,
    upload: UploadUrlResponse,
    messageApi?: any,
    loadingKey?: string,
    setUploadProgress?: (progress: UploadProgressState | null) => void
): Promise<void> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(upload.method || 'PUT', upload.uploadUrl, true);

        Object.entries(upload.headers || {}).forEach(([key, value]) => {
            xhr.setRequestHeader(key, value);
        });

        xhr.upload.onprogress = event => {
            if (!event.lengthComputable) return;
            const percent = Math.round((event.loaded / event.total) * 100);
            setUploadProgress?.({ fileName: file.name, percent });
            if (loadingKey) {
                messageApi.loading({
                    content: gLang('files.uploadingProgress', {
                        name: file.name,
                        percent,
                    }),
                    key: loadingKey,
                    duration: 0,
                });
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                resolve();
                return;
            }
            reject(new Error(`Upload failed with status ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error('Upload request failed'));
        xhr.send(file);
    });
}

// 修改 beforeUpload 的导出签名，messageApi 设为可选，兼容旧用法
export const beforeUpload = async (
    file: File,
    newFileName: string,
    messageApi?: any,
    loadingKey?: string,
    setUploadProgress?: (progress: UploadProgressState | null) => void
): Promise<string | null> => {
    const notifier = messageApi ?? getGlobalMessageApi();
    if (!notifier) return null;
    const isSizeValid = file.size / 1024 / 1024 < 100; // 限制为 100MB
    if (!isSizeValid) {
        notifier.error(gLang('files.moreThan100MB'));
        return null;
    }

    try {
        const uploadUrl = await requestUploadUrl(file, newFileName);
        await uploadWithSignedUrl(file, uploadUrl, notifier, loadingKey, setUploadProgress);

        if (loadingKey) {
            notifier.success({
                content: `${file.name} ${gLang('files.success')}`,
                key: loadingKey,
                duration: 2,
            });
        } else {
            notifier.success(`${file.name} ${gLang('files.success')}`);
        }
        return uploadUrl.objectKey;
    } catch {
        if (loadingKey) {
            notifier.error({
                content: `${file.name} ${gLang('files.failed')}`,
                key: loadingKey,
                duration: 3,
            });
        } else {
            notifier.error(`${file.name} ${gLang('files.failed')}`);
        }
        return null;
    }
};

const fileNameModifier = (originalName: string) => {
    const currentDate = new Date();
    const formattedTime = convertUTCToFormat(currentDate, 'YYYYMMDDHHmmss');
    const newFileName = `${formattedTime}_${originalName}`;
    return newFileName;
};

export async function generateTemporaryUrl(fileUrl: string): Promise<string> {
    const response = await fetchData<SignedUrlResponse>({
        url: '/callback/oss/signed-url',
        method: 'GET',
        data: { url: fileUrl },
        silentError: true,
    });
    return response.url;
}
