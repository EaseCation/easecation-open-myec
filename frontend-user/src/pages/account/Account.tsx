// 我的游戏账号 —— 战绩个人中心入口页 + 多账号选择页

import { Button, Form, Input, Skeleton, Typography } from 'antd';
import { gLang } from '@common/language';
import React, { useEffect, useState } from 'react';
import { fetchData, submitData } from '@common/axiosConfig';
import { ltransMedia, ltransVip } from '@common/languageTrans';
import { PlayerBindListData } from '@ecuc/shared/types/player.types';
import { PageHeader, PageShell } from '@common/components/PageLayout';
import {
    PlusOutlined,
    QuestionCircleOutlined,
    RightOutlined,
    TeamOutlined,
    InfoCircleOutlined,
} from '@ant-design/icons';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import AccountRecoveryModal from './components/AccountRecoveryModal';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import { Link } from 'react-router';
import { BACKEND_DOMAIN } from '@common/global';
import styles from './Account.module.css';
import { ResponsiveModal } from '@common/components/Overlay';

const getAvatarUrl = (ecid: string, size = 64) =>
    `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=${size}`;

const Account = () => {
    usePageTitle();
    const { Paragraph } = Typography;
    const { getThemeColor, customTheme, isCustomThemeActive } = useTheme();
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBlackOrangeActive = isCustomThemeActive && customTheme === 'blackOrange';

    const { style: animationStyle } = useEnterAnimation('account');

    // ── Theme colors ──
    const textPrimary = getThemeColor({
        light: '#1f1f1f',
        dark: '#f5f5f5',
        custom: { blackOrange: palette.textPrimary },
    });
    const textSecondary = getThemeColor({
        light: '#595959',
        dark: '#bfbfbf',
        custom: { blackOrange: palette.textMuted },
    });
    const surfaceAlt = getThemeColor({
        light: '#fafafa',
        dark: '#1f1f1f',
        custom: { blackOrange: palette.surfaceAlt },
    });
    const border = getThemeColor({
        light: '#f0f0f0',
        dark: '#303030',
        custom: { blackOrange: palette.border },
    });
    const accent = getThemeColor({
        light: '#1677ff',
        dark: '#1677ff',
        custom: { blackOrange: palette.accent },
    });
    const accentSubtle = getThemeColor({
        light: 'rgba(22,119,255,0.1)',
        dark: 'rgba(22,119,255,0.16)',
        custom: {
            blackOrange: 'rgba(255,140,26,0.12)',
            whiteMinimal: 'rgba(17,17,17,0.08)',
        },
    });

    const [bindForm] = Form.useForm();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isFormDisabled, setIsFormDisabled] = useState(false);
    const [showRecoveryModal, setShowRecoveryModal] = useState(false);

    const [ecList, setEcList] = useState<PlayerBindListData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const fetchEcList = () => {
        setLoading(true);
        setError(false);
        fetchData({ url: '/ec/list', method: 'GET', data: {}, setData: setEcList })
            .then(() => setLoading(false))
            .catch(() => {
                setError(true);
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchEcList();
    }, []);

    const getBadgeText = (ec: PlayerBindListData): string => {
        if (ec.media !== 0) return ltransMedia(ec.media);
        if (ec.vip !== 0) return ltransVip(ec.vip);
        return '';
    };

    const getBadgeVisual = (ec: PlayerBindListData): { bg: string; color: string } => {
        if (isBlackOrangeActive) return { bg: 'rgba(255,138,0,0.15)', color: palette.accent };
        if (ec.media !== 0) return { bg: 'rgba(255,107,54,0.1)', color: '#ff6b36' };
        switch (ec.vip) {
            case 1:
                return { bg: 'rgba(82,196,26,0.1)', color: '#52c41a' };
            case 2:
                return { bg: 'rgba(22,119,255,0.1)', color: '#1677ff' };
            case 3:
                return { bg: 'rgba(114,46,209,0.1)', color: '#722ed1' };
            case 4:
                return { bg: 'rgba(250,173,20,0.1)', color: '#faad14' };
            default:
                return { bg: 'rgba(255,77,79,0.1)', color: '#ff4d4f' };
        }
    };

    let cardIndex = 0;

    return (
        <PageShell variant="standard">
            <PageHeader
                variant="center"
                title={gLang('ecList.title')}
                description={gLang('ecList.pageDescription')}
            />
            {loading ? (
                <Skeleton active paragraph={{ rows: 4 }} title={false} />
            ) : error ? (
                <div style={{ textAlign: 'center', padding: '80px 20px' }}>
                    <Typography.Title level={4} style={{ color: textPrimary }}>
                        {gLang('ecList.loadFailed')}
                    </Typography.Title>
                    <Paragraph style={{ color: textSecondary, marginBottom: 24 }}>
                        {gLang('ecList.loadFailedDesc')}
                    </Paragraph>
                    <Button type="primary" onClick={fetchEcList}>
                        {gLang('ecList.retry')}
                    </Button>
                </div>
            ) : (
                <div className={styles.page}>
                    {/* ── Action section header ── */}
                    <div style={animationStyle(cardIndex++)}>
                        <div className={styles.sectionHeader} style={{ marginBottom: 14 }}>
                            <div>
                                <h2 className={styles.sectionTitle} style={{ color: textPrimary }}>
                                    {gLang('ecList.actionSectionTitle')}
                                </h2>
                                <p className={styles.sectionDesc} style={{ color: textSecondary }}>
                                    {gLang('ecList.actionSectionDesc')}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* ── Action cards ── */}
                    <div style={animationStyle(cardIndex++)}>
                        <div className={styles.actionGrid}>
                            {/* Bind */}
                            <button
                                type="button"
                                className={styles.actionCard}
                                style={
                                    {
                                        background: surfaceAlt,
                                        border: `1px solid ${border}`,
                                        '--interactive-accent': accent,
                                    } as React.CSSProperties
                                }
                                onClick={() => setIsModalOpen(true)}
                            >
                                <div
                                    className={styles.actionIcon}
                                    style={{ background: accent, color: '#fff' }}
                                >
                                    <PlusOutlined />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <h3
                                        className={styles.actionTitle}
                                        style={{ color: textPrimary }}
                                    >
                                        {gLang('ecList.bindBtn')}
                                    </h3>
                                    <p
                                        className={styles.actionDesc}
                                        style={{ color: textSecondary }}
                                    >
                                        {gLang('ecList.bindCardDesc')}
                                    </p>
                                </div>
                            </button>

                            {/* Recovery */}
                            <button
                                type="button"
                                className={styles.actionCard}
                                style={
                                    {
                                        background: surfaceAlt,
                                        border: `1px solid ${border}`,
                                        '--interactive-accent': accent,
                                    } as React.CSSProperties
                                }
                                onClick={() => setShowRecoveryModal(true)}
                            >
                                <div
                                    className={styles.actionIcon}
                                    style={{ background: accentSubtle, color: accent }}
                                >
                                    <QuestionCircleOutlined />
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <h3
                                        className={styles.actionTitle}
                                        style={{ color: textPrimary }}
                                    >
                                        {gLang('ecDetail.accountRecovery.title')}
                                    </h3>
                                    <p
                                        className={styles.actionDesc}
                                        style={{ color: textSecondary }}
                                    >
                                        {gLang('ecList.recoveryCardDesc')}
                                    </p>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* ── Account list header ── */}
                    <div style={animationStyle(cardIndex++)}>
                        <div className={styles.sectionHeader}>
                            <div style={{ minWidth: 0 }}>
                                <h2 className={styles.sectionTitle} style={{ color: textPrimary }}>
                                    {gLang('ecList.listSectionTitle')}
                                </h2>
                                <p className={styles.sectionDesc} style={{ color: textSecondary }}>
                                    {gLang('ecList.listSectionDesc')}
                                </p>
                            </div>
                            {ecList.length > 0 && (
                                <span
                                    className={styles.sectionCount}
                                    style={{ background: accentSubtle, color: accent }}
                                >
                                    {ecList.length}
                                </span>
                            )}
                        </div>
                    </div>

                    {ecList.length === 0 ? (
                        <div style={animationStyle(cardIndex++)}>
                            <div
                                className={styles.emptyState}
                                style={{ background: surfaceAlt, border: `1px solid ${border}` }}
                            >
                                <div className={styles.emptyIcon} style={{ color: textSecondary }}>
                                    <TeamOutlined />
                                </div>
                                <h3 className={styles.emptyTitle} style={{ color: textPrimary }}>
                                    {gLang('ecList.emptyTitle')}
                                </h3>
                                <p className={styles.emptyDesc} style={{ color: textSecondary }}>
                                    {gLang('ecList.emptyDesc')}
                                </p>
                                <Button
                                    type="primary"
                                    icon={<PlusOutlined />}
                                    onClick={() => setIsModalOpen(true)}
                                    style={{
                                        borderRadius: 10,
                                        height: 40,
                                        fontWeight: 500,
                                        background: isBlackOrangeActive
                                            ? palette.accent
                                            : undefined,
                                        borderColor: isBlackOrangeActive
                                            ? palette.accent
                                            : undefined,
                                        color: isBlackOrangeActive
                                            ? palette.textPrimary
                                            : undefined,
                                    }}
                                >
                                    {gLang('ecList.bindBtn')}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className={styles.accountList}>
                            {ecList.map(ec => (
                                <div key={ec.ecid} style={animationStyle(cardIndex++)}>
                                    <Link
                                        to={'/account/' + ec.ecid}
                                        className={styles.accountCard}
                                        style={
                                            {
                                                background: surfaceAlt,
                                                border: `1px solid ${border}`,
                                                '--interactive-accent': accent,
                                            } as React.CSSProperties
                                        }
                                    >
                                        {/* Avatar — Minecraft head */}
                                        <AvatarHead ecid={ec.ecid} name={ec.name} />

                                        {/* Info */}
                                        <div className={styles.accountInfo}>
                                            <div
                                                className={styles.accountName}
                                                style={{ color: textPrimary }}
                                            >
                                                {ec.name}
                                            </div>
                                            <div className={styles.accountMeta}>
                                                <span
                                                    className={styles.accountEcid}
                                                    style={{ color: textSecondary }}
                                                >
                                                    ECID: {ec.ecid}
                                                </span>
                                            </div>
                                            <div className={styles.badgeRow}>
                                                {getBadgeText(ec) &&
                                                    (() => {
                                                        const v = getBadgeVisual(ec);
                                                        return (
                                                            <span
                                                                className={styles.badge}
                                                                style={{
                                                                    background: v.bg,
                                                                    color: v.color,
                                                                }}
                                                            >
                                                                {gLang(getBadgeText(ec))}
                                                            </span>
                                                        );
                                                    })()}
                                                {ec.vip === 888 && (
                                                    <span
                                                        className={styles.badge}
                                                        style={{
                                                            background: 'rgba(150,150,150,0.1)',
                                                            color: '#999',
                                                        }}
                                                    >
                                                        {gLang('loading')}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* The whole card is the link; the arrow only reinforces navigation. */}
                                        <div className={styles.ctaWrap}>
                                            <RightOutlined
                                                aria-hidden="true"
                                                className={styles.arrow}
                                                style={{ color: textSecondary }}
                                            />
                                        </div>
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ── Help section ── */}
                    <div style={animationStyle(cardIndex++)}>
                        <div
                            className={styles.helpSection}
                            style={{ background: surfaceAlt, border: `1px solid ${border}` }}
                        >
                            <InfoCircleOutlined
                                className={styles.helpIcon}
                                style={{ color: accent }}
                            />
                            <div className={styles.helpContent}>
                                <h3 className={styles.helpTitle} style={{ color: textPrimary }}>
                                    {gLang('ecList.helpTitle')}
                                </h3>
                                <p className={styles.helpText} style={{ color: textSecondary }}>
                                    {gLang('ecList.helpDesc')}
                                </p>
                            </div>
                            <Link
                                to="/ticket"
                                className={styles.helpAction}
                                style={{ color: accent }}
                            >
                                <span>{gLang('ecList.helpAction')}</span>
                                <RightOutlined aria-hidden="true" />
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Bind modal ── */}
            <ResponsiveModal
                size="compact"
                title={gLang('ecList.bindTitle')}
                open={isModalOpen}
                onCancel={() => setIsModalOpen(false)}
                cancelText={gLang('cancel')}
                okText={gLang('ecList.bindSubmit')}
                onOk={() => bindForm.submit()}
                confirmLoading={isFormDisabled}
            >
                <Typography>
                    <Paragraph style={{ color: textPrimary }}>
                        {gLang('ecList.bindIntro')}
                    </Paragraph>
                </Typography>
                <Form
                    form={bindForm}
                    name="basic"
                    onFinish={values => {
                        submitData({
                            data: { code: values.code },
                            url: '/ec/bind',
                            successMessage: 'success',
                            method: 'GET',
                            redirectTo: '/account',
                            setIsFormDisabled,
                            setIsModalOpen,
                        });
                    }}
                    layout="vertical"
                    autoComplete="off"
                    disabled={isFormDisabled}
                    preserve={false}
                >
                    <Form.Item
                        label={gLang('ecList.bindColumn')}
                        name="code"
                        rules={[
                            { required: true, message: gLang('required') },
                            { pattern: /^\d{6}$/, message: gLang('ecList.bindSixDigits') },
                        ]}
                    >
                        <Input
                            placeholder="123456"
                            style={{
                                background: surfaceAlt,
                                borderColor: border,
                                color: textPrimary,
                            }}
                        />
                    </Form.Item>
                </Form>
            </ResponsiveModal>

            {/* 找回账号弹窗 */}
            <AccountRecoveryModal
                open={showRecoveryModal}
                onCancel={() => setShowRecoveryModal(false)}
            />
        </PageShell>
    );
};

/** 账号卡片头像 — 使用 Minecraft 玩家头部渲染，加载失败时 fallback 到首字母 */
const AvatarHead: React.FC<{ ecid: string; name: string }> = ({ ecid, name }) => {
    const [error, setError] = useState(false);

    if (error) {
        const colors = [
            '#ff6b6b',
            '#ffa94d',
            '#ffd43b',
            '#69db7c',
            '#4dabf7',
            '#9775fa',
            '#f783ac',
        ];
        let hash = 0;
        for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
        const bg = colors[Math.abs(hash) % colors.length];
        return (
            <div className={styles.avatar} style={{ background: bg, color: '#fff' }}>
                {name.charAt(0).toUpperCase()}
            </div>
        );
    }

    return (
        <div className={styles.avatar} style={{ background: 'transparent', overflow: 'hidden' }}>
            <img
                src={getAvatarUrl(ecid, 96)}
                alt={name}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                onError={() => setError(true)}
            />
        </div>
    );
};

export default Account;
