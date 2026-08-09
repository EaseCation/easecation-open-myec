import {
    App,
    Button,
    Card,
    Checkbox,
    DatePicker,
    Empty,
    Flex,
    Grid,
    Input,
    InputNumber,
    Result,
    Select,
    Space,
    Switch,
    Table,
    Tag,
    Typography,
} from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { CheckCircleOutlined, ClockCircleOutlined, DownloadOutlined } from '@ant-design/icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dayjs } from 'dayjs';
import { fetchData } from '@common/axiosConfig';
import { TimeConverter } from '@common/components/TimeConverter';
import { AdminPage } from '@common/components/PageLayout';
import { gLang } from '@common/language';
import {
    RECRUITMENT_INTERVIEW_POSITION_KEYS,
    RECRUITMENT_INTERVIEW_STATUS_META,
} from '@common/utils/recruitmentInterview';
import { TICKET_STATUS_NAME_MAP } from '@ecuc/shared/constants/ticket.constants';
import type {
    RecruitmentInterviewPosition,
    RecruitmentInterviewStatus,
    RecruitmentReviewOpinion,
    RecruitmentReviewUpdateRequest,
    RecruitmentSystemTicketFilters,
    RecruitmentSystemTicketItem,
    RecruitmentSystemTicketList,
} from '@ecuc/shared/types';
import { TicketStatus } from '@ecuc/shared/types/ticket.types';
import styles from './RecruitmentSystem.module.css';

const PAGE_SIZE = 50;
const EXPORT_PAGE_SIZE = 100;
const { RangePicker } = DatePicker;

type RecruitmentFilterState = {
    tid: number | null;
    qqNumber: string;
    ecid: string;
    position: RecruitmentInterviewPosition[];
    interviewStatus: RecruitmentInterviewStatus[];
    ticketStatus: TicketStatus[];
    reviewOpinion: RecruitmentReviewOpinion[];
    aiScoreMin: number | null;
    aiScoreMax: number | null;
    createdAtRange: [Dayjs | null, Dayjs | null];
    unreviewedOnly: boolean;
    reviewedOnly: boolean;
    feishuJoined: 'joined' | 'not_joined' | null;
};

const RECRUITMENT_INTERVIEW_STATUS_OPTIONS: RecruitmentInterviewStatus[] = [
    'not_started',
    'generating',
    'waiting_candidate',
    'paused',
    'concluded',
    'failed',
    'cancelled',
];

const RECRUITMENT_REVIEW_OPINION_OPTIONS: RecruitmentReviewOpinion[] = [
    'accepted',
    'pending',
    'rejected',
];

const RECRUITMENT_INTERVIEW_POSITION_OPTIONS: RecruitmentInterviewPosition[] = [
    'project_management',
    'testing_specialist',
    'in_server_admin',
];

const createDefaultFilters = (): RecruitmentFilterState => ({
    tid: null,
    qqNumber: '',
    ecid: '',
    position: [],
    interviewStatus: [],
    ticketStatus: [],
    reviewOpinion: [],
    aiScoreMin: null,
    aiScoreMax: null,
    createdAtRange: [null, null],
    unreviewedOnly: false,
    reviewedOnly: false,
    feishuJoined: null,
});

