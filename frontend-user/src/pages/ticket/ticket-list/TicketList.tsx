// 玩家侧工单列表页

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Empty, Pagination, Space, Typography } from 'antd';
import { fetchData } from '@common/axiosConfig';
import { gLang } from '@common/language';
import { useLocation, useNavigate } from 'react-router';
import {
    Ticket,
    TicketCountPublic,
    TicketListPaginatedResponse,
    TicketType,
} from '@ecuc/shared/types/ticket.types';
import { PageGuideCard, PageHeader, PageShell } from '@common/components/PageLayout';
import { ArrowRightOutlined, PlusOutlined, ProfileOutlined } from '@ant-design/icons';
import TicketProgressModal from './components/TicketProgressModal';
import TicketListComponent from '../../../components/TicketListComponent';
import usePageTitle from '@common/hooks/usePageTitle';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import styles from './TicketList.module.css';

const DEFAULT_PAGE_SIZE = 10;

const parsePageFromSearch = (search: string): number => {
    const page = Number.parseInt(new URLSearchParams(search).get('page') ?? '1', 10);
    return Number.isFinite(page) && page > 0 ? page : 1;
};

const parseHistoryLoadedFromSearch = (search: string): boolean =>
    new URLSearchParams(search).get('history') === '1';

const buildListSearch = (search: string, nextHistoryLoaded: boolean, nextPage: number): string => {
    const params = new URLSearchParams(search);
    if (nextHistoryLoaded) {
        params.set('history', '1');
        if (nextPage > 1) {
            params.set('page', String(nextPage));
        } else {
            params.delete('page');
        }
    } else {
        params.delete('history');
        params.delete('page');
    }
    return params.toString();
};

const getTicketDetailPath = (ticket: Ticket): string => {
    if (ticket.type === TicketType.Judgement) {
        return ticket.judgementCaseId ? `/judgement/${ticket.judgementCaseId}` : '/judgement';
    }

    return `/ticket/${ticket.tid}`;
};

