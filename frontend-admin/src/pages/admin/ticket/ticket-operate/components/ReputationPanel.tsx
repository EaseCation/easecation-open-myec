import React, { useEffect, useState } from 'react';
import {
    App,
    Card,
    Tag,
    Button,
    Space,
    Input,
    InputNumber,
    Select,
    Tooltip,
    Typography,
    Divider,
    List,
    Spin,
} from 'antd';
import {
    CheckCircleOutlined,
    ExclamationCircleOutlined,
    StopOutlined,
    MinusCircleOutlined,
    HistoryOutlined,
    SafetyCertificateOutlined,
    DownOutlined,
    UpOutlined,
} from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { ReputationStatus } from '@ecuc/shared/types/ticket-reputation.types';
import { gLang } from '@common/language';

const { Text } = Typography;

interface ReputationPanelProps {
    ecid: string;
    ticketTid?: number;
    onReputationChange?: () => void;
    isMobile?: boolean;
}

interface ReputationInfo {
    score: number;
    status: ReputationStatus;
    statusText: string;
    canSubmit: boolean;
}

interface ReputationLog {
    id: number;
    delta: number;
    scoreBefore: number;
    scoreAfter: number;
    reason: string;
    source: string;
    createdAt: string;
}

const STATUS_CONFIG: Record<
    ReputationStatus,
    { color: string; icon: React.ReactNode; label: string }
> = {
    [ReputationStatus.Normal]: {
        color: 'green',
        icon: <CheckCircleOutlined />,
        label: gLang('admin.reputation.statusNormalShort'),
    },
    [ReputationStatus.Warning]: {
        color: 'orange',
        icon: <ExclamationCircleOutlined />,
        label: gLang('admin.reputation.statusWarningShort'),
    },
    [ReputationStatus.Restricted]: {
        color: 'red',
        icon: <StopOutlined />,
        label: gLang('admin.reputation.statusHighRisk'),
    },
};

// 工单违规扣分
const VIOLATION_PRESETS = [
    {
        label: gLang('admin.reputation.presetMaliciousLabel'),
        value: gLang('admin.reputation.presetMaliciousDesc'),
        score: 15,
    },
    {
        label: gLang('admin.reputation.presetDuplicateLabel'),
        value: gLang('admin.reputation.presetDuplicateDesc'),
        score: 10,
    },
    {
        label: gLang('admin.reputation.presetAbuseLabel'),
        value: gLang('admin.reputation.presetAbuseDesc'),
        score: 25,
    },
    {
        label: gLang('admin.reputation.presetSpamLabel'),
        value: gLang('admin.reputation.presetSpamDesc'),
        score: 20,
    },
    {
        label: gLang('admin.reputation.presetFakeLabel'),
        value: gLang('admin.reputation.presetFakeDesc'),
        score: 40,
    },
    {
        label: gLang('admin.reputation.presetPrivacyLabel'),
        value: gLang('admin.reputation.presetPrivacyDesc'),
        score: 40,
    },
    {
        label: gLang('admin.reputation.presetIllegalLabel'),
        value: gLang('admin.reputation.presetIllegalDesc'),
        score: 40,
    },
    {
        label: gLang('admin.reputation.presetAppealLabel'),
        value: gLang('admin.reputation.presetAppealDesc'),
        score: 10,
    },
];

// 处罚减免担保扣分
const GUARANTEE_PRESETS = [
    {
        label: gLang('admin.reputation.presetShortReduceLabel'),
        value: gLang('admin.reputation.presetShortReduceDesc'),
        score: 5,
    },
    {
        label: gLang('admin.reputation.presetNormalReduceLabel'),
        value: gLang('admin.reputation.presetNormalReduceDesc'),
        score: 10,
    },
    {
        label: gLang('admin.reputation.presetSeriousLabel'),
        value: gLang('admin.reputation.presetSeriousDesc'),
        score: 20,
    },
    {
        label: gLang('admin.reputation.presetCheatLabel'),
        value: gLang('admin.reputation.presetCheatDesc'),
        score: -1,
    },
    {
        label: gLang('admin.reputation.presetDisputeLabel'),
        value: gLang('admin.reputation.presetDisputeDesc'),
        score: 20,
    },
    {
        label: gLang('admin.reputation.presetEarlyLabel'),
        value: gLang('admin.reputation.presetEarlyDesc'),
        score: 10,
    },
    {
        label: gLang('admin.reputation.presetReoffendLabel'),
        value: gLang('admin.reputation.presetReoffendDesc'),
        score: -2,
    },
];