const buildRequestFilters = (filters: RecruitmentFilterState): RecruitmentSystemTicketFilters => {
    const rawMin = filters.aiScoreMin ?? undefined;
    const rawMax = filters.aiScoreMax ?? undefined;
    const scoreMin =
        rawMin !== undefined && rawMax !== undefined ? Math.min(rawMin, rawMax) : rawMin;
    const scoreMax =
        rawMin !== undefined && rawMax !== undefined ? Math.max(rawMin, rawMax) : rawMax;

    return {
        tid: filters.tid ?? undefined,
        qqNumber: filters.qqNumber.trim() || undefined,
        ecid: filters.ecid.trim() || undefined,
        position: filters.position.length > 0 ? filters.position : undefined,
        interviewStatus: filters.interviewStatus.length > 0 ? filters.interviewStatus : undefined,
        ticketStatus: filters.ticketStatus.length > 0 ? filters.ticketStatus : undefined,
        reviewOpinion: filters.reviewOpinion.length > 0 ? filters.reviewOpinion : undefined,
        aiScoreMin: scoreMin,
        aiScoreMax: scoreMax,
        createdAtStart: filters.createdAtRange[0]
            ? filters.createdAtRange[0].startOf('day').format('YYYY-MM-DD HH:mm:ss')
            : undefined,
        createdAtEnd: filters.createdAtRange[1]
            ? filters.createdAtRange[1].endOf('day').format('YYYY-MM-DD HH:mm:ss')
            : undefined,
        unreviewedOnly: filters.unreviewedOnly || undefined,
        reviewedOnly: filters.reviewedOnly || undefined,
        feishuJoined: filters.feishuJoined === null ? undefined : filters.feishuJoined === 'joined',
    };
};

const ticketStatusColors: Record<TicketStatus, string> = {
    [TicketStatus.WaitingAssign]: 'blue',
    [TicketStatus.WaitingReply]: 'gold',
    [TicketStatus.WaitingStaffReply]: 'orange',
    [TicketStatus.AutoAccept]: 'green',
    [TicketStatus.AutoReject]: 'default',
    [TicketStatus.Reject]: 'red',
    [TicketStatus.Accept]: 'green',
    [TicketStatus.UserCancel]: 'default',
    [TicketStatus.Entrust]: 'purple',
};

const escapeCsvCell = (value: unknown): string => {
    const text = String(value ?? '');
    return `"${text.replace(/"/g, '""')}"`;
};

const downloadTextFile = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};