const TicketList = () => {
    usePageTitle(); // 使用页面标题管理Hook
    const navigate = useNavigate();
    const location = useLocation();
    const [ticketList, setTicketList] = useState<Ticket[] | undefined>(undefined);
    const [ticketTotal, setTicketTotal] = useState(0);
    const historyLoaded = useMemo(
        () => parseHistoryLoadedFromSearch(location.search),
        [location.search]
    );
    const page = useMemo(
        () => (historyLoaded ? parsePageFromSearch(location.search) : 1),
        [historyLoaded, location.search]
    );
    const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
    const [ticketCount, setTicketCount] = useState<TicketCountPublic>();
    const [isLoadingTicketCount, setIsLoadingTicketCount] = useState(true);
    const [isProgressModalOpen, setIsProgressModalOpen] = useState(false);
    const [isSpinning, setIsSpinning] = useState(true);
    const { message: messageApi } = App.useApp();
    const ticketListRequestRef = useRef(0);

    const { style: animationStyle } = useEnterAnimation('ticketList');

    const updateListSearch = useCallback(
        (nextHistoryLoaded: boolean, nextPage: number, replace = false) => {
            const nextSearch = buildListSearch(location.search, nextHistoryLoaded, nextPage);
            navigate(
                {
                    pathname: location.pathname,
                    search: nextSearch ? `?${nextSearch}` : '',
                },
                { replace }
            );
        },
        [location.pathname, location.search, navigate]
    );

    useEffect(() => {
        const requestId = ticketListRequestRef.current + 1;
        ticketListRequestRef.current = requestId;
        setIsSpinning(true);
        fetchData({
            url: '/ticket/list',
            method: 'GET',
            data: historyLoaded ? { scope: 'all', page, pageSize } : { scope: 'active' },
            setData: (data: Ticket[] | TicketListPaginatedResponse) => {
                if (ticketListRequestRef.current !== requestId) {
                    return;
                }
                if (Array.isArray(data)) {
                    setTicketList(data);
                    setTicketTotal(data.length);
                    return;
                }

                const total = data.total ?? 0;
                setTicketTotal(total);
                if (total > 0) {
                    const maxPage = Math.max(1, Math.ceil(data.total / data.pageSize));
                    if (page > maxPage) {
                        updateListSearch(true, maxPage, true);
                        return;
                    }
                }
                setTicketList(data.list as Ticket[]);
            },
            setSpin: (nextSpinning: boolean) => {
                if (ticketListRequestRef.current === requestId) {
                    setIsSpinning(nextSpinning);
                }
            },
        }).catch(() => {
            if (ticketListRequestRef.current === requestId) {
                setIsSpinning(false);
            }
        });
    }, [historyLoaded, page, pageSize, updateListSearch]);

    useEffect(() => {
        fetchData({
            url: '/ticket/count',
            method: 'GET',
            data: { type: 'user' },
            setData: setTicketCount,
            setSpin: setIsLoadingTicketCount,
        }).then();
    }, []);

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('submitted') !== '1') {
            return;
        }
        messageApi.success(gLang('ticketList.success'));
        params.delete('submitted');
        const nextSearch = params.toString();
        navigate(
            {
                pathname: location.pathname,
                search: nextSearch ? `?${nextSearch}` : '',
            },
            { replace: true }
        );
    }, [location.pathname, location.search, messageApi, navigate]);

    const handleLoadHistory = () => {
        updateListSearch(true, 1);
    };

    const handlePageChange = (nextPage: number, nextPageSize: number) => {
        const resolvedPage = nextPageSize !== pageSize ? 1 : nextPage;
        setPageSize(nextPageSize);
        updateListSearch(true, resolvedPage);
    };

    const paginationStart = ticketTotal === 0 ? 0 : (page - 1) * pageSize + 1;
    const paginationEnd = Math.min(page * pageSize, ticketTotal);

    let cardIndex = 0;

    return (
        <PageShell variant="standard">
            <>
                <div style={animationStyle(cardIndex++)}>
                    <PageHeader variant="center" title={gLang('ticketList.title')} />
                </div>

                <div style={animationStyle(cardIndex++)}>
                    <PageGuideCard variant="plain">
                        <Space direction="vertical" style={{ width: '100%' }} size="middle">
                            <Typography.Text
                                type="secondary"
                                style={{ display: 'block', lineHeight: 1.7 }}
                            >
                                {gLang('ticketList.intro')}
                            </Typography.Text>

                            <Space wrap>
                                <Button
                                    type="primary"
                                    icon={<PlusOutlined />}
                                    onClick={() => navigate('/ticket/new')}
                                >
                                    {gLang('ticketList.newBtn')}
                                </Button>
                                <Button
                                    icon={<ProfileOutlined />}
                                    onClick={() => setIsProgressModalOpen(true)}
                                >
                                    {gLang('ticketList.showProgress')}
                                </Button>
                                <Button href="/feedback" icon={<ArrowRightOutlined />}>
                                    {gLang('ticketList.feedbackAction')}
                                </Button>
                            </Space>
                        </Space>
                    </PageGuideCard>
                </div>

                <div style={animationStyle(cardIndex++)}>
                    <style>
                        {`
                        .ticket-list-pagination {
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            gap: 12px;
                            flex-wrap: wrap;
                            margin-top: 16px;
                        }
                        .ticket-list-pagination-total {
                            white-space: nowrap;
                        }
                        .ticket-list-pagination .ant-pagination {
                            display: flex;
                            justify-content: center;
                            flex-wrap: wrap;
                            row-gap: 8px;
                            margin: 0;
                        }
                        @media (max-width: 575px) {
                            .ticket-list-pagination {
                                flex-direction: column;
                                align-items: stretch;
                                gap: 8px;
                            }
                            .ticket-list-pagination-total {
                                text-align: center;
                            }
                            .ticket-list-pagination .ant-pagination {
                                justify-content: center;
                            }
                            .ticket-list-pagination .ant-pagination-options {
                                display: none;
                            }
                        }
                        `}
                    </style>
                    {ticketList?.length === 0 && !isSpinning ? (
                        <Empty
                            className={styles.emptyState}
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description={
                                historyLoaded
                                    ? gLang('ticketList.empty')
                                    : gLang('ticketList.activeEmpty')
                            }
                        >
                            {!historyLoaded ? (
                                <Button onClick={handleLoadHistory}>
                                    {gLang('ticketList.loadHistory')}
                                </Button>
                            ) : null}
                        </Empty>
                    ) : (
                        <TicketListComponent
                            tickets={ticketList}
                            style={{ marginTop: 20 }}
                            to={getTicketDetailPath}
                            loading={isSpinning}
                            isAdmin={false}
                        />
                    )}
                    {!historyLoaded && (ticketList?.length !== 0 || isSpinning) ? (
                        <Button
                            size="large"
                            block
                            onClick={handleLoadHistory}
                            loading={isSpinning}
                            style={{ marginTop: 16 }}
                        >
                            {gLang('ticketList.loadHistory')}
                        </Button>
                    ) : null}
                    {historyLoaded && ticketTotal > pageSize ? (
                        <div className="ticket-list-pagination">
                            <Typography.Text
                                type="secondary"
                                className="ticket-list-pagination-total"
                            >
                                {gLang('ticketList.paginationTotal', {
                                    start: paginationStart,
                                    end: paginationEnd,
                                    total: ticketTotal,
                                })}
                            </Typography.Text>
                            <Pagination
                                current={page}
                                pageSize={pageSize}
                                total={ticketTotal}
                                showSizeChanger
                                showLessItems
                                pageSizeOptions={['10', '20', '50']}
                                onChange={handlePageChange}
                            />
                        </div>
                    ) : null}
                </div>
            </>

            <TicketProgressModal
                isOpen={isProgressModalOpen}
                onClose={() => setIsProgressModalOpen(false)}
                ticketCount={ticketCount}
                isLoading={isLoadingTicketCount}
            />
        </PageShell>
    );
};

export default TicketList;
