// E点申请工单组件

import React, { useState } from 'react';
import { Button, Form, Input, Typography, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import { submitData } from '../../../../axiosConfig';
import { useUploadProps } from '@common/utils/uploadUtils';
import MonthlyLinkFormItem from './MonthlyLinkFormItem';
import { ResponsiveModal } from '@common/components/Overlay';

const { Paragraph } = Typography;

interface MonthlyReviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    ECID: string;
    platform?: string; // 平台代码
}

const MonthlyReviewTicket: React.FC<MonthlyReviewModalProps> = ({
    isOpen,
    onClose,
    ECID,
    platform,
}) => {
    const [isFormDisabled, setIsFormDisabled] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [form] = Form.useForm();

    const { uploadProps } = useUploadProps(10, uploadedFiles, setUploadedFiles, setIsUploading);

    return (
        <>
            <ResponsiveModal
                size="standard"
                title={gLang('mediaList.monthlyTitle')}
                open={isOpen}
                onCancel={onClose}
                onOk={() => form.submit()}
                okText={gLang('mediaList.applySubmit')}
                cancelText={gLang('cancel')}
                confirmLoading={isFormDisabled}
                okButtonProps={{ disabled: isUploading }}
            >
                <Typography>
                    <Paragraph>{gLang('mediaList.monthlyIntro')}</Paragraph>
                </Typography>
                <Form
                    form={form}
                    name="monthly"
                    initialValues={{ remember: true, ecid: ECID }}
                    preserve={false}
                    onFinish={values =>
                        submitData({
                            data: {
                                files: uploadedFiles,
                                link: values.link,
                                ecid: values.ecid,
                            },
                            url: '/ticket/media/monthly',
                            redirectTo: '/media',
                            successMessage: 'mediaList.submitSuccess',
                            method: 'POST',
                            setIsFormDisabled: setIsFormDisabled,
                            setIsModalOpen: onClose,
                        })
                    }
                    autoComplete="off"
                    disabled={isFormDisabled}
                >
                    <Form.Item
                        label={gLang('mediaList.applyEcid')}
                        name="ecid"
                        initialValue={ECID}
                        extra={gLang('mediaList.monthlyEcidIntro')}
                        rules={[
                            {
                                required: true,
                                message: gLang('required'),
                            },
                        ]}
                    >
                        <Input defaultValue={ECID} readOnly />
                    </Form.Item>
                    <Form.Item
                        label={gLang('mediaList.monthlyFiles')}
                        extra={gLang('mediaList.monthlyFilesIntro')}
                        name="files"
                        rules={[
                            {
                                required: true,
                                message: gLang('required'),
                            },
                        ]}
                        valuePropName="fileList"
                        getValueFromEvent={e => (Array.isArray(e) ? e : e?.fileList || [])}
                    >
                        <Upload {...uploadProps}>
                            <Button
                                icon={<UploadOutlined />}
                                loading={isUploading}
                                disabled={isUploading}
                            >
                                {isUploading ? gLang('files.uploadingText') : gLang('files.btn')}
                            </Button>
                        </Upload>
                    </Form.Item>
                    <MonthlyLinkFormItem name="link" platform={platform} />
                </Form>
            </ResponsiveModal>
        </>
    );
};

export default MonthlyReviewTicket;
