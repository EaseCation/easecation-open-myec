import React, { useState } from 'react';
import { App, Button, Card, Input, Space, Typography } from 'antd';
import { FileAddOutlined } from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { invalidatePlayerBasicCache } from '@common/hooks/usePlayerBasicCache';
import { notifyOpenidNotesChanged } from '@common/hooks/useOpenidNotes';
import { Ticket } from '@ecuc/shared/types/ticket.types';

const { Text } = Typography;

interface SpecialTicketQuickNotesProps {
    ticket: Ticket;
}

export const SpecialTicketQuickNotes: React.FC<SpecialTicketQuickNotesProps> = ({ ticket }) => {
    const ecid = String(ticket.initiator || ticket.target || '').trim();
    const openid = String(ticket.creator_openid ?? '').trim();
    const [ecidNote, setEcidNote] = useState('');
    const [openidNote, setOpenidNote] = useState('');
    const [ecidSubmitting, setEcidSubmitting] = useState(false);
    const [openidSubmitting, setOpenidSubmitting] = useState(false);
    const { message: messageApi } = App.useApp();

    const addEcidNote = async () => {
        const note = ecidNote.trim();
        if (!ecid || !note) return;

        setEcidSubmitting(true);
        try {
            const response = await fetchData<{ EPF_code?: number }>({
                url: '/ec/action',
                method: 'POST',
                data: {
                    ecid,
                    action: 'note',
                    reason: note,
                    tid: ticket.tid,
                },
            });
            if (response.EPF_code !== 200) return;

            setEcidNote('');
            invalidatePlayerBasicCache([ecid]);
            messageApi.success(gLang('ticketOperate.specialChannelQuickNotes.ecidSuccess'));
        } finally {
            setEcidSubmitting(false);
        }
    };

    const addOpenidNote = async () => {
        const note = openidNote.trim();
        if (!openid || !note) return;

        setOpenidSubmitting(true);
        try {
            const response = await fetchData<{ EPF_code?: number }>({
                url: '/user/openid-notes',
                method: 'POST',
                data: { openid, note },
            });
            if (response.EPF_code !== 200) return;

            setOpenidNote('');
            notifyOpenidNotesChanged([openid]);
            messageApi.success(gLang('ticketOperate.specialChannelQuickNotes.openidSuccess'));
        } finally {
            setOpenidSubmitting(false);
        }
    };

    return (
        <Card
            size="small"
            title={gLang('ticketOperate.specialChannelQuickNotes.title')}
            style={{ width: '100%', marginTop: 8 }}
        >
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <div>
                    <Space size={8} style={{ marginBottom: 6 }}>
                        <Text strong>
                            {gLang('ticketOperate.specialChannelQuickNotes.ecidLabel')}
                        </Text>
                        <Text code>{ecid || '-'}</Text>
                    </Space>
                    <Space.Compact block>
                        <Input
                            value={ecidNote}
                            maxLength={500}
                            disabled={!ecid || ecidSubmitting}
                            placeholder={gLang(
                                'ticketOperate.specialChannelQuickNotes.ecidPlaceholder'
                            )}
                            onChange={event => setEcidNote(event.target.value)}
                            onPressEnter={() => void addEcidNote()}
                        />
                        <Button
                            type="primary"
                            icon={<FileAddOutlined />}
                            loading={ecidSubmitting}
                            disabled={!ecid || !ecidNote.trim()}
                            onClick={() => void addEcidNote()}
                        >
                            {gLang('ticketOperate.specialChannelQuickNotes.add')}
                        </Button>
                    </Space.Compact>
                </div>

                <div>
                    <Space size={8} style={{ marginBottom: 6 }}>
                        <Text strong>
                            {gLang('ticketOperate.specialChannelQuickNotes.openidLabel')}
                        </Text>
                        <Text code>{openid || '-'}</Text>
                    </Space>
                    <Space.Compact block>
                        <Input
                            value={openidNote}
                            maxLength={500}
                            disabled={!openid || openidSubmitting}
                            placeholder={gLang(
                                'ticketOperate.specialChannelQuickNotes.openidPlaceholder'
                            )}
                            onChange={event => setOpenidNote(event.target.value)}
                            onPressEnter={() => void addOpenidNote()}
                        />
                        <Button
                            type="primary"
                            icon={<FileAddOutlined />}
                            loading={openidSubmitting}
                            disabled={!openid || !openidNote.trim()}
                            onClick={() => void addOpenidNote()}
                        >
                            {gLang('ticketOperate.specialChannelQuickNotes.add')}
                        </Button>
                    </Space.Compact>
                </div>
            </Space>
        </Card>
    );
};
