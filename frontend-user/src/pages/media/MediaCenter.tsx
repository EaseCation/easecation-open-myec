import { useEffect, useState, type ComponentType, type CSSProperties, type FC } from 'react';
import { App, Badge, Button, Grid, Modal, Space } from 'antd';
import {
    ClusterOutlined,
    CalendarOutlined,
    FieldTimeOutlined,
    LinkOutlined,
    NumberOutlined,
    QqOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { fetchData } from '@common/axiosConfig';
import { TicketAccount } from '@ecuc/shared/types/ticket.types';
import { MediaListData, MediaStatus } from '@ecuc/shared/types/media.types';
import MediaApplyTicket from './components/media-ticket/MediaApplyTicket';
import MonthlyReviewTicket from './components/media-ticket/MonthlyReviewTicket';
import RebindingTicket from './components/media-ticket/RebindingTicket';
import { gLang } from '@common/language';
import { Link, useNavigate } from 'react-router';
import { IoDocumentText } from 'react-icons/io5';
import { RiAccountCircleFill, RiShoppingBag3Fill } from 'react-icons/ri';
import { FaBilibili } from 'react-icons/fa6';
import ErrorDisplay from '../../components/ErrorDisplay';
import usePageTitle from '@common/hooks/usePageTitle';
import { useTheme } from '@common/contexts/ThemeContext';
import dayjs from 'dayjs';
import styles from './MediaCenter.module.css';
import { buildEnterMotionStyle } from '@common/utils/motion';

const { useBreakpoint } = Grid;
const CONSOLE_BACKGROUND_POOL = [
    '/image/media/backgrounds/20211009-235358.png',
    '/image/media/backgrounds/20211009-235523.png',
    '/image/media/backgrounds/20211009-235528.png',
    '/image/media/backgrounds/Background@1x.png',
    '/image/media/backgrounds/mw.png',
    '/image/media/backgrounds/pit.png',
];
type DashboardPhase = 'closed' | 'opening' | 'open' | 'closing';

interface ActionCardBaseProps {
    title: string;
    icon: ComponentType<{ style?: CSSProperties }>;
    order?: number;
}

type ActionCardProps = ActionCardBaseProps &
    ({ to: string; onClick?: never } | { onClick: () => void; to?: never });

const ActionCard: FC<ActionCardProps> = props => {
    const { title, icon, order = 0 } = props;
    const IconComp = icon;
    const content = (
        <>
            <div className={styles.actionIcon}>
                <IconComp aria-hidden="true" />
            </div>
            <div className={styles.actionTitle}>{title}</div>
        </>
    );
    const style = buildEnterMotionStyle(order, {
        durationVar: 'var(--motion-duration-emphasis)',
        staggerVar: 'var(--motion-stagger-normal)',
    });

    return props.to !== undefined ? (
        <Link className={styles.actionCard} style={style} to={props.to}>
            {content}
        </Link>
    ) : (
        <button className={styles.actionCard} style={style} type="button" onClick={props.onClick}>
            {content}
        </button>
    );
};

const MediaCenter = () => {
    usePageTitle();

    const navigate = useNavigate();
    const { modal } = App.useApp();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    // 控制台主题跟随全局亮/暗模式（加载、错误与主界面一致）
    const { isDark } = useTheme();
    const consoleThemeClass = isDark ? styles.themeDark : styles.themeLight;
    const [selectedBackground, setSelectedBackground] = useState<string>('');

    const [isLoading, setIsLoading] = useState(true);
    const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
    const [isMonthModalOpen, setIsMonthModalOpen] = useState(false);
    const [updateECID, setUpdateECID] = useState(false);
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [dashboardPhase, setDashboardPhase] = useState<DashboardPhase>('closed');
    const [chooseGameList, setChooseGameList] = useState<TicketAccount[]>([]);
    const [ECID, setECID] = useState<string>('');
    const [mediaData, setMediaData] = useState<MediaListData>();
    const [groupData, setGroupData] = useState<any>(null);
    const [error, setError] = useState<boolean>(false);
    const isConsoleExpanded = dashboardPhase === 'opening' || dashboardPhase === 'open';
    const isDashboardMounted = dashboardPhase !== 'closed';

    const toggleDashboard = () => {
        setDashboardPhase(current =>
            current === 'closed' || current === 'closing' ? 'opening' : 'closing'
        );
    };

    const fetchMediaData = () => {
        setIsLoading(true);
        setError(false);
        let completedRequests = 0;
        const totalRequests = 3;
        const checkAllLoaded = () => {
            completedRequests += 1;
            if (completedRequests === totalRequests) {
                setIsLoading(false);
            }
        };

        fetchData({
            url: '/media/list',
            method: 'GET',
            data: {},
            setData: value => {
                setMediaData(value);
                setECID(value?.media?.ECID || '');
                checkAllLoaded();
                if (
                    value?.media?.id &&
                    [
                        MediaStatus.PendingReview,
                        MediaStatus.ExpiredCreator,
                        MediaStatus.ActiveCreator,
                        MediaStatus.ExcellentCreator,
                    ].includes(value.media.status as MediaStatus)
                ) {
                    fetchData({
                        url: '/media/getgroup',
                        method: 'POST',
                        data: { mediaID: value.media.id },
                        setData: groupValue => {
                            setGroupData(groupValue);
                        },
                    });
                }
            },
        }).catch(() => {
            setError(true);
            setIsLoading(false);
        });

        fetchData({
            url: '/ticket/chooseList',
            method: 'GET',
            data: { type: 'game' },
            setData: value => {
                setChooseGameList(value);
                checkAllLoaded();
            },
        }).catch(() => {
            setError(true);
            setIsLoading(false);
        });

        fetchData({
            url: '/user/info',
            method: 'GET',
            data: {},
            setData: _value => {
                checkAllLoaded();
            },
        }).catch(() => {
            setError(true);
            setIsLoading(false);
        });

        if (sessionStorage.getItem('openApplyModal') === '1') {
            setIsApplyModalOpen(true);
            sessionStorage.removeItem('openApplyModal');
        }
    };

    useEffect(() => {
        fetchMediaData();
    }, []);

    useEffect(() => {
        const shuffled = [...CONSOLE_BACKGROUND_POOL].sort(() => Math.random() - 0.5);
        let active = true;

        const tryLoad = (index: number) => {
            if (!active || index >= shuffled.length) {
                return;
            }
            const img = new Image();
            img.onload = () => {
                if (active) {
                    setSelectedBackground(shuffled[index]);
                }
            };
            img.onerror = () => {
                tryLoad(index + 1);
            };
            img.src = shuffled[index];
        };

        tryLoad(0);

        return () => {
            active = false;
        };
    }, []);

    if (isLoading) {
        return (
            <div
                className={`${styles.consoleRoot} ${consoleThemeClass}`}
                style={{ '--media-console-bg': `url('${selectedBackground}')` } as CSSProperties}
            >
                <div className={styles.loadingContainer}>
                    <div className={styles.loadingRing}></div>
                    <div className={styles.loadingText}>{gLang('mediaCenter.loadingText')}</div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div
                className={`${styles.consoleRoot} ${consoleThemeClass}`}
                style={{ '--media-console-bg': `url('${selectedBackground}')` } as CSSProperties}
            >
                <div className={styles.errorContainer}>
                    <ErrorDisplay onRetry={fetchMediaData} />
                </div>
            </div>
        );
    }

    const expireDateText = mediaData?.media?.expireDate
        ? dayjs(mediaData.media.expireDate).format('YYYY-MM-DD')
        : gLang('noExpiration');
    const lastReviewedText = mediaData?.media?.lastReviewed
        ? dayjs(mediaData.media.lastReviewed).format('YYYY-MM-DD')
        : gLang('notReviewed');

    const canShowExcellentGroup = mediaData?.media?.status === MediaStatus.ExcellentCreator;
    const isExcellentCreator = mediaData?.media?.status === MediaStatus.ExcellentCreator;
    const permissionLabel = isExcellentCreator
        ? gLang('mediaCenter.excellentMonthPermissionLabel')
        : gLang('mediaCenter.shopMonthPermissionLabel');
    const isPermissionStatus = [MediaStatus.ActiveCreator, MediaStatus.ExcellentCreator].includes(
        (mediaData?.media?.status ?? -1) as MediaStatus
    );
    const hasExpireDate = !!mediaData?.media?.expireDate;
    const notExpired = hasExpireDate
        ? dayjs(mediaData?.media?.expireDate).isAfter(dayjs().endOf('day'))
        : true;
    const hasMonthlyPermission = isPermissionStatus && notExpired;

    const handleApplyEPointsClick = () => {
        const mediaStatus = mediaData?.media?.status as MediaStatus | undefined;
        const canShowMonthlyAudit = () => {
            if (!mediaStatus) return false;
            return [
                MediaStatus.ExpiredCreator,
                MediaStatus.ActiveCreator,
                MediaStatus.ExcellentCreator,
            ].includes(mediaStatus);
        };

        if (mediaData?.is_media_member || canShowMonthlyAudit()) {
            setIsMonthModalOpen(true);
            return;
        }

        if (mediaStatus === MediaStatus.PendingReview || mediaData?.can_submit_ticket === false) {
            modal.warning({
                title: gLang('mediaAction.certInProgress'),
                content: gLang('mediaAction.checkTicketProgress'),
                okText: gLang('confirm'),
                cancelText: gLang('cancel'),
                onOk: () => navigate('/ticket'),
            });
            return;
        }

        setIsApplyModalOpen(true);
    };

    return (
        <>
            <div
                className={`${styles.consoleRoot} ${consoleThemeClass}`}
                style={
                    {
                        '--media-console-bg': `url('${selectedBackground}')`,
                    } as CSSProperties
                }
            >
                <div className={styles.consoleHeader}>
                    <h1 className={styles.consoleTitleCn}>{gLang('mediaCenter.title')}</h1>
                    <div className={styles.consoleTitleEn}>
                        {gLang('mediaCenter.nextGenConsole')}
                    </div>
                </div>

                <div className={styles.ePointCrystal}>
                    <div className={styles.crystalValue}>{mediaData?.media?.EBalance ?? 0}</div>
                    <div className={styles.crystalLabel}>{gLang('mediaUser.EBalance')}</div>
                </div>

                <div className={styles.consoleContent}>
                    <div
                        className={`${styles.mascotCore} ${isConsoleExpanded ? styles.coreActive : ''}`}
                    >
                        <button
                            type="button"
                            className={styles.coreButton}
                            onClick={toggleDashboard}
                            aria-label="open creator hologram"
                            aria-expanded={isConsoleExpanded}
                            aria-controls="media-hologram-dashboard"
                        >
                            <div className={styles.coreRings}>
                                <div className={styles.ringOuter} />
                                <div className={styles.ringInner} />
                            </div>
                            <img
                                src="/image/media-center.png"
                                alt=""
                                className={styles.mascotImg}
                            />
                        </button>
                        <div className={styles.coreHint}>
                            {isConsoleExpanded
                                ? gLang('mediaCenter.holoHintExpanded')
                                : gLang('mediaCenter.holoHint')}
                        </div>
                    </div>

                    {isDashboardMounted && (
                        <div
                            id="media-hologram-dashboard"
                            className={`${styles.hologramDashboard} ${
                                dashboardPhase === 'closing'
                                    ? styles.dashboardLeaving
                                    : styles.dashboardEntering
                            }`}
                            aria-hidden={dashboardPhase === 'closing'}
                            onAnimationEnd={event => {
                                if (event.target !== event.currentTarget) return;
                                setDashboardPhase(current => {
                                    if (current === 'opening') return 'open';
                                    if (current === 'closing') return 'closed';
                                    return current;
                                });
                            }}
                        >
                            <div className={styles.dashboardProfile}>
                                <div className={styles.profileHeader}>
                                    <div className={styles.profileName}>
                                        {mediaData?.media?.ECID || gLang('mediaCenter.title')}
                                    </div>
                                    <Badge
                                        status={hasMonthlyPermission ? 'success' : 'default'}
                                        text={
                                            <span
                                                style={{
                                                    color: hasMonthlyPermission
                                                        ? '#6ff5a2'
                                                        : '#a0aabf',
                                                    fontWeight: 600,
                                                }}
                                            >
                                                {hasMonthlyPermission
                                                    ? permissionLabel +
                                                      ' ' +
                                                      gLang('mediaCenter.permissionYes')
                                                    : permissionLabel +
                                                      ' ' +
                                                      gLang('mediaCenter.permissionNo')}
                                            </span>
                                        }
                                    />
                                </div>

                                <div className={styles.infoList}>
                                    <div className={styles.infoRow}>
                                        <div className={styles.infoKey}>
                                            <NumberOutlined /> {gLang('mediaUser.id')}
                                        </div>
                                        <div className={styles.infoValue}>
                                            {mediaData?.media?.id || 'N/A'}
                                        </div>
                                    </div>
                                    <div className={styles.infoRow}>
                                        <div className={styles.infoKey}>
                                            <QqOutlined /> {gLang('mediaUser.QQNumber')}
                                        </div>
                                        <div className={styles.infoValue}>
                                            {mediaData?.media?.QQNumber || gLang('unbound')}
                                        </div>
                                    </div>
                                    <div className={styles.infoRow}>
                                        <div className={styles.infoKey}>
                                            <CalendarOutlined /> {gLang('mediaUser.expireDate')}
                                        </div>
                                        <div className={styles.infoValue}>{expireDateText}</div>
                                    </div>
                                    <div className={styles.infoRow}>
                                        <div className={styles.infoKey}>
                                            <UserOutlined /> {gLang('mediaUser.ECID')}
                                        </div>
                                        <div className={styles.infoValue}>
                                            {mediaData?.media?.ECID || 'N/A'}
                                        </div>
                                    </div>
                                    <div className={styles.infoRow}>
                                        <div className={styles.infoKey}>
                                            <FieldTimeOutlined /> {gLang('mediaUser.lastReviewed')}
                                        </div>
                                        <div className={styles.infoValue}>{lastReviewedText}</div>
                                    </div>
                                    <div className={styles.infoRow}>
                                        <div className={styles.infoKey}>
                                            <LinkOutlined /> {gLang('mediaUser.link')}
                                        </div>
                                        <div className={styles.infoValue}>
                                            {mediaData?.media?.link ? (
                                                <Button
                                                    type="link"
                                                    href={mediaData.media.link}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className={styles.infoLink}
                                                >
                                                    {gLang('viewLink')}
                                                </Button>
                                            ) : (
                                                'N/A'
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={styles.dashboardActions}>
                                <ActionCard
                                    title={gLang('mediaList.lookGuidelines')}
                                    icon={IoDocumentText}
                                    order={0}
                                    to="/shop-guidelines"
                                />
                                <ActionCard
                                    title={gLang('mediaCenter.shopTitle')}
                                    icon={RiShoppingBag3Fill}
                                    order={1}
                                    to="/media/shop"
                                />
                                <ActionCard
                                    title={gLang('mediaAction.applyEPoints')}
                                    icon={FaBilibili}
                                    order={2}
                                    onClick={handleApplyEPointsClick}
                                />
                                <ActionCard
                                    title={gLang('mediaList.updateECIDTitle')}
                                    icon={RiAccountCircleFill}
                                    order={3}
                                    onClick={() => setUpdateECID(true)}
                                />
                                <ActionCard
                                    title={gLang('mediaCenter.groupApplyNode')}
                                    icon={ClusterOutlined}
                                    order={4}
                                    onClick={() => setIsGroupModalOpen(true)}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <Modal
                open={isGroupModalOpen}
                onCancel={() => setIsGroupModalOpen(false)}
                footer={null}
                width={isMobile ? '100vw' : 560}
                centered={!isMobile}
                className={`${isMobile ? styles.holoModalMobile : styles.holoModalDesktop}`}
                style={isMobile ? { top: 0, maxWidth: '100vw', paddingBottom: 0 } : undefined}
                styles={{
                    header: {
                        background: 'transparent',
                        borderBottom: '1px solid rgba(255,255,255,0.1)',
                        marginBottom: 16,
                    },
                    body: { padding: isMobile ? '16px 14px 24px' : '18px 20px 22px' },
                }}
                title={
                    <span className={styles.modalTitle}>
                        {gLang('mediaCenter.groupModalTitle')}
                    </span>
                }
            >
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    {(groupData?.shopgroup1 || groupData?.shopgroup2) && (
                        <div className={styles.infoRowGroup}>
                            <div className={styles.infoKey}>
                                {gLang('mediaCenter.joinGroupDesc')}
                            </div>
                            <div className={styles.infoValue}>
                                {groupData?.shopgroup1 && (
                                    <a
                                        href={groupData.shopgrouplink1}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.infoLinkPlain}
                                    >
                                        {groupData.shopgroup1}
                                    </a>
                                )}
                                {groupData?.shopgroup1 && groupData?.shopgroup2 && <span> | </span>}
                                {groupData?.shopgroup2 && (
                                    <a
                                        href={groupData.shopgrouplink2}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.infoLinkPlain}
                                    >
                                        {groupData.shopgroup2}
                                    </a>
                                )}
                            </div>
                        </div>
                    )}

                    {canShowExcellentGroup && groupData?.status3group && (
                        <div className={styles.infoRowGroup}>
                            <div className={styles.infoKey}>
                                {gLang('mediaCenter.joinstatus3groupDesc')}
                            </div>
                            <div className={styles.infoValue}>
                                <a
                                    href={groupData.status3grouplink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={styles.infoLinkPlain}
                                >
                                    {groupData.status3group}
                                </a>
                            </div>
                        </div>
                    )}

                    {!groupData?.shopgroup1 &&
                        !groupData?.shopgroup2 &&
                        !(canShowExcellentGroup && groupData?.status3group) && (
                            <div className={styles.infoRowGroup}>
                                <div className={styles.infoKey}>
                                    {gLang('mediaCenter.groupNoData')}
                                </div>
                            </div>
                        )}
                </Space>
            </Modal>

            <MediaApplyTicket
                isOpen={isApplyModalOpen}
                onClose={() => setIsApplyModalOpen(false)}
                chooseGameList={chooseGameList}
            />

            <MonthlyReviewTicket
                isOpen={isMonthModalOpen}
                onClose={() => setIsMonthModalOpen(false)}
                ECID={ECID}
                platform={mediaData?.media?.mpa?.split('-')[0]}
            />

            <RebindingTicket
                isOpen={updateECID}
                onClose={() => setUpdateECID(false)}
                ECID={ECID}
                chooseGameList={chooseGameList}
            />
        </>
    );
};

export default MediaCenter;
