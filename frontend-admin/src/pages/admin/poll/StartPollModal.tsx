import React, { CSSProperties } from 'react';
import { Button, Space, Typography } from 'antd';
import { CopyOutlined, LinkOutlined } from '@ant-design/icons';
import { gLang } from '@common/language';
import { ResponsiveModal } from '@common/components/Overlay';

interface StartPollModalProps {
    open: boolean;
    onClose: () => void;
    onCurrentFeedback: () => void;
    onNewFeedback: () => void;
}

/** 选项卡片按钮：左对齐，避免 antd Button 默认居中导致内容错位 */
const optionButtonStyle: CSSProperties = {
    height: 'auto',
    padding: 16,
    textAlign: 'left',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
};

const StartPollModal: React.FC<StartPollModalProps> = ({
    open,
    onClose,
    onCurrentFeedback,
    onNewFeedback,
}) => (
    <ResponsiveModal
        size="compact"
        open={open}
        title={gLang('poll.admin.startPoll')}
        onCancel={onClose}
        footer={null}
    >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Button
                type="primary"
                icon={<LinkOutlined />}
                style={optionButtonStyle}
                onClick={onCurrentFeedback}
                block
            >
                <Space direction="vertical" size={2} align="start" style={{ flex: 1, minWidth: 0 }}>
                    <Typography.Text strong style={{ color: 'inherit' }}>
                        {gLang('poll.admin.enableCurrentFeedback')}
                    </Typography.Text>
                    <Typography.Text
                        style={{ color: 'inherit', opacity: 0.85, whiteSpace: 'normal' }}
                    >
                        {gLang('poll.admin.enableCurrentFeedbackHint')}
                    </Typography.Text>
                </Space>
            </Button>
            <Button icon={<CopyOutlined />} style={optionButtonStyle} onClick={onNewFeedback} block>
                <Space direction="vertical" size={2} align="start" style={{ flex: 1, minWidth: 0 }}>
                    <Typography.Text strong>
                        {gLang('poll.admin.enableNewFeedback')}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ whiteSpace: 'normal' }}>
                        {gLang('poll.admin.enableNewFeedbackHint')}
                    </Typography.Text>
                </Space>
            </Button>
        </Space>
    </ResponsiveModal>
);

export default StartPollModal;
