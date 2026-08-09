import React, { useEffect, useRef, useState } from 'react';
import { App, Alert, Button, Form, Input, Radio, Select, Upload } from 'antd';
import { CheckCircleFilled, DownOutlined, UploadOutlined } from '@ant-design/icons';
import { submitData, fetchData } from '../../../../axiosConfig';
import { useUploadProps } from '@common/utils/uploadUtils';
import AccountMatchingFormItem from '../../../../components/AccountMatchingFormItem';
import { TicketAccount } from '@ecuc/shared/types/ticket.types';
import {
    buildSpecialTicketChannelDescription,
    buildSpecialTicketFirstRoundNotices,
    SPECIAL_TICKET_UI_COPY,
    SpecialTicketChannel,
} from '@ecuc/shared/constants/special-ticket-channel.constants';
import { gLang } from '@common/language';
import useDarkMode from '@common/hooks/useDarkMode';

type Props = {
    channel: SpecialTicketChannel;
    setIsModalOpen: (open: boolean) => void;
};

type SpecialTicketChannelStatus = {
    activeCount: number;
    maxActive: number;
    canSubmit: boolean;
    blockReason?: 'creator-active-ticket' | 'channel-active-limit';
    activeTicketTid?: number;
    reservationEnabled: boolean;
    reservationExpiresAt?: number;
};

const renderRichNotice = (notice: string, emphasisColor: string): React.ReactNode =>
    notice.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
        const isEmphasized = part.startsWith('**') && part.endsWith('**');
        return isEmphasized ? (
            <strong key={index} style={{ color: emphasisColor, fontWeight: 700 }}>
                {part.slice(2, -2)}
            </strong>
        ) : (
            <React.Fragment key={index}>{part}</React.Fragment>
        );
    });

const SpecialNoticeChecklist: React.FC<{
    notices: readonly string[];
    onSelectionChange: (selected: Set<number>) => void;
}> = ({ notices, onSelectionChange }) => {
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const isDarkMode = useDarkMode();
    const colors = isDarkMode
        ? {
              text: '#f0f0f0',
              background: '#141414',
              border: '#434343',
              checkedBackground: '#1d3712',
              checkedBorder: '#7cb305',
              checkedIcon: '#95de64',
              uncheckedIcon: '#8c8c8c',
              emphasis: '#ff7875',
          }
        : {
              text: '#262626',
              background: '#fafafa',
              border: '#d9d9d9',
              checkedBackground: '#f6ffed',
              checkedBorder: '#95de64',
              checkedIcon: '#52c41a',
              uncheckedIcon: '#bfbfbf',
              emphasis: '#cf1322',
          };

    const toggle = (index: number) => {
        setSelected(previous => {
            const next = new Set(previous);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            onSelectionChange(next);
            return next;
        });
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notices.map((notice, index) => {
                const checked = selected.has(index);
                return (
                    <button
                        type="button"
                        key={`${notice}-${index}`}
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggle(index)}
                        style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 10,
                            padding: '13px 14px',
                            textAlign: 'left',
                            lineHeight: 1.65,
                            color: colors.text,
                            background: checked ? colors.checkedBackground : colors.background,
                            border: `1px solid ${checked ? colors.checkedBorder : colors.border}`,
                            borderRadius: 10,
                            cursor: 'pointer',
                            transition:
                                'color var(--motion-duration-fast) var(--motion-ease-standard), background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard)',
                        }}
                    >
                        <CheckCircleFilled
                            style={{
                                marginTop: 3,
                                color: checked ? colors.checkedIcon : colors.uncheckedIcon,
                                fontSize: 'var(--ec-font-lg)',
                            }}
                        />
                        <span>{renderRichNotice(notice, colors.emphasis)}</span>
                    </button>
                );
            })}
        </div>
    );
};

