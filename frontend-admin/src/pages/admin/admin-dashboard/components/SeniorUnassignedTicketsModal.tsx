import React, { useEffect, useMemo, useState } from 'react';
import { Empty, Table, Typography, Button } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { Ticket } from '@ecuc/shared/types/ticket.types';
import { TICKET_TYPE_NAME_MAP } from '@ecuc/shared/constants/ticket.constants';
import dayjs from 'dayjs';
import useIsPC from '@common/hooks/useIsPC';
import { TimeConverter } from '@common/components/TimeConverter';
import { ResponsiveDrawer } from '@common/components/Overlay';

const { Text } = Typography;

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

type Props = {
    open: boolean;
    onCancel: () => void;
};

const SeniorUnassignedTicketsModal: React.FC<Props> = ({ open, onCancel }) => {
    const [loading, setLoading] = useState(false);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [displayTotal, setDisplayTotal] = useState(0);
    const isPC = useIsPC();

    useEffect(() => {
        if (!open) return;

        const loadTickets = async () => {
            setLoading(true);
            try {
                const all: Ticket[] = [];
                let page = 1;
                let hasMore = false;

                do {
                    const response = await fetchData<{
                        EPF_code?: number;
                        result?: Ticket[];
                        hasMore?: boolean;
                    }>({
                        url: '/ticket/query',
                        method: 'GET',
                        data: {
                            page,
                            pageSize: PAGE_SIZE,
                            seniorUnassigned: true,
                        },
                    });

                    if (response.EPF_code && response.EPF_code !== 200) {
                        break;
                    }

                    const pageResult = Array.isArray(response.result) ? response.result : [];
                    all.push(...pageResult);
                    hasMore = Boolean(response.hasMore);
                    page += 1;
                } while (hasMore && page <= MAX_PAGES);

                setTickets(all);
                setDisplayTotal(all.length);
            } catch {
                setTickets([]);
                setDisplayTotal(0);
            } finally {
                setLoading(false);
            }
        };

        void loadTickets();
    }, [open]);

    useEffect(() => {
        if (!open) {
            setDisplayTotal(0);
            return;
        }
        setDisplayTotal(tickets.length);
    }, [open, tickets]);

    const typeFilters = useMemo(() => {
        const typeSet = new Set<string>();
        tickets.forEach(ticket => {
            if (ticket.type) {
                typeSet.add(ticket.type);
            }
        });
        return Array.from(typeSet).map(type => ({
            text: TICKET_TYPE_NAME_MAP[type] || type,
            value: type,
        }));
    }, [tickets]);

    const dateFilters = useMemo(
        () => [
            { text: gLang('admin.seniorUnassignedToday'), value: 'today' },
            { text: gLang('admin.seniorUnassigned7d'), value: '7d' },
            { text: gLang('admin.seniorUnassigned30d'), value: '30d' },
        ],
        []
    );

    const columns = useMemo<ColumnsType<Ticket>>(
        () => [
            ...(isPC
                ? [
                      {
                          title: gLang('adminMain.seniorUnassignedModal.tid'),
                          dataIndex: 'tid',
                          key: 'tid',
                          width: 120,
                          fixed: 'left' as const,
                          render: (tid: number) => (
                              <Button
                                  type="link"
                                  size="small"
                                  onClick={() => {
                                      // 在新标签页打开工单
                                      window.open(`/ticket/operate/backToMy/${tid}`, '_blank');
                                  }}
                              >
                                  {tid}
                              </Button>
                          ),
                      },
                  ]
                : [
                      {
                          title: gLang('adminMain.seniorUnassignedModal.ticketTitle'),
                          dataIndex: 'title',
                          key: 'title',
                          width: 220,
                          render: (_: string, record: Ticket) => (
                              <div
                                  style={{
                                      minWidth: 180,
                                      whiteSpace: 'normal',
                                      wordBreak: 'break-word',
                                  }}
                              >
                                  <div style={{ fontWeight: 600, lineHeight: 1.5 }}>
                                      {record.title || '-'}
                                  </div>
                                  <Button
                                      type="link"
                                      size="small"
                                      style={{ paddingInline: 0, marginTop: 4 }}
                                      onClick={() => {
                                          // 在新标签页打开工单
                                          window.open(
                                              `/ticket/operate/backToMy/${record.tid}`,
                                              '_blank'
                                          );
                                      }}
                                  >
                                      {gLang('adminMain.seniorUnassignedModal.tid')} {record.tid}
                                  </Button>
                              </div>
                          ),
                      },
                  ]),
            {
                title: gLang('ticketQuery.types'),
                dataIndex: 'type',
                key: 'type',
                width: isPC ? 160 : 96,
                filters: typeFilters,
                onFilter: (value, record) => record.type === value,
                sorter: (a, b) => String(a.type || '').localeCompare(String(b.type || '')),
                render: (type: string) => TICKET_TYPE_NAME_MAP[type] || type,
            },
            ...(isPC
                ? [
                      {
                          title: gLang('adminMain.seniorUnassignedModal.ticketTitle'),
                          dataIndex: 'title',
                          key: 'title',
                      },
                  ]
                : []),
            {
                title: gLang('adminMain.seniorUnassignedModal.createdAt'),
                dataIndex: 'create_time',
                key: 'create_time',
                width: isPC ? 220 : 132,
                filters: dateFilters,
                onFilter: (value, record) => {
                    if (!record.create_time) return false;
                    const createdAt = dayjs(record.create_time);
                    const now = dayjs();
                    if (value === 'today') {
                        return createdAt.isSame(now, 'day');
                    }
                    if (value === '7d') {
                        return createdAt.isAfter(now.subtract(7, 'day'));
                    }
                    if (value === '30d') {
                        return createdAt.isAfter(now.subtract(30, 'day'));
                    }
                    return true;
                },
                sorter: (a, b) => dayjs(a.create_time).valueOf() - dayjs(b.create_time).valueOf(),
                render: (create_time: string) => <TimeConverter utcTime={create_time} />,
            },
        ],
        [dateFilters, isPC, typeFilters]
    );

    return (
        <ResponsiveDrawer
            size="large"
            title={gLang('adminMain.seniorUnassignedModal.title')}
            open={open}
            onClose={onCancel}
            footer={null}
        >
            {loading && (
                <div style={{ textAlign: 'center', padding: 20 }}>
                    <Text type="secondary">{gLang('loading')}</Text>
                </div>
            )}

            {!loading && tickets.length === 0 && (
                <Empty description={gLang('adminMain.seniorUnassignedModal.empty')} />
            )}

            {!loading && tickets.length > 0 && (
                <Table<Ticket>
                    rowKey="tid"
                    dataSource={tickets}
                    onChange={(_pagination, filters, _sorter, extra) => {
                        if (extra.currentDataSource) {
                            setDisplayTotal(extra.currentDataSource.length);
                            return;
                        }

                        const filteredTickets = tickets.filter(ticket => {
                            const typeValues = filters.type as React.Key[] | null | undefined;
                            const createdAtValues = filters.create_time as
                                React.Key[] | null | undefined;

                            const matchesType =
                                !typeValues?.length || typeValues.includes(ticket.type || '');

                            const matchesCreatedAt =
                                !createdAtValues?.length ||
                                createdAtValues.some(value => {
                                    if (!ticket.create_time) return false;
                                    const createdAt = dayjs(ticket.create_time);
                                    const now = dayjs();
                                    if (value === 'today') {
                                        return createdAt.isSame(now, 'day');
                                    }
                                    if (value === '7d') {
                                        return createdAt.isAfter(now.subtract(7, 'day'));
                                    }
                                    if (value === '30d') {
                                        return createdAt.isAfter(now.subtract(30, 'day'));
                                    }
                                    return true;
                                });

                            return matchesType && matchesCreatedAt;
                        });

                        setDisplayTotal(filteredTickets.length);
                    }}
                    pagination={{
                        pageSize: 12,
                        showSizeChanger: false,
                        showTotal: () =>
                            gLang('adminMain.seniorUnassignedModal.total', {
                                total: displayTotal,
                            }),
                    }}
                    scroll={{ x: 'max-content' }}
                    size={isPC ? 'middle' : 'small'}
                    columns={columns}
                />
            )}
        </ResponsiveDrawer>
    );
};

export default SeniorUnassignedTicketsModal;
