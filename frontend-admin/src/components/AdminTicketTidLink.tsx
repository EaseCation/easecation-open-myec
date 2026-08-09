import React, { useState } from 'react';
import { Button, Empty, Space, Spin, Typography } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { Ticket } from '@ecuc/shared/types/ticket.types';
import TicketDetailComponent from './TicketDetailComponent';
import { ResponsiveDrawer } from '@common/components/Overlay';

const { Link } = Typography;
type AdminTicketTidLinkProps = {
    tid: number;
};

/** 管理端工单号链接：点击弹出工单详情预览 */
const AdminTicketTidLink: React.FC<AdminTicketTidLinkProps> = ({ tid }) => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [ticket, setTicket] = useState<Ticket | null>(null);
    const [loading, setLoading] = useState(false);

    const openPreview = async () => {
        setOpen(true);
        setLoading(true);
        setTicket(null);
        try {
            await fetchData({
                url: '/ticket/detail',
                method: 'GET',
                data: { tid },
                setData: (data: Ticket) => setTicket(data),
                setSpin: setLoading,
            });
        } catch {
            setLoading(false);
        }
    };

    const closePreview = () => {
        setOpen(false);
        setTicket(null);
    };

    return (
        <>
            <Link onClick={openPreview}>#{tid}</Link>
            <ResponsiveDrawer
                size="large"
                title={
                    <Space>
                        <FileTextOutlined />
                        <span>
                            {gLang('superPanel.ticketDetail')} #{tid}
                        </span>
                    </Space>
                }
                open={open}
                onClose={closePreview}

                footer={[
                    <Button key="close" onClick={closePreview}>
                        {gLang('common.cancel')}
                    </Button>,
                    <Button
                        key="open"
                        type="primary"
                        onClick={() => {
                            closePreview();
                            navigate(`/ticket/operate/backToMy/${tid}`);
                        }}
                    >
                        {gLang('superPanel.openTicketOperatePage')}
                    </Button>,
                ]}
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
        </>
    );
};

export default AdminTicketTidLink;