const ScrollableSpecialNoticeChecklist: React.FC<{
    notices: readonly string[];
    onSelectionChange: (selected: Set<number>) => void;
}> = ({ notices, onSelectionChange }) => {
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [hasMoreBelow, setHasMoreBelow] = useState(false);
    const isDarkMode = useDarkMode();

    const updateScrollHint = React.useCallback(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const remainingScroll =
            container.scrollHeight - container.scrollTop - container.clientHeight;
        setHasMoreBelow(remainingScroll > 4);
    }, []);

    useEffect(() => {
        const frame = window.requestAnimationFrame(updateScrollHint);
        const container = scrollContainerRef.current;
        const resizeObserver = container ? new ResizeObserver(updateScrollHint) : undefined;
        if (container && resizeObserver) resizeObserver.observe(container);
        window.addEventListener('resize', updateScrollHint);

        return () => {
            window.cancelAnimationFrame(frame);
            resizeObserver?.disconnect();
            window.removeEventListener('resize', updateScrollHint);
        };
    }, [notices, updateScrollHint]);

    const scrollFurther = () => {
        scrollContainerRef.current?.scrollBy({ top: 180, behavior: 'smooth' });
    };

    return (
        <div style={{ position: 'relative' }}>
            <div
                ref={scrollContainerRef}
                onScroll={updateScrollHint}
                style={{
                    maxHeight: 'calc(100vh - 260px)',
                    overflowY: 'auto',
                    paddingRight: 4,
                }}
            >
                <SpecialNoticeChecklist notices={notices} onSelectionChange={onSelectionChange} />
            </div>
            {hasMoreBelow && (
                <div
                    style={{
                        position: 'absolute',
                        right: 4,
                        bottom: 0,
                        left: 0,
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'flex-end',
                        height: 72,
                        paddingBottom: 8,
                        pointerEvents: 'none',
                        background: isDarkMode
                            ? 'linear-gradient(to bottom, rgba(20, 20, 20, 0), #141414 72%)'
                            : 'linear-gradient(to bottom, rgba(255, 255, 255, 0), #ffffff 72%)',
                    }}
                >
                    <button
                        type="button"
                        onClick={scrollFurther}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '5px 12px',
                            color: isDarkMode ? '#d9d9d9' : '#595959',
                            background: isDarkMode ? '#262626' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#595959' : '#d9d9d9'}`,
                            borderRadius: 999,
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
                            cursor: 'pointer',
                            pointerEvents: 'auto',
                        }}
                    >
                        <DownOutlined />
                        <span>{SPECIAL_TICKET_UI_COPY.scrollForMore}</span>
                    </button>
                </div>
            )}
        </div>
    );
};

