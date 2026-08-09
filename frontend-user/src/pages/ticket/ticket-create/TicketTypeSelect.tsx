import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Alert, Col, ConfigProvider, Row, theme, Typography } from 'antd';
import {
    CloudOutlined,
    EditOutlined,
    NotificationOutlined,
    UploadOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import { gLang } from '@common/language';
import { fetchData } from '@common/axiosConfig';
import { useTheme } from '@common/contexts/ThemeContext';
import usePageTitle from '@common/hooks/usePageTitle';
import TicketForm, {
    TicketFormInitialMediaActivityKey,
    TicketFormInitialMediaEvent,
} from '../ticket-list/components/TicketForm';
import TicketTypeSelector, {
    getTicketTypeGroups,
    getTicketTypesOnNewTicketPage,
    SelectableTicketType,
} from '../ticket-list/components/TicketTypeSelector';
import SpecialTicketForm from '../ticket-list/components/SpecialTicketForm';
import ticketFormStyles from '../ticket-list/components/TicketForm.module.css';
import { TicketType } from '@ecuc/shared/types/ticket.types';
import {
    getSpecialTicketChannel,
    SPECIAL_TICKET_UI_COPY,
} from '@ecuc/shared/constants/special-ticket-channel.constants';
import { ResponsiveModal } from '@common/components/Overlay';

type SpecialTicketChannelStatus = {
    activeCount: number;
    maxActive: number;
    canSubmit: boolean;
    blockReason?: 'creator-active-ticket' | 'channel-active-limit';
    activeTicketTid?: number;
    reservationEnabled: boolean;
    reservationExpiresAt?: number;
};

/** 将误用第二个 ? 连接参数的情况转为标准查询串（如 ?type=ME?event=wechat → ?type=ME&event=wechat） */
const normalizeSearchForParams = (search: string): string => {
    if (!search || search === '?') {
        return '';
    }
    const body = search.startsWith('?') ? search.slice(1) : search;
    const chunks = body.split('?');
    if (chunks.length <= 1) {
        return search.startsWith('?') ? search : `?${body}`;
    }
    return `?${chunks[0]}&${chunks.slice(1).join('&')}`;
};

const TicketTypeSelect: React.FC = () => {
    usePageTitle();
    const navigate = useNavigate();
    const location = useLocation();
    const locationState =
        (location.state as {
            preselectedType?: SelectableTicketType;
            fromFeedbackCenter?: boolean;
        } | null) ?? null;
    const searchParams = new URLSearchParams(normalizeSearchForParams(location.search));
    const { isDark } = useTheme();
    const ticketTypeGroups = useMemo(() => getTicketTypeGroups((key: string) => gLang(key)), []);
    const selectableTypesOnNewPage = useMemo(() => new Set(getTicketTypesOnNewTicketPage()), []);
    const [selectedType, setSelectedType] = useState<SelectableTicketType | undefined>();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const { modal: channelLimitModal } = App.useApp();
    const [isMediaActivityModalOpen, setIsMediaActivityModalOpen] = useState(false);
    const [selectedMediaActivityKey, setSelectedMediaActivityKey] = useState<
        TicketFormInitialMediaActivityKey | undefined
    >(undefined);

    const rawQueryType = searchParams.get('type');
    const queryType =
        rawQueryType && selectableTypesOnNewPage.has(rawQueryType as SelectableTicketType)
            ? (rawQueryType as SelectableTicketType)
            : null;
    const statePreselect = locationState?.preselectedType;
    const stateType =
        statePreselect && selectableTypesOnNewPage.has(statePreselect) ? statePreselect : undefined;
    const preselectedType = stateType ?? queryType ?? undefined;

    const rawEvent = searchParams.get('event')?.trim().toLowerCase();
    const queryMediaEvent: TicketFormInitialMediaEvent | undefined =
        rawEvent === 'wechat' ||
        rawEvent === 'rednote' ||
        rawEvent === 'visual' ||
        rawEvent === 'other'
            ? rawEvent
            : undefined;
    const queryMediaActivityFromEvent: TicketFormInitialMediaActivityKey | undefined =
        queryMediaEvent === 'wechat'
            ? 'ECNET_LIKE'
            : queryMediaEvent === 'rednote' || queryMediaEvent === 'visual'
              ? 'ECXHS_POST'
              : queryMediaEvent === 'other'
                ? 'OTHER'
                : undefined;
    const initialMediaEventForForm =
        selectedType === TicketType.MediaEvents && queryMediaEvent ? queryMediaEvent : undefined;
    const selectedSpecialChannel = getSpecialTicketChannel(selectedType);
    const fromFeedbackCenter =
        locationState?.fromFeedbackCenter === true || searchParams.get('from') === 'feedback';
    const isFeedbackSuggestionEntry =
        fromFeedbackCenter && preselectedType === TicketType.Suggestion;

    const ensureSpecialChannelAvailable = useCallback(
        async (type: SelectableTicketType): Promise<boolean> => {
            const channel = getSpecialTicketChannel(type);
            if (!channel) return true;

            try {
                const status = await fetchData<SpecialTicketChannelStatus>({
                    url: '/ticket/special-channel-reservation',
                    method: 'POST',
                    data: { type: channel.code },
                });
                if (!status.canSubmit) {
                    if (status.blockReason === 'creator-active-ticket') {
                        channelLimitModal.error({
                            title: channel.name,
                            content: SPECIAL_TICKET_UI_COPY.creatorActiveTicketExists,
                            okText: status.activeTicketTid
                                ? SPECIAL_TICKET_UI_COPY.continueInActiveTicket
                                : undefined,
                            onOk: status.activeTicketTid
                                ? () => navigate(`/ticket/${status.activeTicketTid}`)
                                : undefined,
                        });
                        return false;
                    }
                    const activeTicketText =
                        status.maxActive === -1
                            ? SPECIAL_TICKET_UI_COPY.activeTicketCount.replace(
                                  '{count}',
                                  String(status.activeCount)
                              )
                            : SPECIAL_TICKET_UI_COPY.activeTicketCountWithLimit
                                  .replace('{count}', String(status.activeCount))
                                  .replace('{max}', String(status.maxActive));
                    channelLimitModal.error({
                        title: channel.name,
                        content: (
                            <>
                                <div>{SPECIAL_TICKET_UI_COPY.activeTicketLimitReached}</div>
                                <div style={{ marginTop: 8, fontWeight: 600 }}>
                                    {activeTicketText}
                                </div>
                            </>
                        ),
                    });
                    return false;
                }
            } catch {
                // 状态查询失败时不阻止用户尝试；创建接口仍会在服务端原子校验上限。
            }
            return true;
        },
        [channelLimitModal, navigate]
    );

    const channelLimitModalHolder = (
        <ConfigProvider
            theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm }}
        ></ConfigProvider>
    );

    useEffect(() => {
        let disposed = false;
        const openPreselectedTicket = async () => {
            if (isFeedbackSuggestionEntry) {
                return;
            }
            if (!preselectedType) {
                return;
            }

            if (!(await ensureSpecialChannelAvailable(preselectedType)) || disposed) {
                if (!disposed) setSelectedType(undefined);
                return;
            }

            setSelectedType(preselectedType);
            if (preselectedType === TicketType.MediaEvents) {
                if (queryMediaActivityFromEvent) {
                    setSelectedMediaActivityKey(queryMediaActivityFromEvent);
                    setIsModalOpen(true);
                    setIsMediaActivityModalOpen(false);
                    return;
                }
                setIsMediaActivityModalOpen(true);
                setIsModalOpen(false);
                return;
            }
            setIsModalOpen(true);
        };
        void openPreselectedTicket();
        return () => {
            disposed = true;
        };
    }, [
        ensureSpecialChannelAvailable,
        isFeedbackSuggestionEntry,
        preselectedType,
        queryMediaActivityFromEvent,
    ]);

    const handleTypeSelect = async (type: SelectableTicketType) => {
        if (!(await ensureSpecialChannelAvailable(type))) {
            setSelectedType(undefined);
            setIsModalOpen(false);
            return;
        }
        setSelectedType(type);
        if (type === TicketType.MediaEvents) {
            setIsMediaActivityModalOpen(true);
            setIsModalOpen(false);
            setSelectedMediaActivityKey(undefined);
            return;
        }
        setIsModalOpen(true);
    };

    const handleMediaActivitySelect = (activityKey: TicketFormInitialMediaActivityKey) => {
        setSelectedMediaActivityKey(activityKey);
        setIsMediaActivityModalOpen(false);
        setIsModalOpen(true);
    };

    const handleModalToggle = (open: boolean) => {
        setIsModalOpen(open);
        if (!open) {
            setIsMediaActivityModalOpen(false);
            setSelectedMediaActivityKey(undefined);
            if (fromFeedbackCenter) {
                navigate('/feedback');
                return;
            }
            setSelectedType(undefined);
        }
    };

    const handleMediaActivityModalToggle = (open: boolean) => {
        setIsMediaActivityModalOpen(open);
        if (!open && !isModalOpen) {
            if (fromFeedbackCenter) {
                navigate('/feedback');
                return;
            }
            setSelectedType(undefined);
            setSelectedMediaActivityKey(undefined);
        }
    };

    const mediaActivityCards: Array<{
        key: TicketFormInitialMediaActivityKey;
        title: string;
        summary: string;
        icon: React.ReactNode;
        color: string;
        shadow: string;
    }> = [
        {
            key: 'ECNET_LIKE',
            title: gLang('ticketList.quickInsertListTitle.ECNET_LIKE'),
            summary: gLang('ticketList.mediaEventSummary.ECNET_LIKE'),
            icon: <NotificationOutlined />,
            color: '#13C2C2',
            shadow: 'rgba(19, 194, 194, 0.28)',
        },
        {
            key: 'ECXHS_POST',
            title: gLang('ticketList.quickInsertListTitle.ECXHS_POST'),
            summary: gLang('ticketList.mediaEventSummary.ECXHS_POST'),
            icon: <EditOutlined />,
            color: '#FA8C16',
            shadow: 'rgba(250, 140, 22, 0.28)',
        },
        {
            key: 'CLOUD_MATERIAL',
            title: gLang('ticketList.quickInsertListTitle.CLOUD_MATERIAL'),
            summary: gLang('ticketList.mediaEventSummary.CLOUD_MATERIAL'),
            icon: <CloudOutlined />,
            color: '#2F54EB',
            shadow: 'rgba(47, 84, 235, 0.3)',
        },
        {
            key: 'OTHER',
            title: gLang('ticketList.quickInsertListTitle.OTHER'),
            summary: gLang('ticketList.mediaEventSummary.OTHER'),
            icon: <UploadOutlined />,
            color: '#52C41A',
            shadow: 'rgba(82, 196, 26, 0.3)',
        },
    ];

    if (isFeedbackSuggestionEntry) {
        return (
            <PageShell variant="standard">
                {channelLimitModalHolder}
                <PageHeader
                    variant="section"
                    title={gLang('ticketList.feedbackSuggestionEntryTitle')}
                    description={gLang('ticketList.feedbackSuggestionEntryDesc')}
                    back={{ to: '/feedback', label: gLang('feedback.title') }}
                />

                <Typography>
                    <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 16 }}
                        message={gLang('ticketList.feedbackSuggestionEntryTitle')}
                        description={gLang('ticketList.feedbackSuggestionEntryDesc')}
                    />

                    <TicketForm
                        setIsModalOpen={() => undefined}
                        initialType={TicketType.Suggestion}
                        hideTypeSelector
                    />
                </Typography>
            </PageShell>
        );
    }

    return (
        <PageShell variant="standard">
            {channelLimitModalHolder}
            <PageHeader
                variant="section"
                title={gLang('ticketList.heroTitle')}
                description={gLang('ticketList.heroSubtitle')}
                back={{
                    to: fromFeedbackCenter ? '/feedback' : '/ticket',
                    label: fromFeedbackCenter ? gLang('feedback.title') : gLang('ticketList.title'),
                }}
            />
            <Typography>
                {fromFeedbackCenter && (
                    <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 16 }}
                        message={gLang('ticketList.feedbackSuggestionEntryTitle')}
                        description={gLang('ticketList.feedbackSuggestionEntryDesc')}
                    />
                )}
                <TicketTypeSelector
                    groups={ticketTypeGroups}
                    value={selectedType}
                    onChange={setSelectedType}
                    onTypeSelect={handleTypeSelect}
                />
            </Typography>
            <ResponsiveModal
                size="standard"
                title={
                    fromFeedbackCenter && selectedType === TicketType.Suggestion
                        ? gLang('ticketList.feedbackSuggestionEntryAction')
                        : gLang('ticketList.newBtn')
                }
                open={isModalOpen}
                onCancel={() => handleModalToggle(false)}
                footer={null}
            >
                {selectedSpecialChannel ? (
                    <SpecialTicketForm
                        setIsModalOpen={handleModalToggle}
                        channel={selectedSpecialChannel}
                    />
                ) : (
                    selectedType && (
                        <TicketForm
                            setIsModalOpen={handleModalToggle}
                            initialType={selectedType as TicketType}
                            hideTypeSelector
                            initialMediaEvent={initialMediaEventForForm}
                            initialMediaActivityKey={
                                selectedType === TicketType.MediaEvents
                                    ? selectedMediaActivityKey
                                    : undefined
                            }
                        />
                    )
                )}
            </ResponsiveModal>
            <ResponsiveModal
                size="standard"
                title={gLang('ticketList.activity')}
                open={isMediaActivityModalOpen}
                onCancel={() => handleMediaActivityModalToggle(false)}
                footer={null}

                className={isDark ? 'dark-modal' : ''}
            >
                <Row gutter={[12, 12]}>
                    {mediaActivityCards.map(item => (
                        <Col key={item.key} xs={24} sm={12}>
                            <button
                                type="button"
                                onClick={() => handleMediaActivitySelect(item.key)}
                                className={`${ticketFormStyles.mediaCard} ${isDark ? ticketFormStyles.mediaCardDark : ''}`}
                                style={
                                    {
                                        ['--media-accent' as any]: item.color,
                                        ['--media-shadow' as any]: item.shadow,
                                    } as React.CSSProperties
                                }
                            >
                                <div
                                    className={ticketFormStyles.mediaCardIcon}
                                    style={{
                                        background: item.color,
                                        boxShadow: `0 4px 12px ${item.shadow}`,
                                    }}
                                >
                                    {item.icon}
                                </div>
                                <div className={ticketFormStyles.mediaCardContent}>
                                    <div className={ticketFormStyles.mediaCardTitle}>
                                        {item.title}
                                    </div>
                                    <div className={ticketFormStyles.mediaCardDesc}>
                                        {item.summary}
                                    </div>
                                </div>
                            </button>
                        </Col>
                    ))}
                </Row>
            </ResponsiveModal>
        </PageShell>
    );
};

export default TicketTypeSelect;
