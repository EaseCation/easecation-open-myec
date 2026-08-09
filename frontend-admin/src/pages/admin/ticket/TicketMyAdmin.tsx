// 我负责的工单

import { fetchData } from '@common/axiosConfig';
import React, { useEffect, useState } from 'react';
import { Space, Typography } from 'antd';
import { gLang } from '@common/language';
import TicketListComponent from '../../../components/TicketListComponent';
import { Ticket } from '@ecuc/shared/types/ticket.types';
import { useTicketStatusUpdate, useTicketCountUpdate } from '@common/hooks/useTicketStatusUpdate';
import { AdminPage } from '@common/components/PageLayout';

const TicketMyAdmin = () => {
    const { Title } = Typography;
    const [ticketList, setTicketList] = useState<{
        done: Ticket[];
        inProgress: Ticket[];
    }>({ done: [], inProgress: [] });
    const [isSpinning, setIsSpinning] = useState(false);

    // 使用实时更新hook
    const updatedInProgressTickets = useTicketStatusUpdate(ticketList.inProgress);
    const updatedDoneTickets = useTicketStatusUpdate(ticketList.done);
    const countUpdateTrigger = useTicketCountUpdate();

    useEffect(() => {
        setIsSpinning(true);
        fetchData({
            url: '/ticket/adminMy',
            method: 'GET',
            data: {},
            setData: setTicketList,
            setSpin: setIsSpinning,
        });
    }, [countUpdateTrigger]);
    return (
        <AdminPage
            variant="wide"
            title={gLang('ticketMyAdmin.title')}
            description={gLang('ticketMyAdmin.intro')}
        >
            <Space direction="vertical" style={{ width: '100%' }}>
                <Title level={3}>{gLang('ticketMyAdmin.inProgress')}</Title>
                <TicketListComponent
                    tickets={updatedInProgressTickets}
                    to={ticket => `/ticket/operate/backToMy/${ticket.tid}`}
                    loading={isSpinning}
                />
                <Title level={3}>{gLang('ticketMyAdmin.done')}</Title>
                <TicketListComponent
                    tickets={updatedDoneTickets}
                    to={ticket => `/ticket/operate/backToMy/${ticket.tid}`}
                    loading={isSpinning}
                />
            </Space>
        </AdminPage>
    );
};

export default TicketMyAdmin;
