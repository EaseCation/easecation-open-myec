import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Checkbox, Form, Space, Tag, Typography } from 'antd';
import {
    AuditOutlined,
    CheckCircleFilled,
    DownOutlined,
    ClockCircleOutlined,
    ExclamationCircleFilled,
    InfoCircleOutlined,
    UpOutlined,
} from '@ant-design/icons';
import TextArea from 'antd/es/input/TextArea';
import { submitData } from '@common/axiosConfig';
import { AttachmentPreview } from '@common/components/AttachmentPreview';
import { Ticket, TicketStatus, TicketType } from '@ecuc/shared/types/ticket.types';
import './TicketAdmissionCard.css';

interface TicketAdmissionCardProps {
    ticket: Ticket;
    onRefresh: () => Promise<void> | void;
}

const DEFAULT_PROMPT =
    '客服已为你保留一次主动认错与补充说明的机会。请你确认本次申诉中是否存在表达不完整、断章取义、遗漏关键事实或证据理解偏差，并写明你理解的问题、后续承诺与希望客服如何继续处理。提交后内容将作为本工单处理依据；如后续进入公开裁议，相关材料会在匿名处理后作为裁议参考。';

const CLOSED_STATUSES = [
    TicketStatus.AutoAccept,
    TicketStatus.AutoReject,
    TicketStatus.Reject,
    TicketStatus.Accept,
    TicketStatus.UserCancel,
];

export const TicketAdmissionCard: React.FC<TicketAdmissionCardProps> = ({ ticket, onRefresh }) => {
    const [form] = Form.useForm();
    const [submitting, setSubmitting] = useState(false);
    const [expanded, setExpanded] = useState(
        Boolean(ticket.admission?.requested || ticket.admission?.confirmedAt)
    );
    const isClosed = CLOSED_STATUSES.includes(ticket.status);
    const admission = ticket.admission;
    const status = useMemo(() => {
        if (admission?.confirmedAt) return { color: 'success', label: '玩家已提交' };
        if (admission?.requested) return { color: 'warning', label: '等待玩家确认' };
        return null;
    }, [admission]);

    useEffect(() => {
        setExpanded(Boolean(ticket.admission?.requested || ticket.admission?.confirmedAt));
    }, [ticket.tid]);

    if (ticket.type !== TicketType.Argument) return null;

    const renderHeader = () => (
        <div className="ticket-admission-card__header">
            <span className="ticket-admission-card__title">
                <AuditOutlined className="ticket-admission-card__title-icon" aria-hidden="true" />
                <span>认错确认</span>
                {status && <Tag color={status.color}>{status.label}</Tag>}
            </span>
            <Button
                type="text"
                size="small"
                icon={expanded ? <UpOutlined /> : <DownOutlined />}
                aria-label={expanded ? '收起认错确认' : '展开认错确认'}
                aria-expanded={expanded}
                onClick={() => setExpanded(value => !value)}
            />
        </div>
    );

    return (
        <Card
            className="ticket-admission-card"
            title={renderHeader()}
            extra={null}
            size="small"
            styles={{
                header: { padding: '4px 12px', minHeight: 'auto' },
                body: { padding: expanded ? '12px' : '4px 12px' },
            }}
        >
            {expanded && (
                <Space direction="vertical" size={16} className="ticket-admission-card__content">
                    <div className="ticket-admission-card__intro">
                        <InfoCircleOutlined className="ticket-admission-card__intro-icon" />
                        <div>
                            <Typography.Text strong>使用场景</Typography.Text>
                            <Typography.Text type="secondary">
                                适用于申诉材料基本清楚，但仍需要玩家正式说明表述问题并作出承诺。
                            </Typography.Text>
                        </div>
                    </div>

                    {admission?.confirmedAt && (
                        <section className="ticket-admission-card__record">
                            <div className="ticket-admission-card__state ticket-admission-card__state--success">
                                <CheckCircleFilled />
                                <Typography.Text strong>
                                    玩家已于 {admission.confirmedAt} 提交确认
                                </Typography.Text>
                            </div>
                            {admission.statement && (
                                <Typography.Paragraph className="ticket-admission-card__statement">
                                    {admission.statement}
                                </Typography.Paragraph>
                            )}
                            <AttachmentPreview attachments={admission.attachments} />
                        </section>
                    )}

                    {admission?.requested && !admission.confirmedAt && (
                        <div className="ticket-admission-card__state ticket-admission-card__state--pending">
                            <ClockCircleOutlined />
                            <div>
                                <Typography.Text strong>已发起，等待玩家确认</Typography.Text>
                                <Typography.Text type="secondary">
                                    {admission.prompt || DEFAULT_PROMPT}
                                </Typography.Text>
                            </div>
                        </div>
                    )}

                    {isClosed ? (
                        <div className="ticket-admission-card__state ticket-admission-card__state--warning">
                            <ExclamationCircleFilled />
                            <Typography.Text>工单已结束，不能再发起或更新认错确认。</Typography.Text>
                        </div>
                    ) : !admission?.confirmedAt ? (
                        <Form
                            className="ticket-admission-card__form"
                            form={form}
                            layout="vertical"
                            initialValues={{
                                prompt: admission?.prompt || DEFAULT_PROMPT,
                                requireReflectionImage: admission?.requireReflectionImage ?? true,
                            }}
                            disabled={submitting}
                            onFinish={async values => {
                                await submitData({
                                    data: {
                                        tid: ticket.tid,
                                        prompt: values.prompt,
                                        requireReflectionImage: Boolean(values.requireReflectionImage),
                                    },
                                    url: '/ticket/admin/admission-request',
                                    successMessage: 'ticketOperate.success',
                                    method: 'POST',
                                    setIsFormDisabled: setSubmitting,
                                    setIsModalOpen: () => {},
                                });
                                await onRefresh();
                            }}
                        >
                            <Form.Item
                                name="prompt"
                                label="给玩家的确认说明"
                                rules={[{ required: true, message: '请填写给玩家的确认说明' }]}
                            >
                                <TextArea autoSize={{ minRows: 4, maxRows: 8 }} />
                            </Form.Item>
                            <Typography.Text
                                type="secondary"
                                className="ticket-admission-card__helper"
                            >
                                建议明确玩家需承认的事项、不得断章取义或误导处理；提交后将作为工单处理依据。
                            </Typography.Text>
                            <Form.Item name="requireReflectionImage" valuePropName="checked">
                                <Checkbox>要求玩家上传检讨照片、手写说明或其他可核验材料</Checkbox>
                            </Form.Item>
                            <Button type="primary" htmlType="submit" loading={submitting}>
                                {admission?.requested ? '更新认错确认说明' : '发起认错确认'}
                            </Button>
                        </Form>
                    ) : null}
                </Space>
            )}
        </Card>
    );
};

export default TicketAdmissionCard;
