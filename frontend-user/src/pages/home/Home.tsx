// MyEC 首页

import React, { useEffect, useRef, useState } from 'react';
import { App, Modal, List, Skeleton, Button } from 'antd';
import './Home.css';
import { useLocation, useSearchParams } from 'react-router';
import { FaBilibili, FaGamepad } from 'react-icons/fa6';
import { BsBarChartFill } from 'react-icons/bs';
import { HiOutlineClipboardList } from 'react-icons/hi';
import {
    AppstoreOutlined,
    ArrowRightOutlined,
    AuditOutlined,
    CalendarOutlined,
    GithubOutlined,
    MessageOutlined,
} from '@ant-design/icons';
import { useTheme } from '@common/contexts/ThemeContext';
import { gLang } from '@common/language';
import CardItem, { CardItemGrid } from '@common/components/CardItem/CardItem';
import { useNavigate } from 'react-router';
import { PageShell } from '@common/components/PageLayout';
import { FaUsers } from 'react-icons/fa';
import { IoDocumentText } from 'react-icons/io5';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import {
    AnnouncementCard,
    AnnouncementModal,
    HistoryAnnouncementModal,
    useAnnouncement,
} from '@common/components/Announcement';
import usePageTitle from '@common/hooks/usePageTitle';
import { fetchData } from '@common/axiosConfig';
import { switchDomain } from '@common/utils/crossDomainSwitch';
import { PlayerBindListData } from '@ecuc/shared/types/player.types';
import { useEnterAnimation } from '@common/hooks/useEnterAnimation';
import HomeSplash from './HomeSplash';
import useReducedMotion from '@common/hooks/useReducedMotion';
import RecruitmentDrawer from './RecruitmentDrawer';

const GITHUB_REPOSITORY_URL = 'https://github.com/EaseCation/easecation-open-user-center';
const HERO_ROTATION_INTERVAL = 6500;

type HeroSlide = {
    key: string;
    badge: string;
    title: string;
    description: string;
    accent: string;
    actionLabel?: string;
    wordmark?: boolean;
    visualClassName?: string;
    onClick?: () => void | Promise<void>;
};

type HomeEntrySectionProps = {
    title: string;
    description: string;
    children: React.ReactNode;
    fullWidth?: boolean;
};

const HomeEntrySection = ({
    title,
    description,
    children,
    fullWidth = false,
}: HomeEntrySectionProps) => (
    <section className="ec-home-entry-section">
        <div className="ec-home-entry-heading">
            <h2>{title}</h2>
            <p>{description}</p>
        </div>
        <CardItemGrid className={fullWidth ? 'ec-home-entry-grid--wide' : undefined}>
            {children}
        </CardItemGrid>
    </section>
);

const getRandomHeroSlideIndex = (slideCount: number, currentIndex?: number) => {
    if (slideCount <= 1) {
        return 0;
    }

    const nextIndex = Math.floor(Math.random() * slideCount);
    if (nextIndex !== currentIndex) {
        return nextIndex;
    }

    return (nextIndex + 1) % slideCount;
};

const isFrontendMaintenanceMode =
    import.meta.env.VITE_MAINTENANCE_MODE === 'true' ||
    import.meta.env.VITE_MAINTENANCE_MODE === '1';