const SpecialTicketForm: React.FC<Props> = ({ channel, setIsModalOpen }) => {
    const [form] = Form.useForm();
    const { modal } = App.useApp();
    const { message: messageApi } = App.useApp();
    const [boundAccounts, setBoundAccounts] = useState<TicketAccount[]>([]);
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [channelStatus, setChannelStatus] = useState<SpecialTicketChannelStatus>();
    const accountMode = Form.useWatch('accountMode', form) as 'bound' | 'unbound' | undefined;
    const consentRef = useRef<Set<number>>(new Set());
    const { uploadProps } = useUploadProps(10, uploadedFiles, setUploadedFiles, setIsUploading);

    useEffect(() => {
        fetchData<TicketAccount[]>({
            url: '/ticket/chooseList',
            method: 'GET',
            data: { type: 'game' },
            setData: data => setBoundAccounts(Array.isArray(data) ? data : []),
        }).catch(() => setBoundAccounts([]));
    }, []);

    useEffect(() => {
        setChannelStatus(undefined);
        fetchData<SpecialTicketChannelStatus>({
            url: '/ticket/special-channel-reservation',
            method: 'POST',
            data: { type: channel.code },
            setData: setChannelStatus,
        }).catch(() => setChannelStatus(undefined));
    }, [channel.code]);

    const confirmNotices = (
        title: string,
        notices: readonly string[],
        options: { okText?: string } = {}
    ) =>
        new Promise<boolean>(resolve => {
            consentRef.current = new Set();
            modal.confirm({
                title,
                centered: true,
                maskClosable: false,
                content: (
                    <ScrollableSpecialNoticeChecklist
                        notices={notices}
                        onSelectionChange={selected => {
                            consentRef.current = selected;
                        }}
                    />
                ),
                okText: options.okText ?? gLang('ticketList.submit'),
                cancelText: gLang('cancel'),
                onOk: () => {
                    if (consentRef.current.size !== notices.length) {
                        messageApi.error(SPECIAL_TICKET_UI_COPY.confirmAll);
                        return Promise.reject(new Error(SPECIAL_TICKET_UI_COPY.confirmAll));
                    }
                    resolve(true);
                },
                onCancel: () => resolve(false),
            });
        });

    const handleSubmit = async (values: Record<string, unknown>) => {
        if (channelStatus && !channelStatus.canSubmit) {
            messageApi.error(
                channelStatus.blockReason === 'creator-active-ticket'
                    ? SPECIAL_TICKET_UI_COPY.creatorActiveTicketExists
                    : SPECIAL_TICKET_UI_COPY.activeTicketLimitReached
            );
            return;
        }
        const firstRound = buildSpecialTicketFirstRoundNotices(channel);
        const confirmationRoundCount = channel.finalConfirmationNotice ? 3 : 2;
        const firstConfirmed = await confirmNotices(
            SPECIAL_TICKET_UI_COPY.firstRoundTitle.replace(
                '{count}',
                String(confirmationRoundCount)
            ),
            firstRound
        );
        if (!firstConfirmed) return;
        const secondConfirmed = await confirmNotices(
            SPECIAL_TICKET_UI_COPY.secondRoundTitle.replace(
                '{count}',
                String(confirmationRoundCount)
            ),
            channel.notices
        );
        if (!secondConfirmed) return;
        if (channel.finalConfirmationNotice) {
            const finalConfirmed = await confirmNotices(
                SPECIAL_TICKET_UI_COPY.finalConfirmationTitle,
                [channel.finalConfirmationNotice],
                {
                    okText: SPECIAL_TICKET_UI_COPY.finalConfirmationSubmit,
                }
            );
            if (!finalConfirmed) return;
        }

        setIsSubmitting(true);
        try {
            const templateValues = channel.templateFields.map((_, index) =>
                String(values[`template_${index}`] ?? '').trim()
            );
            await submitData({
                data: {
                    type: channel.code,
                    account: accountMode === 'bound' ? values.account : '',
                    target:
                        accountMode === 'unbound' ? values.targetChoose || values.target || '' : '',
                    title: values.title,
                    files: uploadedFiles,
                    specialTicket: {
                        accountMode,
                        templateValues,
                        firstRoundAcknowledgements: firstRound.map(() => true),
                        secondRoundAcknowledgements: channel.notices.map(() => true),
                        ...(channel.finalConfirmationNotice ? { finalAcknowledgement: true } : {}),
                    },
                },
                url: '/ticket/new',
                redirectTo: '/ticket?submitted=1',
                successMessage: 'ticketList.success',
                method: 'POST',
                setIsFormDisabled: setIsSubmitting,
                setIsModalOpen,
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const activeTicketText = channelStatus
        ? channelStatus.maxActive === -1
            ? SPECIAL_TICKET_UI_COPY.activeTicketCount.replace(
                  '{count}',
                  String(channelStatus.activeCount)
              )
            : SPECIAL_TICKET_UI_COPY.activeTicketCountWithLimit
                  .replace('{count}', String(channelStatus.activeCount))
                  .replace('{max}', String(channelStatus.maxActive))
        : undefined;
    const channelAtLimit = channelStatus?.canSubmit === false;

    return (
        <>
            <Alert
                type={channelAtLimit ? 'error' : 'warning'}
                showIcon
                style={{ marginBottom: 16 }}
                message={channel.name}
                description={
                    <>
                        <div>{buildSpecialTicketChannelDescription(channel)}</div>
                        {activeTicketText && (
                            <div style={{ marginTop: 6, fontWeight: 600 }}>{activeTicketText}</div>
                        )}
                        {channelStatus?.reservationEnabled &&
                            channelStatus.reservationExpiresAt && (
                                <div style={{ marginTop: 4 }}>
                                    {SPECIAL_TICKET_UI_COPY.reservationNotice}
                                </div>
                            )}
                        {channelAtLimit && (
                            <div style={{ marginTop: 4 }}>
                                {channelStatus?.blockReason === 'creator-active-ticket'
                                    ? SPECIAL_TICKET_UI_COPY.creatorActiveTicketExists
                                    : SPECIAL_TICKET_UI_COPY.activeTicketLimitReached}
                            </div>
                        )}
                    </>
                }
            />
            <Form
                form={form}
                layout="vertical"
                initialValues={{ type: channel.code, accountMode: 'bound' }}
                onFinish={handleSubmit}
                disabled={isSubmitting}
            >
                <Form.Item name="type" hidden>
                    <Input />
                </Form.Item>
                <Form.Item
                    name="accountMode"
                    label={SPECIAL_TICKET_UI_COPY.accountChoice}
                    rules={[{ required: true, message: gLang('required') }]}
                >
                    <Radio.Group>
                        <Radio value="bound">{SPECIAL_TICKET_UI_COPY.boundAccount}</Radio>
                        <Radio value="unbound">{SPECIAL_TICKET_UI_COPY.unboundAccount}</Radio>
                    </Radio.Group>
                </Form.Item>
                {accountMode === 'bound' ? (
                    <Form.Item
                        name="account"
                        label={SPECIAL_TICKET_UI_COPY.boundAccount}
                        rules={[{ required: true, message: gLang('required') }]}
                    >
                        <Select
                            options={boundAccounts.map(account => ({
                                value: account.id,
                                label: account.display,
                            }))}
                        />
                    </Form.Item>
                ) : (
                    <AccountMatchingFormItem
                        name="target"
                        chooseFieldName="targetChoose"
                        chooseRequired
                        label={SPECIAL_TICKET_UI_COPY.unboundAccount}
                        extra={SPECIAL_TICKET_UI_COPY.unboundAccountHint}
                        requiredMessage={gLang('required')}
                    />
                )}
                <Form.Item
                    name="title"
                    label={SPECIAL_TICKET_UI_COPY.specialTitle}
                    extra={SPECIAL_TICKET_UI_COPY.specialTitleHint}
                    rules={[
                        { required: true, message: gLang('required') },
                        { max: 20, message: gLang('ticketList.titleTooLong') },
                    ]}
                >
                    <Input maxLength={20} showCount />
                </Form.Item>
                {channel.templateFields.map((field, index) => (
                    <Form.Item
                        key={field}
                        name={`template_${index}`}
                        label={field}
                        rules={[{ required: true, whitespace: true, message: gLang('required') }]}
                    >
                        <Input.TextArea autoSize={{ minRows: 3 }} />
                    </Form.Item>
                ))}
                <Form.Item
                    name="files"
                    label={gLang('ticketList.attachments')}
                    valuePropName="fileList"
                    getValueFromEvent={event =>
                        Array.isArray(event) ? event : event?.fileList || []
                    }
                >
                    <Upload {...uploadProps}>
                        <Button
                            icon={<UploadOutlined />}
                            loading={isUploading}
                            disabled={isUploading}
                        >
                            {isUploading ? gLang('files.uploadingText') : gLang('files.btn')}
                        </Button>
                    </Upload>
                </Form.Item>
                <Button
                    type="primary"
                    htmlType="submit"
                    disabled={isUploading || isSubmitting || channelAtLimit}
                >
                    {gLang('ticketList.submit')}
                </Button>
            </Form>
        </>
    );
};

export default SpecialTicketForm;
