import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Space } from 'antd';
import {
    CheckCircleFilled,
    ClockCircleOutlined,
    VerticalAlignBottomOutlined,
} from '@ant-design/icons';
import { gLang } from '@common/language';
import CloudMaterialAgreementContent from './CloudMaterialAgreementContent';
import styles from './CloudMaterialAgreementModal.module.css';
import { ResponsiveModal } from '@common/components/Overlay';

const READ_SECONDS = 30;
const SCROLL_THRESHOLD = 24;
const AGREEMENT_GUIDE_LINK = 'https://ningboesh.feishu.cn/wiki/Ndsdw7dgcicYdTk415PcVPDanTf';

interface CloudMaterialAgreementModalProps {
    open: boolean;
    isDark?: boolean;
    onCancel: () => void;
    onConfirm: (confirmationText: string) => void;
}

const CloudMaterialAgreementModal: React.FC<CloudMaterialAgreementModalProps> = ({
    open,
    isDark = false,
    onCancel,
    onConfirm,
}) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
    const [remainingSeconds, setRemainingSeconds] = useState(READ_SECONDS);
    const [readTimeComplete, setReadTimeComplete] = useState(false);
    const [confirmInput, setConfirmInput] = useState('');

    const expectedConfirmText = useMemo(
        () => gLang('ticketList.cloudMaterialAgreement.confirmInputExpected'),
        []
    );
    const canInput = hasScrolledToBottom && readTimeComplete;
    const isConfirmMatched = confirmInput === expectedConfirmText;

    const checkScrollPosition = useCallback(() => {
        const el = scrollRef.current;
        if (!el) {
            return;
        }
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= SCROLL_THRESHOLD;
        if (atBottom) {
            setHasScrolledToBottom(true);
        }
    }, []);

    const resetState = useCallback(() => {
        setHasScrolledToBottom(false);
        setRemainingSeconds(READ_SECONDS);
        setReadTimeComplete(false);
        setConfirmInput('');
    }, []);

    useEffect(() => {
        if (!open) {
            return;
        }
        resetState();
    }, [open, resetState]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const timer = window.setInterval(() => {
            setRemainingSeconds(prev => {
                if (prev <= 1) {
                    window.clearInterval(timer);
                    setReadTimeComplete(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => window.clearInterval(timer);
    }, [open]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const rafId = window.requestAnimationFrame(() => {
            checkScrollPosition();
        });

        return () => window.cancelAnimationFrame(rafId);
    }, [open, checkScrollPosition]);

    useEffect(() => {
        if (!canInput) {
            setConfirmInput('');
        }
    }, [canInput]);

    const handleScroll = () => {
        checkScrollPosition();
    };

    const handleOk = () => {
        if (!isConfirmMatched) {
            return;
        }
        onConfirm(confirmInput);
    };

    const handleAutoFill = () => {
        setConfirmInput(expectedConfirmText);
    };

    return (
        <ResponsiveModal
            size="standard"
            title={gLang('ticketList.cloudMaterialAgreement.title')}
            open={open}
            onCancel={onCancel}
            onOk={handleOk}
            okText={gLang('ticketList.cloudMaterialAgreement.okText')}
            cancelText={gLang('cancel')}
            okButtonProps={{ disabled: !canInput || !isConfirmMatched }}
        >
            <div
                ref={scrollRef}
                className={`${styles.agreementBody} ${isDark ? styles.agreementBodyDark : ''}`}
                onScroll={handleScroll}
            >
                <CloudMaterialAgreementContent isDark={isDark} />
            </div>

            <div className={`${styles.statusBar} ${isDark ? styles.statusBarDark : ''}`}>
                <div className={styles.statusItem}>
                    {hasScrolledToBottom ? (
                        <CheckCircleFilled
                            className={isDark ? styles.statusDoneDark : styles.statusDone}
                        />
                    ) : (
                        <VerticalAlignBottomOutlined />
                    )}
                    <span>
                        {hasScrolledToBottom
                            ? gLang('ticketList.cloudMaterialAgreement.scrollDone')
                            : gLang('ticketList.cloudMaterialAgreement.scrollPending')}
                    </span>
                </div>
                <div className={styles.statusItem}>
                    {readTimeComplete ? (
                        <CheckCircleFilled
                            className={isDark ? styles.statusDoneDark : styles.statusDone}
                        />
                    ) : (
                        <ClockCircleOutlined />
                    )}
                    <span>
                        {readTimeComplete
                            ? gLang('ticketList.cloudMaterialAgreement.readTimeDone')
                            : gLang('ticketList.cloudMaterialAgreement.readTimePending', {
                                  seconds: String(remainingSeconds),
                              })}
                    </span>
                </div>
            </div>

            <div className={styles.inputWrap}>
                <div className={`${styles.inputHint} ${isDark ? styles.inputHintDark : ''}`}>
                    {gLang('ticketList.cloudMaterialAgreement.confirmInputHintPrefix')}
                    <a
                        href={AGREEMENT_GUIDE_LINK}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.agreementLink}
                    >
                        {gLang('ticketList.cloudMaterialAgreement.confirmInputLinkText')}
                    </a>
                </div>
                <Space.Compact className={styles.inputRow}>
                    <Input
                        value={confirmInput}
                        disabled={!canInput}
                        placeholder={gLang(
                            'ticketList.cloudMaterialAgreement.confirmInputPlaceholder'
                        )}
                        onChange={e => setConfirmInput(e.target.value)}
                    />
                    <Button disabled={!canInput} onClick={handleAutoFill}>
                        {gLang('ticketList.cloudMaterialAgreement.confirmInputAutoFill')}
                    </Button>
                </Space.Compact>
                {!canInput && (
                    <div
                        className={`${styles.inputHintSecondary} ${isDark ? styles.inputHintDark : ''}`}
                    >
                        {gLang('ticketList.cloudMaterialAgreement.confirmInputDisabledHint')}
                    </div>
                )}
                {canInput && confirmInput.length > 0 && !isConfirmMatched && (
                    <div className={styles.inputError}>
                        {gLang('ticketList.cloudMaterialAgreement.confirmInputMismatch')}
                    </div>
                )}
            </div>
        </ResponsiveModal>
    );
};

export default CloudMaterialAgreementModal;
