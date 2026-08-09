import { App, Button, Card, Checkbox, Input, Spin, Tag, Typography } from 'antd';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import {
    TicketWorkloadItemDto,
    TicketWorkloadRecordDto,
} from '@ecuc/shared/types/ticket-service.types';
import './TicketWorkloadCard.css';
import { ResponsiveModal } from '@common/components/Overlay';

type ItemsResponse = { items: TicketWorkloadItemDto[] };
type RecordResponse = {
    record: TicketWorkloadRecordDto | null;
    automaticItemCodes?: string[];
    locked: boolean;
};

interface TicketWorkloadCardProps {
    tid: number;
    ticketType: string;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    onSaved?: () => void;
}

const TicketWorkloadCard: React.FC<TicketWorkloadCardProps> = ({
    tid,
    ticketType,
    open,
    onOpenChange,
    onSaved,
}) => {
    const { message: messageApi } = App.useApp();
    const [items, setItems] = useState<TicketWorkloadItemDto[]>([]);
    const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
    const [automaticItemCodes, setAutomaticItemCodes] = useState<string[]>([]);
    const [note, setNote] = useState('');
    const [record, setRecord] = useState<TicketWorkloadRecordDto | null>(null);
    const [locked, setLocked] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showAutomaticDetails, setShowAutomaticDetails] = useState(false);
    const [internalOpen, setInternalOpen] = useState(false);
    const modalOpen = open ?? internalOpen;

    const setModalOpen = useCallback(
        (nextOpen: boolean) => {
            if (open === undefined) setInternalOpen(nextOpen);
            onOpenChange?.(nextOpen);
        },
        [onOpenChange, open]
    );

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [itemsResponse, recordResponse] = await Promise.all([
                fetchData<ItemsResponse>({
                    url: '/ticket-workload/items',
                    method: 'GET',
                    data: { ticket_type: ticketType },
                }),
                fetchData<RecordResponse>({
                    url: `/ticket-workload/tickets/${tid}`,
                    method: 'GET',
                }),
            ]);
            setItems(itemsResponse.items || []);
            setRecord(recordResponse.record);
            setLocked(recordResponse.locked ?? recordResponse.record?.locked ?? false);
            setSelectedCodes(
                recordResponse.record?.items
                    .filter(item => item.captureMode === 'MANUAL')
                    .map(item => item.code) || []
            );
            setAutomaticItemCodes(recordResponse.automaticItemCodes || []);
            setNote(recordResponse.record?.note || '');
        } finally {
            setLoading(false);
        }
    }, [ticketType, tid]);

    useEffect(() => {
        load().catch(() => undefined);
    }, [load]);

    useEffect(() => {
        if (modalOpen) {
            setShowAutomaticDetails(false);
            load().catch(() => undefined);
        }
    }, [load, modalOpen]);

    const automaticItems = useMemo(
        () => items.filter(item => item.captureMode === 'AUTO'),
        [items]
    );

    const detectedAutomaticItems = useMemo(
        () => automaticItems.filter(item => automaticItemCodes.includes(item.code)),
        [automaticItemCodes, automaticItems]
    );

    const manualGroups = useMemo(() => {
        const grouped = new Map<string, { label: string; items: TicketWorkloadItemDto[] }>();
        for (const item of items.filter(item => item.captureMode === 'MANUAL')) {
            const group = grouped.get(item.groupKey) || { label: item.groupLabel, items: [] };
            group.items.push(item);
            grouped.set(item.groupKey, group);
        }
        return Array.from(grouped.entries());
    }, [items]);

    const toggleItem = (code: string, checked: boolean) => {
        setSelectedCodes(current =>
            checked
                ? Array.from(new Set([...current, code]))
                : current.filter(item => item !== code)
        );
    };

    const save = async () => {
        setSaving(true);
        try {
            const response = await fetchData<RecordResponse>({
                url: `/ticket-workload/tickets/${tid}`,
                method: 'PUT',
                data: { itemCodes: selectedCodes, note },
            });
            setRecord(response.record);
            setLocked(response.locked ?? response.record?.locked ?? false);
            if (response.automaticItemCodes) {
                setAutomaticItemCodes(response.automaticItemCodes);
            }
            messageApi.success(gLang('ticketWorkload.saveSuccess'));
            setModalOpen(false);
            onSaved?.();
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <Card size="small" className="ticket-workload-summary-card">
                {loading && !modalOpen ? (
                    <div className="ticket-workload-summary-loading">
                        <Spin size="small" />
                    </div>
                ) : (
                    <div className="ticket-workload-summary-row">
                        <div className="ticket-workload-summary-main">
                            <div className="ticket-workload-summary-title">
                                <Typography.Text strong>
                                    {gLang('ticketWorkload.title')}
                                </Typography.Text>
                                <Tag color={locked ? 'gold' : record ? 'success' : 'default'}>
                                    {gLang(
                                        locked
                                            ? 'ticketWorkload.settled'
                                            : record
                                              ? 'ticketWorkload.saved'
                                              : 'ticketWorkload.notRecorded'
                                    )}
                                </Tag>
                            </div>
                            <div className="ticket-workload-summary-meta">
                                <Typography.Text type="secondary">
                                    {gLang('ticketWorkload.autoSummary', {
                                        detected: automaticItemCodes.length,
                                        total: automaticItems.length,
                                    })}
                                </Typography.Text>
                                <Typography.Text type="secondary">
                                    {gLang('ticketWorkload.manualSummary', {
                                        count: record?.items.length ?? 0,
                                    })}
                                </Typography.Text>
                            </div>
                            {detectedAutomaticItems.length > 0 && (
                                <div className="ticket-workload-detected-items">
                                    {detectedAutomaticItems.map(item => (
                                        <Tag key={item.code} color="blue">
                                            {item.label}
                                        </Tag>
                                    ))}
                                </div>
                            )}
                        </div>
                        <Button
                            className="ticket-workload-summary-action"
                            type={record || locked ? 'default' : 'primary'}
                            onClick={() => setModalOpen(true)}
                        >
                            {gLang(
                                locked
                                    ? 'ticketWorkload.viewWorkload'
                                    : record
                                      ? 'ticketWorkload.editWorkload'
                                      : 'ticketWorkload.recordWorkload'
                            )}
                        </Button>
                    </div>
                )}
            </Card>

            <ResponsiveModal
                size="standard"
                title={gLang('ticketWorkload.modalTitle')}
                open={modalOpen}
                onCancel={() => !saving && setModalOpen(false)}

                confirmLoading={saving}
                className="ticket-workload-modal"

                footer={
                    locked
                        ? [
                              <Button key="close" onClick={() => setModalOpen(false)}>
                                  {gLang('close')}
                              </Button>,
                          ]
                        : [
                              <Button
                                  key="cancel"
                                  onClick={() => setModalOpen(false)}
                                  disabled={saving}
                              >
                                  {gLang('cancel')}
                              </Button>,
                              <Button key="save" type="primary" onClick={save} loading={saving}>
                                  {gLang(
                                      selectedCodes.length === 0
                                          ? 'ticketWorkload.noExtraWorkloadNext'
                                          : 'ticketWorkload.save'
                                  )}
                              </Button>,
                          ]
                }
            >
                {loading ? (
                    <div className="ticket-workload-modal-loading">
                        <Spin />
                    </div>
                ) : (
                    <div className="ticket-workload-editor">
                        <Typography.Paragraph type="secondary" className="ticket-workload-intro">
                            {gLang(locked ? 'ticketWorkload.locked' : 'ticketWorkload.description')}
                        </Typography.Paragraph>

                        {automaticItems.length > 0 && (
                            <section className="ticket-workload-auto-panel">
                                <div className="ticket-workload-auto-row">
                                    <Tag color="blue">
                                        {gLang('ticketWorkload.autoSummary', {
                                            detected: automaticItemCodes.length,
                                            total: automaticItems.length,
                                        })}
                                    </Tag>
                                    <Button
                                        type="link"
                                        size="small"
                                        onClick={() => setShowAutomaticDetails(value => !value)}
                                    >
                                        {gLang(
                                            showAutomaticDetails
                                                ? 'ticketWorkload.hideAutoDetails'
                                                : 'ticketWorkload.showAutoDetails'
                                        )}
                                    </Button>
                                </div>
                                {showAutomaticDetails && (
                                    <div className="ticket-workload-auto-details">
                                        {automaticItems.map(item => {
                                            const detected = automaticItemCodes.includes(item.code);
                                            return (
                                                <Tag
                                                    key={item.code}
                                                    color={detected ? 'blue' : 'default'}
                                                >
                                                    {gLang(
                                                        detected
                                                            ? 'ticketWorkload.autoDetected'
                                                            : 'ticketWorkload.autoPending'
                                                    )}
                                                    {' · '}
                                                    {item.label}
                                                </Tag>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        )}

                        <div className="ticket-workload-manual-groups">
                            {manualGroups.map(([groupKey, group]) => (
                                <section key={groupKey} className="ticket-workload-manual-section">
                                    <Typography.Text strong>{group.label}</Typography.Text>
                                    <div className="ticket-workload-manual-grid">
                                        {group.items.map(item => (
                                            <Checkbox
                                                className="ticket-workload-option"
                                                key={item.code}
                                                checked={selectedCodes.includes(item.code)}
                                                disabled={locked}
                                                onChange={event =>
                                                    toggleItem(item.code, event.target.checked)
                                                }
                                            >
                                                {item.label}
                                            </Checkbox>
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>

                        <div className="ticket-workload-note-field">
                            <label htmlFor={`ticket-workload-note-${tid}`}>
                                <Typography.Text strong>
                                    {gLang('ticketWorkload.noteLabel')}
                                </Typography.Text>
                            </label>
                            <Input.TextArea
                                id={`ticket-workload-note-${tid}`}
                                name="ticketWorkloadNote"
                                autoComplete="off"
                                value={note}
                                disabled={locked}
                                onChange={event => setNote(event.target.value)}
                                placeholder={gLang('ticketWorkload.notePlaceholder')}
                                autoSize={{ minRows: 2, maxRows: 4 }}
                                maxLength={500}
                                showCount
                            />
                        </div>
                    </div>
                )}
            </ResponsiveModal>
        </>
    );
};

export default TicketWorkloadCard;