const RecruitmentSystem: React.FC = () => {
    const { message: messageApi } = App.useApp();
    const screens = Grid.useBreakpoint();
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [savingReviewKeys, setSavingReviewKeys] = useState<Set<string>>(() => new Set());
    const [data, setData] = useState<RecruitmentSystemTicketList>({
        list: [],
        total: 0,
        page: 1,
        pageSize: PAGE_SIZE,
        hasMore: false,
    });
    const [filters, setFilters] = useState<RecruitmentFilterState>(() => createDefaultFilters());
    const [activeFilters, setActiveFilters] = useState<RecruitmentFilterState>(() =>
        createDefaultFilters()
    );

    const loadTickets = useCallback(
        async (page: number) => {
            setLoading(true);
            try {
                const response = await fetchData<RecruitmentSystemTicketList>({
                    url: '/ticket/recruitment-interview/admin/overview',
                    method: 'GET',
                    data: {
                        page,
                        pageSize: PAGE_SIZE,
                        includeApplicationDetails: true,
                        ...buildRequestFilters(activeFilters),
                    },
                });
                setData(response);
                setLoadFailed(false);
            } catch {
                setLoadFailed(true);
            } finally {
                setLoading(false);
            }
        },
        [activeFilters]
    );

    const updateTicketRow = useCallback(
        (tid: number, patch: Partial<RecruitmentSystemTicketItem>) => {
            setData(current => ({
                ...current,
                list: current.list.map(item => (item.tid === tid ? { ...item, ...patch } : item)),
            }));
        },
        []
    );

    const saveReview = useCallback(
        async (
            record: RecruitmentSystemTicketItem,
            nextReview: RecruitmentReviewUpdateRequest,
            field: 'opinion' | 'note' | 'feishuJoined'
        ) => {
            const savingKey = `${record.tid}:${field}`;
            setSavingReviewKeys(current => new Set(current).add(savingKey));
            try {
                await fetchData({
                    url: `/ticket/recruitment-interview/admin/overview/${record.tid}/review`,
                    method: 'PUT',
                    data: nextReview,
                    config: { skipAuthRedirect: true },
                    silentError: true,
                });
                messageApi.success(gLang('recruitmentSystem.review.saveSuccess'));
                const shouldReloadForReviewFilter =
                    activeFilters.unreviewedOnly ||
                    activeFilters.reviewedOnly ||
                    activeFilters.reviewOpinion.length > 0 ||
                    activeFilters.feishuJoined !== null;
                if (
                    (field === 'opinion' || field === 'feishuJoined') &&
                    shouldReloadForReviewFilter
                ) {
                    await loadTickets(data.page);
                }
            } catch {
                await loadTickets(data.page);
            } finally {
                setSavingReviewKeys(current => {
                    const next = new Set(current);
                    next.delete(savingKey);
                    return next;
                });
            }
        },
        [
            activeFilters.reviewOpinion.length,
            activeFilters.reviewedOnly,
            activeFilters.unreviewedOnly,
            activeFilters.feishuJoined,
            data.page,
            loadTickets,
            messageApi,
        ]
    );

    useEffect(() => {
        void loadTickets(1);
    }, [loadTickets]);

    const columns = useMemo<ColumnsType<RecruitmentSystemTicketItem>>(
        () => [
            {
                title: gLang('recruitmentSystem.columns.tid'),
                dataIndex: 'tid',
                key: 'tid',
                width: 112,
                fixed: screens.md ? 'left' : undefined,
                render: (tid: number) => (
                    <Button
                        type="link"
                        className={styles['ticket-link']}
                        onClick={() => window.open(`/ticket/operate/backToMy/${tid}`, '_blank')}
                    >
                        {tid}
                    </Button>
                ),
            },
            {
                title: gLang('recruitmentSystem.columns.title'),
                dataIndex: 'title',
                key: 'title',
                ellipsis: true,
                width: screens.md ? undefined : 220,
            },
            {
                title: gLang('recruitmentSystem.columns.initiator'),
                dataIndex: 'initiator',
                key: 'initiator',
                width: 160,
                responsive: ['md'],
                render: (value: string) => value || '-',
            },
            {
                title: gLang('recruitmentSystem.columns.qqNumber'),
                dataIndex: 'applicationQq',
                key: 'applicationQq',
                width: 144,
                render: (value?: string) => value || '-',
            },
            {
                title: gLang('recruitmentSystem.columns.interviewStatus'),
                dataIndex: 'interviewStatus',
                key: 'interviewStatus',
                width: 168,
                render: (status: RecruitmentInterviewStatus, record) => {
                    const meta = RECRUITMENT_INTERVIEW_STATUS_META[status];
                    const icon = record.interviewCompleted ? (
                        <CheckCircleOutlined />
                    ) : (
                        <ClockCircleOutlined />
                    );
                    return (
                        <Tag color={meta.color} icon={icon}>
                            {record.aiScore === null
                                ? gLang(meta.languageKey)
                                : gLang('recruitmentSystem.interview.score', {
                                      status: gLang(meta.languageKey),
                                      score: String(record.aiScore),
                                  })}
                        </Tag>
                    );
                },
            },
            {
                title: gLang('recruitmentSystem.columns.position'),
                dataIndex: 'position',
                key: 'position',
                width: 144,
                render: (position: RecruitmentSystemTicketItem['position']) =>
                    position ? gLang(RECRUITMENT_INTERVIEW_POSITION_KEYS[position]) : '-',
            },
            {
                title: gLang('recruitmentSystem.columns.reviewOpinion'),
                dataIndex: 'reviewOpinion',
                key: 'reviewOpinion',
                width: 144,
                render: (_value: RecruitmentReviewOpinion | null, record) => (
                    <Select<RecruitmentReviewOpinion>
                        allowClear
                        className={styles['review-opinion']}
                        loading={savingReviewKeys.has(`${record.tid}:opinion`)}
                        value={record.reviewOpinion ?? undefined}
                        onChange={value => {
                            const nextOpinion = value ?? null;
                            updateTicketRow(record.tid, { reviewOpinion: nextOpinion });
                            void saveReview(
                                record,
                                { opinion: nextOpinion, note: record.reviewNote },
                                'opinion'
                            );
                        }}
                        options={RECRUITMENT_REVIEW_OPINION_OPTIONS.map(opinion => ({
                            value: opinion,
                            label: gLang(`recruitmentSystem.review.opinion.${opinion}`),
                        }))}
                        placeholder={gLang('recruitmentSystem.review.unset')}
                    />
                ),
            },
            {
                title: gLang('recruitmentSystem.columns.feishuJoined'),
                dataIndex: 'feishuJoined',
                key: 'feishuJoined',
                width: 132,
                render: (value: boolean, record) => (
                    <Switch
                        checked={value}
                        loading={savingReviewKeys.has(`${record.tid}:feishuJoined`)}
                        checkedChildren={gLang('recruitmentSystem.feishu.joined')}
                        unCheckedChildren={gLang('recruitmentSystem.feishu.notJoined')}
                        onChange={checked => {
                            updateTicketRow(record.tid, { feishuJoined: checked });
                            void saveReview(
                                record,
                                {
                                    opinion: record.reviewOpinion,
                                    note: record.reviewNote,
                                    feishuJoined: checked,
                                },
                                'feishuJoined'
                            );
                        }}
                    />
                ),
            },
            {
                title: gLang('recruitmentSystem.columns.reviewNote'),
                dataIndex: 'reviewNote',
                key: 'reviewNote',
                width: 240,
                render: (value: string, record) => (
                    <Input.TextArea
                        className={styles['review-note']}
                        value={value}
                        autoSize={{ minRows: 1, maxRows: 3 }}
                        maxLength={2000}
                        disabled={savingReviewKeys.has(`${record.tid}:note`)}
                        onChange={event =>
                            updateTicketRow(record.tid, { reviewNote: event.target.value })
                        }
                        onBlur={event => {
                            const nextNote = event.target.value;
                            void saveReview(
                                { ...record, reviewNote: nextNote },
                                { opinion: record.reviewOpinion, note: nextNote },
                                'note'
                            );
                        }}
                        placeholder={gLang('recruitmentSystem.review.notePlaceholder')}
                    />
                ),
            },
            {
                title: gLang('recruitmentSystem.columns.ticketStatus'),
                dataIndex: 'ticketStatus',
                key: 'ticketStatus',
                width: 144,
                render: (status: TicketStatus) => (
                    <Tag color={ticketStatusColors[status]}>
                        {TICKET_STATUS_NAME_MAP[status] || status}
                    </Tag>
                ),
            },
            {
                title: gLang('recruitmentSystem.columns.createdAt'),
                dataIndex: 'createTime',
                key: 'createTime',
                width: 210,
                responsive: ['sm'],
                render: (createTime: string) => <TimeConverter utcTime={createTime} />,
            },
        ],
        [saveReview, savingReviewKeys, screens.md, updateTicketRow]
    );

    const handleTableChange = (pagination: TablePaginationConfig) => {
        const nextPage = pagination.current || 1;
        if (nextPage !== data.page) void loadTickets(nextPage);
    };

    const handleSearch = () => {
        setActiveFilters({
            ...filters,
            tid: filters.tid,
            position: [...filters.position],
            interviewStatus: [...filters.interviewStatus],
            ticketStatus: [...filters.ticketStatus],
            reviewOpinion: [...filters.reviewOpinion],
            aiScoreMin: filters.aiScoreMin,
            aiScoreMax: filters.aiScoreMax,
            createdAtRange: [...filters.createdAtRange],
            unreviewedOnly: filters.unreviewedOnly,
            reviewedOnly: filters.reviewedOnly,
            feishuJoined: filters.feishuJoined,
        });
    };

    const handleReset = () => {
        const nextFilters = createDefaultFilters();
        setFilters(nextFilters);
        setActiveFilters(createDefaultFilters());
    };

    const handleExport = useCallback(async () => {
        setExporting(true);
        try {
            const requestFilters = buildRequestFilters(activeFilters);
            const rows: RecruitmentSystemTicketItem[] = [];
            let page = 1;
            let hasMore = true;

            while (hasMore) {
                const response = await fetchData<RecruitmentSystemTicketList>({
                    url: '/ticket/recruitment-interview/admin/overview',
                    method: 'GET',
                    data: {
                        page,
                        pageSize: EXPORT_PAGE_SIZE,
                        includeApplicationDetails: true,
                        ...requestFilters,
                    },
                    silentError: true,
                });
                rows.push(...response.list);
                hasMore = response.hasMore;
                page += 1;
            }

            const headers = [
                gLang('recruitmentSystem.columns.tid'),
                gLang('recruitmentSystem.columns.title'),
                gLang('recruitmentSystem.columns.initiator'),
                gLang('recruitmentSystem.columns.interviewStatus'),
                gLang('recruitmentSystem.columns.position'),
                gLang('recruitmentSystem.columns.reviewOpinion'),
                gLang('recruitmentSystem.columns.feishuJoined'),
                gLang('recruitmentSystem.columns.reviewNote'),
                gLang('recruitmentSystem.columns.ticketStatus'),
                gLang('recruitmentSystem.columns.createdAt'),
                gLang('recruitmentSystem.export.qqNumber'),
                gLang('recruitmentSystem.export.birthDate'),
                gLang('recruitmentSystem.export.personalStatement'),
            ];
            const lines = rows.map(row => {
                const statusMeta = RECRUITMENT_INTERVIEW_STATUS_META[row.interviewStatus];
                const interviewStatus =
                    row.aiScore === null
                        ? gLang(statusMeta.languageKey)
                        : gLang('recruitmentSystem.interview.score', {
                              status: gLang(statusMeta.languageKey),
                              score: String(row.aiScore),
                          });
                return [
                    row.tid,
                    row.title,
                    row.initiator,
                    interviewStatus,
                    row.position ? gLang(RECRUITMENT_INTERVIEW_POSITION_KEYS[row.position]) : '',
                    row.reviewOpinion
                        ? gLang(`recruitmentSystem.review.opinion.${row.reviewOpinion}`)
                        : gLang('recruitmentSystem.review.unset'),
                    row.feishuJoined
                        ? gLang('recruitmentSystem.feishu.joined')
                        : gLang('recruitmentSystem.feishu.notJoined'),
                    row.reviewNote,
                    TICKET_STATUS_NAME_MAP[row.ticketStatus] || row.ticketStatus,
                    row.createTime,
                    row.applicationQq ?? '',
                    row.applicationBirthDate ?? '',
                    row.applicationPersonalStatement ?? '',
                ]
                    .map(escapeCsvCell)
                    .join(',');
            });
            const csv = [`\uFEFF${headers.map(escapeCsvCell).join(',')}`, ...lines].join('\r\n');
            const date = new Date().toISOString().slice(0, 10);
            downloadTextFile(`recruitment-system-${date}.csv`, csv, 'text/csv;charset=utf-8');
            messageApi.success(gLang('recruitmentSystem.export.success'));
        } catch {
            messageApi.error(gLang('recruitmentSystem.export.failed'));
        } finally {
            setExporting(false);
        }
    }, [activeFilters, messageApi]);

    return (
        <AdminPage
            variant="wide"
            title={gLang('recruitmentSystem.title')}
            description={gLang('recruitmentSystem.intro')}
        >
            <Card
                className={styles.card}
                title={gLang('recruitmentSystem.tableTitle')}
                extra={
                    <Space>
                        <Tag color="blue">{gLang('recruitmentSystem.yearTag')}</Tag>
                        <Button
                            icon={<DownloadOutlined />}
                            loading={exporting}
                            disabled={data.total === 0}
                            onClick={() => void handleExport()}
                        >
                            {gLang('recruitmentSystem.export.button')}
                        </Button>
                    </Space>
                }
            >
                <div className={styles.filters}>
                    <Flex wrap gap="small" align="center">
                        <InputNumber
                            min={1}
                            precision={0}
                            className={styles['filter-control']}
                            value={filters.tid}
                            onChange={value =>
                                setFilters(current => ({
                                    ...current,
                                    tid: typeof value === 'number' ? value : null,
                                }))
                            }
                            onPressEnter={handleSearch}
                            placeholder={gLang('recruitmentSystem.filters.tid')}
                        />
                        <Input
                            allowClear
                            className={styles['filter-control']}
                            value={filters.qqNumber}
                            onChange={event =>
                                setFilters(current => ({
                                    ...current,
                                    qqNumber: event.target.value,
                                }))
                            }
                            onPressEnter={handleSearch}
                            placeholder={gLang('recruitmentSystem.filters.qqNumber')}
                        />
                        <Input
                            allowClear
                            className={styles['filter-control']}
                            value={filters.ecid}
                            onChange={event =>
                                setFilters(current => ({ ...current, ecid: event.target.value }))
                            }
                            onPressEnter={handleSearch}
                            placeholder={gLang('recruitmentSystem.filters.ecid')}
                        />
                        <Select<RecruitmentInterviewStatus[]>
                            mode="multiple"
                            allowClear
                            className={styles['filter-control']}
                            value={filters.interviewStatus}
                            onChange={value =>
                                setFilters(current => ({ ...current, interviewStatus: value }))
                            }
                            options={RECRUITMENT_INTERVIEW_STATUS_OPTIONS.map(status => ({
                                value: status,
                                label: gLang(RECRUITMENT_INTERVIEW_STATUS_META[status].languageKey),
                            }))}
                            placeholder={gLang('recruitmentSystem.filters.interviewStatus')}
                        />
                        <Select<RecruitmentInterviewPosition[]>
                            mode="multiple"
                            allowClear
                            className={styles['filter-control']}
                            value={filters.position}
                            onChange={value =>
                                setFilters(current => ({ ...current, position: value }))
                            }
                            options={RECRUITMENT_INTERVIEW_POSITION_OPTIONS.map(position => ({
                                value: position,
                                label: gLang(RECRUITMENT_INTERVIEW_POSITION_KEYS[position]),
                            }))}
                            placeholder={gLang('recruitmentSystem.filters.position')}
                        />
                        <Space.Compact className={styles['filter-score']}>
                            <InputNumber
                                min={0}
                                max={100}
                                precision={0}
                                className={styles['filter-score-input']}
                                value={filters.aiScoreMin}
                                onChange={value =>
                                    setFilters(current => ({
                                        ...current,
                                        aiScoreMin: typeof value === 'number' ? value : null,
                                    }))
                                }
                                placeholder={gLang('recruitmentSystem.filters.aiScoreMin')}
                            />
                            <InputNumber
                                min={0}
                                max={100}
                                precision={0}
                                className={styles['filter-score-input']}
                                value={filters.aiScoreMax}
                                onChange={value =>
                                    setFilters(current => ({
                                        ...current,
                                        aiScoreMax: typeof value === 'number' ? value : null,
                                    }))
                                }
                                placeholder={gLang('recruitmentSystem.filters.aiScoreMax')}
                            />
                        </Space.Compact>
                        <Select<TicketStatus[]>
                            mode="multiple"
                            allowClear
                            className={styles['filter-control']}
                            value={filters.ticketStatus}
                            onChange={value =>
                                setFilters(current => ({ ...current, ticketStatus: value }))
                            }
                            options={Object.values(TicketStatus).map(status => ({
                                value: status,
                                label: TICKET_STATUS_NAME_MAP[status] || status,
                            }))}
                            placeholder={gLang('recruitmentSystem.filters.ticketStatus')}
                        />
                        <Select<RecruitmentReviewOpinion[]>
                            mode="multiple"
                            allowClear
                            className={styles['filter-control']}
                            value={filters.reviewOpinion}
                            onChange={value =>
                                setFilters(current => ({
                                    ...current,
                                    reviewOpinion: value,
                                    reviewedOnly: value.length > 0 ? true : current.reviewedOnly,
                                    unreviewedOnly:
                                        value.length > 0 ? false : current.unreviewedOnly,
                                }))
                            }
                            options={RECRUITMENT_REVIEW_OPINION_OPTIONS.map(opinion => ({
                                value: opinion,
                                label: gLang(`recruitmentSystem.review.opinion.${opinion}`),
                            }))}
                            placeholder={gLang('recruitmentSystem.filters.reviewOpinion')}
                        />
                        <Select<'joined' | 'not_joined'>
                            allowClear
                            className={styles['filter-control']}
                            value={filters.feishuJoined ?? undefined}
                            onChange={value =>
                                setFilters(current => ({ ...current, feishuJoined: value ?? null }))
                            }
                            options={[
                                {
                                    value: 'joined',
                                    label: gLang('recruitmentSystem.feishu.joined'),
                                },
                                {
                                    value: 'not_joined',
                                    label: gLang('recruitmentSystem.feishu.notJoined'),
                                },
                            ]}
                            placeholder={gLang('recruitmentSystem.filters.feishuJoined')}
                        />
                        <RangePicker
                            allowClear
                            className={styles['filter-range']}
                            value={filters.createdAtRange}
                            onChange={value =>
                                setFilters(current => ({
                                    ...current,
                                    createdAtRange: value || [null, null],
                                }))
                            }
                            placeholder={[
                                gLang('recruitmentSystem.filters.createdAtStart'),
                                gLang('recruitmentSystem.filters.createdAtEnd'),
                            ]}
                        />
                        <Checkbox
                            checked={filters.unreviewedOnly}
                            onChange={event => {
                                const checked = event.target.checked;
                                setFilters(current => ({
                                    ...current,
                                    unreviewedOnly: checked,
                                    reviewedOnly: checked ? false : current.reviewedOnly,
                                    reviewOpinion: checked ? [] : current.reviewOpinion,
                                }));
                                setActiveFilters(current => ({
                                    ...current,
                                    unreviewedOnly: checked,
                                    reviewedOnly: checked ? false : current.reviewedOnly,
                                    reviewOpinion: checked ? [] : current.reviewOpinion,
                                }));
                            }}
                        >
                            {gLang('recruitmentSystem.filters.unreviewedOnly')}
                        </Checkbox>
                        <Checkbox
                            checked={filters.reviewedOnly}
                            onChange={event => {
                                const checked = event.target.checked;
                                setFilters(current => ({
                                    ...current,
                                    reviewedOnly: checked,
                                    unreviewedOnly: checked ? false : current.unreviewedOnly,
                                }));
                                setActiveFilters(current => ({
                                    ...current,
                                    reviewedOnly: checked,
                                    unreviewedOnly: checked ? false : current.unreviewedOnly,
                                }));
                            }}
                        >
                            {gLang('recruitmentSystem.filters.reviewedOnly')}
                        </Checkbox>
                        <Space className={styles['filter-actions']}>
                            <Button type="primary" onClick={handleSearch}>
                                {gLang('recruitmentSystem.filters.search')}
                            </Button>
                            <Button onClick={handleReset}>
                                {gLang('recruitmentSystem.filters.reset')}
                            </Button>
                        </Space>
                    </Flex>
                </div>
                <Table<RecruitmentSystemTicketItem>
                    rowKey="tid"
                    loading={loading}
                    dataSource={data.list}
                    columns={columns}
                    locale={{
                        emptyText: loadFailed ? (
                            <Result
                                status="error"
                                title={gLang('recruitmentSystem.loadFailed.title')}
                                subTitle={gLang('recruitmentSystem.loadFailed.description')}
                                extra={
                                    <Button type="primary" onClick={() => void loadTickets(1)}>
                                        {gLang('recruitmentSystem.loadFailed.retry')}
                                    </Button>
                                }
                            />
                        ) : (
                            <Empty description={gLang('recruitmentSystem.empty')} />
                        ),
                    }}
                    pagination={{
                        current: data.page,
                        pageSize: data.pageSize,
                        total: data.total,
                        showSizeChanger: false,
                        showTotal: total =>
                            gLang('recruitmentSystem.total', { total: String(total) }),
                    }}
                    onChange={handleTableChange}
                    scroll={{ x: 'max-content' }}
                    size={screens.md ? 'middle' : 'small'}
                />
                <Typography.Text type="secondary" className={styles.hint}>
                    {gLang('recruitmentSystem.hint')}
                </Typography.Text>
            </Card>
        </AdminPage>
    );
};

export default RecruitmentSystem;