const Home: React.FC = () => {
    usePageTitle(); // 使用页面标题管理Hook

    const navigate = useNavigate();
    const location = useLocation();
    const { message: messageApi } = App.useApp();

    // 用于 AutoDo 的跨域切换函数，支持动态目标类型
    const handleCrossDomainSwitchForAutoDo = async (targetPath: string, targetType: string) => {
        const normalizedType = targetType.trim();
        if (normalizedType !== 'user' && normalizedType !== 'admin') {
            return;
        }
        await switchDomain({ type: normalizedType, path: targetPath });
    };

    useEffect(() => {
        // 检查是否从管理端切换过来，并保存管理端路径
        const params = new URLSearchParams(location.search);
        const adminReturnPath = params.get('admin_return_path');
        if (adminReturnPath) {
            try {
                localStorage.setItem('admin_last_path', adminReturnPath);

                // 清理 URL 参数（可选，避免刷新页面时重复保存）
                const newUrl = new URL(window.location.href);
                newUrl.searchParams.delete('admin_return_path');
                window.history.replaceState({}, '', newUrl.toString());
            } catch {
                // 忽略保存失败的情况
            }
        }

        // 检查并处理 AutoDo
        const autoDo = localStorage.getItem('AutoDo');
        if (autoDo) {
            // 解析 GOTO 函数：GOTO(admin,/wiki-bindings) 或 GOTO(user,/)
            // 使用更宽松的正则表达式，支持路径中包含引号和特殊字符
            // 先找到最后一个 )，然后向前匹配
            const lastParenIndex = autoDo.lastIndexOf(')');
            if (lastParenIndex === -1) {
                localStorage.removeItem('AutoDo');
                return;
            }
            const beforeParen = autoDo.substring(0, lastParenIndex);
            const gotoMatch = beforeParen.match(/^GOTO\(([^,]+),\s*(.+)$/);
            if (gotoMatch) {
                let [, targetType, targetPath] = gotoMatch;
                // 处理转义的引号：将 \" 还原为 "
                targetPath = targetPath.replace(/\\"/g, '"');

                const trimmedType = targetType.trim();
                // 去除 localStorage 中的 AutoDo
                localStorage.removeItem('AutoDo');

                // 本页面属于用户端，目标为 user 则站内跳转，否则跨域跳转（如 admin）
                if (trimmedType === 'user') {
                    navigate(targetPath);
                } else {
                    handleCrossDomainSwitchForAutoDo(targetPath, trimmedType);
                }
            } else {
                // 如果不是 GOTO 函数，清除 AutoDo
                localStorage.removeItem('AutoDo');
            }
        }
    }, []);

    const { style: animationStyle, delay: animationDelay } = useEnterAnimation('home');
    const { getThemeColor, customTheme, isCustomThemeActive } = useTheme();

    const customPalette =
        isCustomThemeActive && customTheme ? CUSTOM_THEME_PALETTES[customTheme] : null;

    const createAccent = (light: string, dark: string, customValue?: string) => {
        if (customPalette) {
            return customValue ?? customPalette.accent;
        }

        return getThemeColor({ light, dark });
    };

    const {
        announcements,
        latestActiveAnnouncement,
        isAnnouncementModalVisible,
        isHistoryModalVisible,
        popupSetting,
        setIsAnnouncementModalVisible,
        setIsHistoryModalVisible,
        setPopupSetting,
    } = useAnnouncement();

    // 年度报告选择模态框
    const [isAnnualReportModalVisible, setIsAnnualReportModalVisible] = useState(false);
    const [isWeeklyReportModalVisible, setIsWeeklyReportModalVisible] = useState(false);
    const [isRecruitmentDrawerVisible, setIsRecruitmentDrawerVisible] = useState(false);
    const [ecList, setEcList] = useState<PlayerBindListData[]>([]);
    const [loadingEcList, setLoadingEcList] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();

    // 处理特殊公告中的模态框打开命令
    const handleModalOpen = (modalName: string) => {
        if (isFrontendMaintenanceMode) {
            return;
        }

        switch (modalName) {
            case 'AnnualReportModal':
                setIsAnnualReportModalVisible(true);
                loadEcList();
                break;
        }
    };

    // 加载EC列表的函数
    const loadEcList = async (autoOpenSingleAnnual = true) => {
        setLoadingEcList(true);
        try {
            await fetchData({
                url: '/ec/list',
                method: 'GET',
                data: {},
                setData: (data: PlayerBindListData[]) => {
                    setEcList(data);
                    // 如果只有一个绑定，直接跳转
                    if (autoOpenSingleAnnual && data.length === 1) {
                        navigate(`/account/${data[0].ecid}/annual-report`);
                        setIsAnnualReportModalVisible(false);
                    }
                },
            });
        } catch {
            messageApi.error(gLang('home.fetchAccountListFailed'));
        } finally {
            setLoadingEcList(false);
        }
    };

    const openWeeklyReportModal = () => {
        if (isFrontendMaintenanceMode) {
            return;
        }
        setIsWeeklyReportModalVisible(true);
        loadEcList(false);
    };

    // 检查 URL 参数，如果存在 openModal=AnnualReportModal，则打开模态框
    useEffect(() => {
        const openModal = searchParams.get('openModal');
        if (openModal === 'AnnualReportModal' && !isAnnualReportModalVisible) {
            setIsAnnualReportModalVisible(true);
            loadEcList();
            // 清除 URL 参数，避免刷新页面时重复打开
            const newSearchParams = new URLSearchParams(searchParams);
            newSearchParams.delete('openModal');
            setSearchParams(newSearchParams, { replace: true });
        }
    }, [searchParams]);

    const accent = customPalette?.accent;
    const accentSoft = customPalette?.accentSoft ?? accent;

    const gameAccountAccent = createAccent('#6C9EFF', '#5181E0', accentSoft);
    const mediaCenterAccent = createAccent('#FF8C69', '#E05350', accentSoft);
    const leaderboardAccent = createAccent('#FFCC66', '#E0AD51', accent);
    const ticketSystemAccent = createAccent('#C36FFF', '#A051E0', accent);
    const feedbackCenterAccent = createAccent('#52C41A', '#73D13D', accent);
    const judgementAccent = createAccent('#F08F5F', '#D46B08', accentSoft);

    const guidelinesAccent = createAccent('#4A90E2', '#195df5', accent);
    const recruitmentAccent = createAccent('#FF8A65', '#FF6B35', accentSoft);
    const resourcesAccent = createAccent('#657AFF', '#4B5CC4', accent);
    const annualReportAccent = createAccent('#FF6B9D', '#E91E63', accent);
    const weeklyReportAccent = createAccent('#13C2C2', '#08979C', accentSoft);
    const maintenanceDisabledLabel = isFrontendMaintenanceMode
        ? gLang('maintenance.cardDisabled')
        : undefined;
    const heroSlides: HeroSlide[] = [
        {
            key: 'myec-brand',
            badge: gLang('dashboard.heroBrandBadge'),
            title: gLang('dashboard.homeSplashTitle'),
            description: gLang('dashboard.recruitment.heroHeadline'),
            accent: '#dfff63',
            wordmark: true,
            visualClassName: 'ec-home-hero--myec-brand',
        },
        {
            key: 'home',
            badge: gLang('dashboard.heroBrandBadge'),
            title: gLang('dashboard.title'),
            description: gLang('dashboard.intro'),
            accent: gameAccountAccent,
        },
        {
            key: 'account',
            badge: gLang('dashboard.childrensDayGreeting'),
            title: gLang('dashboard.gameAccount'),
            description: gLang('dashboard.heroAccountDesc'),
            actionLabel: gLang('dashboard.heroAccountAction'),
            accent: gameAccountAccent,
            onClick: () => navigate('/account'),
        },
        {
            key: 'media',
            badge: gLang('dashboard.heroMediaBadge'),
            title: gLang('dashboard.mediaCenter'),
            description: gLang('dashboard.heroMediaDesc'),
            actionLabel: gLang('dashboard.heroMediaAction'),
            accent: mediaCenterAccent,
            onClick: () => navigate('/media'),
        },
        {
            key: 'judgement',
            badge: gLang('dashboard.heroJudgementBadge'),
            title: gLang('dashboard.heroJudgementTitle'),
            description: gLang('dashboard.heroJudgementDesc'),
            actionLabel: gLang('dashboard.heroJudgementAction'),
            accent: judgementAccent,
            onClick: () => navigate('/judgement?jury=1'),
        },
        {
            key: 'weekly',
            badge: gLang('dashboard.heroWeeklyBadge'),
            title: gLang('weeklyReport.homeCardTitle'),
            description: gLang('weeklyReport.homeCardDesc'),
            actionLabel: gLang('dashboard.heroWeeklyAction'),
            accent: weeklyReportAccent,
            onClick: openWeeklyReportModal,
        },
    ];
    const [activeHeroSlide, setActiveHeroSlide] = useState(0);
    const [heroInteractionTick, setHeroInteractionTick] = useState(0);
    const [heroTransitionPhase, setHeroTransitionPhase] = useState<'idle' | 'exiting' | 'entering'>(
        'idle'
    );
    const pendingHeroSlideRef = useRef<number | null>(null);
    const prefersReducedMotion = useReducedMotion();
    const currentHeroSlide = heroSlides[activeHeroSlide] ?? heroSlides[0];

    useEffect(() => {
        if (!prefersReducedMotion) return;
        const pendingIndex = pendingHeroSlideRef.current;
        if (pendingIndex !== null) {
            setActiveHeroSlide(pendingIndex);
            pendingHeroSlideRef.current = null;
        }
        setHeroTransitionPhase('idle');
    }, [prefersReducedMotion]);

    useEffect(() => {
        if (isFrontendMaintenanceMode || heroSlides.length <= 1 || prefersReducedMotion) {
            return;
        }

        const timer = window.setTimeout(() => {
            pendingHeroSlideRef.current = getRandomHeroSlideIndex(
                heroSlides.length,
                activeHeroSlide
            );
            setHeroTransitionPhase('exiting');
        }, HERO_ROTATION_INTERVAL);

        return () => window.clearTimeout(timer);
    }, [activeHeroSlide, heroInteractionTick, heroSlides.length, prefersReducedMotion]);

    const restartHeroRotation = () => {
        setHeroInteractionTick(tick => tick + 1);
    };

    const goToHeroSlide = (slideIndex: number) => {
        const nextIndex = (slideIndex + heroSlides.length) % heroSlides.length;
        if (nextIndex === activeHeroSlide) {
            restartHeroRotation();
            return;
        }
        if (prefersReducedMotion) {
            setActiveHeroSlide(nextIndex);
            setHeroTransitionPhase('idle');
        } else {
            pendingHeroSlideRef.current = nextIndex;
            setHeroTransitionPhase('exiting');
        }
        restartHeroRotation();
    };

    const handleHeroActionClick = (onClick?: () => void | Promise<void>) => {
        restartHeroRotation();
        onClick?.();
    };

    const heroAccentStyle = {
        '--ec-home-hero-accent': currentHeroSlide.accent,
    } as React.CSSProperties;

    let cardIndex = 0;

    return (
        <PageShell variant="standard">
            <HomeSplash />
            {isFrontendMaintenanceMode && (
                <div className="ec-home-maintenance-banner" role="status">
                    <div className="ec-home-maintenance-marquee">
                        <span>{gLang('maintenance.banner')}</span>
                        <span aria-hidden="true">{gLang('maintenance.banner')}</span>
                    </div>
                </div>
            )}
            <>
                <div style={animationStyle(0)}>
                    <div
                        className={[
                            'ec-home-hero',
                            currentHeroSlide.visualClassName ?? '',
                            heroTransitionPhase === 'exiting' ? 'is-exiting' : '',
                            heroTransitionPhase === 'entering' ? 'is-entering' : '',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        style={heroAccentStyle}
                        onAnimationEnd={event => {
                            if (event.target !== event.currentTarget) return;
                            if (
                                heroTransitionPhase === 'exiting' &&
                                event.animationName === 'ec-home-hero-exit'
                            ) {
                                const nextIndex = pendingHeroSlideRef.current;
                                if (nextIndex !== null) {
                                    setActiveHeroSlide(nextIndex);
                                    pendingHeroSlideRef.current = null;
                                }
                                setHeroTransitionPhase('entering');
                            } else if (
                                heroTransitionPhase === 'entering' &&
                                event.animationName === 'ec-home-hero-enter'
                            ) {
                                setHeroTransitionPhase('idle');
                            }
                        }}
                    >
                        {currentHeroSlide.wordmark && !isFrontendMaintenanceMode ? (
                            <button
                                aria-label={gLang('dashboard.recruitment.heroAction')}
                                className="ec-home-hero-recruitment-trigger"
                                onClick={() => {
                                    restartHeroRotation();
                                    setIsRecruitmentDrawerVisible(true);
                                }}
                                type="button"
                            />
                        ) : null}
                        <div className="ec-home-childrens-day" aria-hidden="true">
                            <span className="ec-home-pixel-firework ec-home-pixel-firework-a" />
                            <span className="ec-home-pixel-firework ec-home-pixel-firework-b" />
                            <span className="ec-home-pixel-confetti ec-home-pixel-confetti-a" />
                            <span className="ec-home-pixel-confetti ec-home-pixel-confetti-b" />
                            <span className="ec-home-pixel-confetti ec-home-pixel-confetti-c" />
                        </div>
                        <div className="ec-home-hero-content" key={currentHeroSlide.key}>
                            <div className="ec-home-hero-body">
                                <p className="ec-home-kicker">{gLang('brand.name')}</p>
                                <div className="ec-home-festival-badge">
                                    {currentHeroSlide.badge}
                                </div>
                                {currentHeroSlide.wordmark ? (
                                    <div className="ec-home-brand-wordmarks">
                                        <h1
                                            aria-label={currentHeroSlide.title}
                                            className="ec-home-title ec-home-title--wordmark"
                                        >
                                            <img
                                                alt=""
                                                aria-hidden="true"
                                                src="/image/home/myec-handwritten-wordmark-v1-alpha.png"
                                            />
                                        </h1>
                                        <div className="ec-home-recruitment-wordmark-wrap">
                                            <img
                                                className="ec-home-recruitment-wordmark"
                                                alt=""
                                                aria-hidden="true"
                                                src="/image/home/myec-recruitment-wordmark-v1.png"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <h1
                                        aria-label={currentHeroSlide.title}
                                        className="ec-home-title"
                                    >
                                        {currentHeroSlide.title}
                                    </h1>
                                )}
                                {currentHeroSlide.wordmark ? (
                                    <div className="ec-home-recruitment-copy">
                                        <span className="ec-home-recruitment-eyebrow">
                                            {gLang('dashboard.recruitment.heroEyebrow')}
                                        </span>
                                        <p className="ec-home-recruitment-headline">
                                            {gLang('dashboard.recruitment.heroHeadline')}
                                        </p>
                                        <div className="ec-home-recruitment-meta">
                                            <span className="ec-home-recruitment-roles">
                                                {gLang('dashboard.recruitment.heroRoles')}
                                            </span>
                                            <span className="ec-home-recruitment-hint">
                                                {gLang('dashboard.recruitment.heroHint')}
                                                <ArrowRightOutlined aria-hidden="true" />
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="ec-home-hero-text">
                                        {currentHeroSlide.description}
                                    </p>
                                )}
                            </div>
                            <div className="ec-home-hero-action-slot">
                                {currentHeroSlide.actionLabel && currentHeroSlide.onClick ? (
                                    <Button
                                        className="ec-home-hero-action"
                                        aria-label={currentHeroSlide.actionLabel}
                                        disabled={isFrontendMaintenanceMode}
                                        onClick={() =>
                                            handleHeroActionClick(currentHeroSlide.onClick)
                                        }
                                        type="primary"
                                    >
                                        {currentHeroSlide.actionLabel}
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                        <div
                            className="ec-home-hero-controls"
                            aria-label={gLang('dashboard.heroCarouselLabel')}
                        >
                            {heroSlides.map((slide, index) => (
                                <button
                                    key={slide.key}
                                    aria-label={gLang('dashboard.heroGoToSlide', {
                                        title: slide.title,
                                    })}
                                    aria-current={index === activeHeroSlide}
                                    className="ec-home-hero-dot"
                                    onClick={() => goToHeroSlide(index)}
                                    type="button"
                                />
                            ))}
                        </div>
                        <div className="ec-home-pixel-ground" aria-hidden="true">
                            <span className="ec-home-pixel-flower ec-home-pixel-flower-a" />
                            <span className="ec-home-pixel-flower ec-home-pixel-flower-b" />
                            <span className="ec-home-pixel-flag">
                                {gLang('dashboard.childrensDayFlag')}
                            </span>
                        </div>
                        {!isFrontendMaintenanceMode && (
                            <Button
                                className="ec-home-github-button"
                                aria-label={gLang('dashboard.githubRepository')}
                                href={GITHUB_REPOSITORY_URL}
                                icon={<GithubOutlined />}
                                shape="circle"
                                target="_blank"
                                title={gLang('dashboard.githubRepository')}
                                type="text"
                            />
                        )}
                    </div>
                </div>
            </>

            <HomeEntrySection
                title={gLang('dashboard.myEcSectionTitle')}
                description={gLang('dashboard.myEcSectionDesc')}
            >
                <CardItem
                    Icon={FaGamepad}
                    color={gameAccountAccent}
                    title={gLang('dashboard.gameAccount')}
                    description={gLang('dashboard.gameAccountDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/account"
                />

                <CardItem
                    Icon={CalendarOutlined}
                    color={weeklyReportAccent}
                    title={gLang('weeklyReport.homeCardTitle')}
                    description={gLang('weeklyReport.homeCardDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    onClick={openWeeklyReportModal}
                />
            </HomeEntrySection>

            <HomeEntrySection
                title={gLang('dashboard.communitySectionTitle')}
                description={gLang('dashboard.communitySectionDesc')}
            >
                <CardItem
                    Icon={MessageOutlined}
                    color={feedbackCenterAccent}
                    title={gLang('dashboard.feedbackCenter')}
                    description={gLang('dashboard.feedbackCenterDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/feedback"
                />

                <CardItem
                    Icon={AuditOutlined}
                    color={judgementAccent}
                    title={gLang('dashboard.judgementCenter')}
                    description={gLang('dashboard.judgementCenterDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/judgement"
                />

                <CardItem
                    Icon={BsBarChartFill}
                    color={leaderboardAccent}
                    title={gLang('dashboard.leaderboard')}
                    description={gLang('dashboard.leaderboardDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/scoretop"
                />

                <CardItem
                    Icon={FaBilibili}
                    color={mediaCenterAccent}
                    title={gLang('dashboard.mediaCenter')}
                    description={gLang('dashboard.mediaCenterDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/media"
                />
            </HomeEntrySection>

            <HomeEntrySection
                title={gLang('dashboard.supportSectionTitle')}
                description={gLang('dashboard.supportSectionDesc')}
            >
                <CardItem
                    Icon={HiOutlineClipboardList}
                    color={ticketSystemAccent}
                    title={gLang('dashboard.ticketSystem')}
                    description={gLang('dashboard.ticketSystemDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/ticket"
                />

                <CardItem
                    Icon={IoDocumentText}
                    color={guidelinesAccent}
                    title={gLang('dashboard.documentCenter')}
                    description={gLang('dashboard.documentCenterDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/document"
                />

                <CardItem
                    Icon={AppstoreOutlined}
                    color={resourcesAccent}
                    title={gLang('dashboard.moreResources')}
                    description={gLang('dashboard.moreResourcesDesc')}
                    fadeInDelay={cardIndex++ * animationDelay}
                    isDisabled={isFrontendMaintenanceMode}
                    disabledLabel={maintenanceDisabledLabel}
                    to="/resources"
                />
            </HomeEntrySection>

            <HomeEntrySection
                title={gLang('dashboard.newsSectionTitle')}
                description={gLang('dashboard.newsSectionDesc')}
                fullWidth
            >
                {latestActiveAnnouncement ? (
                    <AnnouncementCard
                        announcement={latestActiveAnnouncement}
                        onClick={() => setIsAnnouncementModalVisible(true)}
                        recruitmentAccent={recruitmentAccent}
                        fadeInDelay={cardIndex++ * animationDelay}
                        onModalOpen={handleModalOpen}
                    />
                ) : (
                    <CardItem
                        Icon={FaUsers}
                        color={recruitmentAccent}
                        title={gLang('dashboard.AnnouncementCard')}
                        description={gLang('dashboard.AnnouncementCardDesc')}
                        fadeInDelay={cardIndex++ * animationDelay}
                        onClick={() => setIsHistoryModalVisible(true)}
                    />
                )}
            </HomeEntrySection>

            {/* 公告模态框 */}
            <AnnouncementModal
                visible={isAnnouncementModalVisible}
                onClose={() => setIsAnnouncementModalVisible(false)}
                onShowHistory={() => setIsHistoryModalVisible(true)}
                announcements={announcements}
                popupSetting={popupSetting}
                onPopupSettingChange={setPopupSetting}
                latestActiveAnnouncement={latestActiveAnnouncement}
                onModalOpen={handleModalOpen}
            />

            {/* 历史公告模态框 */}
            <HistoryAnnouncementModal
                visible={isHistoryModalVisible}
                onClose={() => setIsHistoryModalVisible(false)}
                announcements={announcements}
                onModalOpen={handleModalOpen}
            />

            <RecruitmentDrawer
                open={isRecruitmentDrawerVisible}
                onApply={() => {
                    setIsRecruitmentDrawerVisible(false);
                    navigate('/ticket/new?type=AP');
                }}
                onClose={() => setIsRecruitmentDrawerVisible(false)}
            />

            {/* 年度报告选择模态框 */}
            <Modal
                title={gLang('home.selectGameAccount')}
                open={isAnnualReportModalVisible}
                onCancel={() => setIsAnnualReportModalVisible(false)}
                footer={null}
                width={500}
                centered
            >
                {loadingEcList ? (
                    <Skeleton active paragraph={{ rows: 3 }} />
                ) : ecList.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 0' }}>
                        <p
                            style={{
                                color: getThemeColor({
                                    light: 'rgba(0, 0, 0, 0.6)',
                                    dark: 'rgba(255, 255, 255, 0.6)',
                                }),
                                marginBottom: '20px',
                            }}
                        >
                            {gLang('home.noBoundGameAccount')}
                        </p>
                        <Button
                            type="primary"
                            onClick={() => {
                                setIsAnnualReportModalVisible(false);
                                navigate('/account');
                            }}
                        >
                            {gLang('home.goBindGameAccount')}
                        </Button>
                    </div>
                ) : (
                    <List
                        dataSource={ecList}
                        renderItem={ec => (
                            <List.Item
                                style={{
                                    cursor: 'pointer',
                                    padding: '16px',
                                    borderRadius: '8px',
                                    marginBottom: '8px',
                                    border: `1px solid ${getThemeColor({ light: '#f0f0f0', dark: '#303030' })}`,
                                    transition:
                                        'background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard)',
                                }}
                                onMouseEnter={e => {
                                    e.currentTarget.style.backgroundColor = getThemeColor({
                                        light: '#f5f5f5',
                                        dark: '#2A2A2A',
                                    });
                                    e.currentTarget.style.borderColor = annualReportAccent;
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.backgroundColor = 'transparent';
                                    e.currentTarget.style.borderColor = getThemeColor({
                                        light: '#f0f0f0',
                                        dark: '#303030',
                                    });
                                }}
                                onClick={() => {
                                    navigate(`/account/${ec.ecid}/annual-report`);
                                    setIsAnnualReportModalVisible(false);
                                }}
                            >
                                <List.Item.Meta
                                    title={
                                        <div
                                            style={{
                                                fontWeight: 600,
                                                fontSize: 'var(--ec-font-md)',
                                                color: getThemeColor({
                                                    light: '#1A1A1A',
                                                    dark: '#EEF2F7',
                                                }),
                                            }}
                                        >
                                            {ec.name || ec.ecid}
                                        </div>
                                    }
                                    description={
                                        <div
                                            style={{
                                                fontSize: 'var(--ec-font-xs)',
                                                color: getThemeColor({
                                                    light: 'rgba(0, 0, 0, 0.6)',
                                                    dark: 'rgba(255, 255, 255, 0.6)',
                                                }),
                                                fontFamily: 'monospace',
                                            }}
                                        >
                                            {ec.ecid}
                                        </div>
                                    }
                                />
                            </List.Item>
                        )}
                    />
                )}
            </Modal>

            <Modal
                title={gLang('weeklyReport.selectWeeklyAccount')}
                open={isWeeklyReportModalVisible}
                onCancel={() => setIsWeeklyReportModalVisible(false)}
                footer={null}
                width={500}
                centered
            >
                {loadingEcList ? (
                    <Skeleton active paragraph={{ rows: 3 }} />
                ) : ecList.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 0' }}>
                        <p
                            style={{
                                color: getThemeColor({
                                    light: 'rgba(0, 0, 0, 0.6)',
                                    dark: 'rgba(255, 255, 255, 0.6)',
                                }),
                                marginBottom: '20px',
                            }}
                        >
                            {gLang('home.noBoundGameAccount')}
                        </p>
                        <Button
                            type="primary"
                            onClick={() => {
                                setIsWeeklyReportModalVisible(false);
                                navigate('/account');
                            }}
                        >
                            {gLang('home.goBindGameAccount')}
                        </Button>
                    </div>
                ) : (
                    <List
                        dataSource={ecList}
                        renderItem={ec => (
                            <List.Item
                                style={{
                                    cursor: 'pointer',
                                    padding: '16px',
                                    borderRadius: '8px',
                                    marginBottom: '8px',
                                    border: `1px solid ${getThemeColor({ light: '#f0f0f0', dark: '#303030' })}`,
                                    transition:
                                        'background-color var(--motion-duration-fast) var(--motion-ease-standard), border-color var(--motion-duration-fast) var(--motion-ease-standard), color var(--motion-duration-fast) var(--motion-ease-standard), box-shadow var(--motion-duration-fast) var(--motion-ease-standard)',
                                }}
                                onMouseEnter={e => {
                                    e.currentTarget.style.backgroundColor = getThemeColor({
                                        light: '#f5f5f5',
                                        dark: '#2A2A2A',
                                    });
                                    e.currentTarget.style.borderColor = weeklyReportAccent;
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.backgroundColor = 'transparent';
                                    e.currentTarget.style.borderColor = getThemeColor({
                                        light: '#f0f0f0',
                                        dark: '#303030',
                                    });
                                }}
                                onClick={() => {
                                    navigate(`/account/${ec.ecid}/weekly-report`, {
                                        state: { weeklyAccounts: ecList, weeklyAccount: ec },
                                    });
                                    setIsWeeklyReportModalVisible(false);
                                }}
                            >
                                <List.Item.Meta
                                    title={
                                        <div
                                            style={{
                                                fontWeight: 600,
                                                fontSize: 'var(--ec-font-md)',
                                                color: getThemeColor({
                                                    light: '#1A1A1A',
                                                    dark: '#EEF2F7',
                                                }),
                                            }}
                                        >
                                            {ec.name || ec.ecid}
                                        </div>
                                    }
                                    description={
                                        <div
                                            style={{
                                                fontSize: 'var(--ec-font-xs)',
                                                color: getThemeColor({
                                                    light: 'rgba(0, 0, 0, 0.6)',
                                                    dark: 'rgba(255, 255, 255, 0.6)',
                                                }),
                                                fontFamily: 'monospace',
                                            }}
                                        >
                                            {gLang('weeklyReport.weekOneStart', { ecid: ec.ecid })}
                                        </div>
                                    }
                                />
                            </List.Item>
                        )}
                    />
                )}
            </Modal>
        </PageShell>
    );
};

export default Home;
