import React from 'react';
import { Tag, Tooltip } from 'antd';
import {
    CheckCircleOutlined,
    ExclamationCircleOutlined,
    StopOutlined,
} from '@ant-design/icons';
import { ReputationStatus } from '@ecuc/shared/types/ticket-reputation.types';
import { gLang } from '@common/language';

interface ReputationBadgeProps {
    score: number;
    status: ReputationStatus;
    showScore?: boolean;
    size?: 'small' | 'default';
}

const STATUS_CONFIG: Record<
    ReputationStatus,
    { color: string; icon: React.ReactNode; labelKey: string }
> = {
    [ReputationStatus.Normal]: {
        color: 'green',
        icon: <CheckCircleOutlined />,
        labelKey: 'admin.reputation.statusNormal',
    },
    [ReputationStatus.Warning]: {
        color: 'orange',
        icon: <ExclamationCircleOutlined />,
        labelKey: 'admin.reputation.statusWarning',
    },
    [ReputationStatus.Restricted]: {
        color: 'red',
        icon: <StopOutlined />,
        labelKey: 'admin.reputation.statusRestricted',
    },
};

const ReputationBadge: React.FC<ReputationBadgeProps> = ({
    score,
    status,
    showScore = true,
    size = 'default',
}) => {
    const config = STATUS_CONFIG[status];

    return (
        <Tooltip title={gLang('admin.reputation.badgeTooltip', { score: String(score) })}>
            <Tag
                color={config.color}
                icon={config.icon}
                style={{
                    fontSize: size === 'small' ? 12 : 14,
                    padding: size === 'small' ? '0 4px' : '0 8px',
                }}
            >
                {gLang(config.labelKey)}
                {showScore && ` (${score})`}
            </Tag>
        </Tooltip>
    );
};

export default ReputationBadge;
