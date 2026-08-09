import React from 'react';
import { Button } from 'antd';
import useDarkMode from '@common/hooks/useDarkMode';
import { gLang } from '@common/language';
import MarkdownRenderer from '../../../components/MarkdownRenderer';
import { ResponsiveModal } from '@common/components/Overlay';

type PublicMaterialSubmissionNoticeModalProps = {
    open: boolean;
    onClose: () => void;
};

const jLang = (path: string) => gLang(`judgement.consent.${path}`);

const PublicMaterialSubmissionNoticeModal: React.FC<PublicMaterialSubmissionNoticeModalProps> = ({
    open,
    onClose,
}) => {
    const isDarkMode = useDarkMode();

    return (
        <ResponsiveModal
            size="standard"
            title={jLang('publicMaterialNoticeTitle')}
            open={open}
            onCancel={onClose}
            footer={
                <Button type="primary" onClick={onClose}>
                    {gLang('common.close')}
                </Button>
            }
        >
            <MarkdownRenderer
                content={jLang('publicMaterialNoticeMarkdown')}
                isDarkMode={isDarkMode}
            />
        </ResponsiveModal>
    );
};

export default PublicMaterialSubmissionNoticeModal;