// 恢复
const RESTORE_PRESETS = [
    {
        label: gLang('admin.reputation.presetMistakeLabel'),
        value: gLang('admin.reputation.presetMistakeDesc'),
        score: 0,
    },
    {
        label: gLang('admin.reputation.presetSystemLabel'),
        value: gLang('admin.reputation.presetSystemDesc'),
        score: 0,
    },
];

export const ReputationPanel: React.FC<ReputationPanelProps> = ({
    ecid,
    ticketTid,
    onReputationChange,
    isMobile = false,
}) => {
    const [loading, setLoading] = useState(false);
    const [reputation, setReputation] = useState<ReputationInfo | null>(null);
    const [logs, setLogs] = useState<ReputationLog[]>([]);
    const [showLogs, setShowLogs] = useState(false);
    const [adjustMode, setAdjustMode] = useState<'deduct' | 'restore'>('deduct');
    const [scoreChange, setScoreChange] = useState<number>(10);
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [deductCategory, setDeductCategory] = useState<'violation' | 'guarantee'>('violation');
    const [expanded, setExpanded] = useState(false);
    const { message: messageApi } = App.useApp();

    const fetchReputation = async () => {
        if (!ecid) return;
        setLoading(true);
        try {
            const data = await fetchData<{
                EPF_code?: number;
                reputation?: ReputationInfo;
                logs?: ReputationLog[];
            }>({
                url: `/ticket-reputation/admin/player/${ecid}`,
                method: 'GET',
            });
            if (data.EPF_code === 200 && data.reputation) {
                setReputation({
                    score: data.reputation.score,
                    status: data.reputation.status,
                    statusText: data.reputation.statusText || '',
                    canSubmit: data.reputation.canSubmit ?? true,
                });
                setLogs(data.logs || []);
            }
        } catch {
            // reputation fetch is non-critical
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReputation();
    }, [ecid]);

    const handleAdjust = async () => {
        if (!reason.trim()) {
            messageApi.warning(gLang('admin.reputation.panelSelectOrFill'));
            return;
        }
        setSubmitting(true);
        try {
            let actualChange: number;
            if (adjustMode === 'restore') {
                actualChange = Math.abs(scoreChange);
            } else if (scoreChange === -1) {
                actualChange = reputation ? -reputation.score : -100;
            } else {
                actualChange = -Math.abs(scoreChange);
            }

            const data = await fetchData<{
                EPF_code?: number;
                message?: string;
                score?: number;
            }>({
                url: '/ticket-reputation/admin/adjust',
                method: 'POST',
                data: {
                    ecid,
                    scoreChange: actualChange,
                    actionType: adjustMode === 'deduct' ? 'ADMIN_DEDUCT' : 'ADMIN_ADD',
                    reason: reason,
                    tid: ticketTid,
                },
            });
            if (data.EPF_code === 200) {
                const score = data.score ?? 0;
                messageApi.success(
                    adjustMode === 'deduct'
                        ? gLang('admin.reputation.panelSuccessDeduct', { score })
                        : gLang('admin.reputation.panelSuccessRestore', { score })
                );
                setReason('');
                fetchReputation();
                onReputationChange?.();
            } else {
                messageApi.error(data.message || gLang('admin.reputation.panelFail'));
            }
        } catch {
            messageApi.error(gLang('admin.reputation.panelFail'));
        } finally {
            setSubmitting(false);
        }
    };

    if (loading && !reputation) {
        return (
            <Card size="small" bodyStyle={{ padding: '8px 12px' }}>
                <Spin size="small" />
            </Card>
        );
    }

    if (!reputation) {
        return null;
    }

    const config = STATUS_CONFIG[reputation.status];

    const getCurrentPresets = () => {
        if (adjustMode === 'restore') return RESTORE_PRESETS;
        return deductCategory === 'violation' ? VIOLATION_PRESETS : GUARANTEE_PRESETS;
    };

    const renderHeader = () => (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
            }}
        >
            <Space size="small">
                <SafetyCertificateOutlined />
                <Text strong style={{ fontSize: isMobile ? 12 : 13 }}>
                    {gLang('admin.reputation.panelScore')}
                </Text>
                <Tag color={config.color} style={{ margin: 0 }}>
                    {reputation.score}
                </Tag>
            </Space>
            <Space size="small">
                <Tooltip title={gLang('admin.reputation.panelLogs')}>
                    <Button
                        type="text"
                        size="small"
                        icon={<HistoryOutlined />}
                        onClick={e => {
                            e.stopPropagation();
                            setShowLogs(!showLogs);
                        }}
                    />
                </Tooltip>
                <Button
                    type="text"
                    size="small"
                    icon={expanded ? <UpOutlined /> : <DownOutlined />}
                    onClick={() => setExpanded(!expanded)}
                />
            </Space>
        </div>
    );

    return (
        <>
            <Card
                size="small"
                bodyStyle={{ padding: expanded ? '8px 12px' : '4px 12px' }}
                title={renderHeader()}
                styles={{ header: { padding: '4px 12px', minHeight: 'auto' } }}
                extra={null}
            >
                {expanded && (
                    <div style={{ marginTop: 8 }}>
                        <Space style={{ marginBottom: 8 }} size="small" wrap>
                            <Select
                                value={adjustMode}
                                onChange={v => {
                                    setAdjustMode(v);
                                    setReason('');
                                    setScoreChange(10);
                                }}
                                size="small"
                                style={{ width: 80 }}
                                options={[
                                    {
                                        label: gLang('admin.reputation.panelDeduct'),
                                        value: 'deduct',
                                    },
                                    {
                                        label: gLang('admin.reputation.panelRestore'),
                                        value: 'restore',
                                    },
                                ]}
                            />
                            {adjustMode === 'deduct' && (
                                <Select
                                    value={deductCategory}
                                    onChange={v => {
                                        setDeductCategory(v);
                                        setReason('');
                                    }}
                                    size="small"
                                    style={{ width: 100 }}
                                    options={[
                                        {
                                            label: gLang('admin.reputation.panelViolation'),
                                            value: 'violation',
                                        },
                                        {
                                            label: gLang('admin.reputation.panelGuarantee'),
                                            value: 'guarantee',
                                        },
                                    ]}
                                />
                            )}
                            <InputNumber
                                min={-1}
                                max={100}
                                value={scoreChange}
                                onChange={v => setScoreChange(v ?? 10)}
                                size="small"
                                style={{ width: 60 }}
                                disabled={scoreChange === -1 || scoreChange === -2}
                            />
                        </Space>

                        <Select
                            placeholder={gLang('admin.reputation.panelSelectReason')}
                            style={{ width: '100%', marginBottom: 8 }}
                            size="small"
                            value={reason || undefined}
                            onChange={v => {
                                setReason(v);
                                const preset = getCurrentPresets().find(r => r.value === v);
                                if (preset) {
                                    if (preset.score === -1) {
                                        setScoreChange(-1);
                                    } else if (preset.score === -2) {
                                        setScoreChange(-2);
                                    } else if (preset.score > 0) {
                                        setScoreChange(preset.score);
                                    } else {
                                        setScoreChange(0);
                                    }
                                }
                            }}
                            options={getCurrentPresets().map(r => ({
                                label: r.label,
                                value: r.value,
                            }))}
                            allowClear
                        />

                        <Input.TextArea
                            placeholder={gLang('admin.reputation.panelCustomReason')}
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            rows={2}
                            size="small"
                            style={{ marginBottom: 8 }}
                        />

                        <Button
                            type={adjustMode === 'deduct' ? 'primary' : 'default'}
                            danger={adjustMode === 'deduct'}
                            icon={
                                adjustMode === 'deduct' ? (
                                    <MinusCircleOutlined />
                                ) : (
                                    <CheckCircleOutlined />
                                )
                            }
                            onClick={handleAdjust}
                            loading={submitting}
                            block
                            size="small"
                        >
                            {adjustMode === 'deduct'
                                ? gLang('admin.reputation.panelConfirmDeduct')
                                : gLang('admin.reputation.panelConfirmRestore')}
                        </Button>
                    </div>
                )}

                {showLogs && (
                    <div style={{ marginTop: 8 }}>
                        <Divider style={{ margin: '4px 0' }} />
                        <List
                            size="small"
                            dataSource={logs.slice(0, 5)}
                            locale={{ emptyText: gLang('admin.reputation.panelNoRecords') }}
                            renderItem={log => (
                                <List.Item
                                    style={{ padding: '2px 0', fontSize: 'var(--ec-font-xs)' }}
                                >
                                    <Space size="small">
                                        <Tag
                                            color={log.delta > 0 ? 'green' : 'red'}
                                            style={{ margin: 0, fontSize: 'var(--ec-font-xs)' }}
                                        >
                                            {log.delta > 0 ? '+' : ''}
                                            {log.delta}
                                        </Tag>
                                        <Text
                                            ellipsis
                                            style={{
                                                maxWidth: isMobile ? 150 : 200,
                                                fontSize: 'var(--ec-font-xs)',
                                            }}
                                        >
                                            {log.reason}
                                        </Text>
                                    </Space>
                                </List.Item>
                            )}
                        />
                    </div>
                )}
            </Card>
        </>
    );
};

export default ReputationPanel;
