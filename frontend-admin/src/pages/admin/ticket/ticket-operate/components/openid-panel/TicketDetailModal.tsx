import React from 'react';
import { Empty, Space, Spin } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import { Ticket } from '@ecuc/shared/types/ticket.types';
import { gLang } from '@common/language';
import TicketDetailComponent from '../../../../../../components/TicketDetailComponent';
import { ResponsiveDrawer } from '@common/components/Overlay';

interface TicketDetailModalProps {
    tid: number | null;
    visible: boolean;
    onClose: () => void;
    ticket: Ticket | null;
    loading: boolean;
}

const TicketDetailModal: React.FC<TicketDetailModalProps> = ({
    tid,
    visible,
    onClose,
    ticket,
    loading,
}) => {
    return (
        <ResponsiveDrawer
            size="large"
            title={
                <Space>
                    <FileTextOutlined />
                    <span>{`${gLang('superPanel.ticketDetail')} (TID#${tid})`}</span>
                </Space>
            }
            open={visible}
            onClose={onClose}
            footer={null}
        >
            {loading ? (
                <Spin>
                    <div style={{ minHeight: 200 }} />
                </Spin>
            ) : ticket ? (
                <TicketDetailComponent ticket={ticket} isAdmin />
            ) : (
                <Empty
                    description={gLang('superPanel.ticketDetailFailed')}
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                />
            )}
        </ResponsiveDrawer>
    );
};

export default TicketDetailModal;
