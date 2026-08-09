// main.tsx

import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import 'antd/dist/reset.css';
import '@common/styles/index.css';

import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import ScrollToTop from './components/ScrollToTop';
import MainLayout from './pages/layout/MainLayout';
import NotFound from '@common/components/NotFound/NotFound';
import Home from './pages/home/Home';
import Login from './pages/login/Login';
import LoginCallback from './pages/login/LoginCallback';
import { AuthProvider } from '@common/contexts/AuthContext';
import { AnnouncementProvider } from '@common/components/Announcement';
import MainLayoutWithoutBreadcrumb from './pages/layout/MainLayoutWithoutBreadcrumb';
import { ThemeProvider } from '@common/contexts/ThemeContext';
import MessageProvider from '@common/contexts/MessageProvider';
import { FeedbackEligibilityProvider } from './contexts/FeedbackEligibilityContext';
import FeedbackDraw from './pages/feedback/FeedbackDraw';
import FeedbackSeedLeaderboard from './pages/feedback/FeedbackSeedLeaderboard';
import playerGuidelinesSupplement from './assets/docs/PlayerGuidelinesSupplement.md?raw';
import { AppLoading } from '@common/components/ApplicationState';

const Account = lazy(() => import('./pages/account/Account'));
const AccountDetail = lazy(() => import('./pages/account/detail/AccountDetail'));
const AccountManagement = lazy(() => import('./pages/account/detail/AccountManagement'));
const MediaCenter = lazy(() => import('./pages/media/MediaCenter'));
const Shop = lazy(() => import('./pages/shop/Shop'));
const TicketList = lazy(() => import('./pages/ticket/ticket-list/TicketList'));
const TicketDetail = lazy(() => import('./pages/ticket/TicketDetail'));
const TicketTypeSelect = lazy(() => import('./pages/ticket/ticket-create/TicketTypeSelect'));
const PublicScoreTop = lazy(() => import('./pages/public/PublicScoreTop'));
const PublicStageDataSGMatch = lazy(() => import('./pages/public/PublicStageDataSGMatch'));
const TicketSnapshot = lazy(() => import('./pages/public/TicketSnapshot'));
const SimpleLayoutComponent = lazy(() => import('./pages/layout/components/SimpleLayoutComponent'));
const CardOnlyLayoutComponent = lazy(
    () => import('./pages/layout/components/CardOnlyLayoutComponent')
);
const Document = lazy(() => import('./pages/public/Document'));
const DocumentCenter = lazy(() => import('./pages/document/DocumentCenter'));
const Wiki = lazy(() => import('./pages/wiki/Wiki'));
const EcHelper = lazy(() => import('./pages/ec-helper/EcHelper'));
const Resources = lazy(() => import('./pages/resources/Resources'));
const EmailVerificationPage = lazy(() => import('./pages/EmailVerificationPage'));
const VerifyRegistrationCodePage = lazy(() => import('./pages/VerifyRegistrationCodePage'));
const AnnualReport = lazy(() => import('./pages/annual-report/AnnualReport'));
const AnnualReportShare = lazy(() => import('./pages/annual-report/AnnualReportShare'));
const WeeklyReport = lazy(() => import('./pages/weekly-report/WeeklyReport'));
const Lotteries = lazy(() => import('./pages/public/Lotteries'));
const Feedback = lazy(() => import('./pages/feedback/Feedback'));
const FeedbackSubscriptions = lazy(() => import('./pages/feedback/FeedbackSubscriptions'));
const FeedbackSettings = lazy(() => import('./pages/feedback/FeedbackSettings'));
const FeedbackDetail = lazy(() => import('./pages/feedback/FeedbackDetail'));
const FeedbackJava = lazy(() => import('./pages/feedback/FeedbackJava'));
const Tlgift = lazy(() => import('./pages/tlgift/Tlgift'));
const ReplayViewer = lazy(() => import('./pages/replay/ReplayViewer'));
const JudgementList = lazy(() => import('./pages/judgement/JudgementList'));
const JudgementDetail = lazy(() => import('./pages/judgement/JudgementDetail'));
const JudgementSubscriptions = lazy(() => import('./pages/judgement/JudgementSubscriptions'));
const PollCenter = lazy(() => import('./pages/poll/PollCenter'));

const FeedbackLayout = () => (
    <FeedbackEligibilityProvider>
        <Outlet />
    </FeedbackEligibilityProvider>
);

// Check maintenance mode from environment variable
// Default to false (disabled) if not set
const isMaintenanceMode =
    import.meta.env.VITE_MAINTENANCE_MODE === 'true' ||
    import.meta.env.VITE_MAINTENANCE_MODE === '1';

const MaintenanceModeRoutes = () => (
    <Suspense fallback={<AppLoading />}>
        <Routes>
            <Route path="/" element={<MainLayout />}>
                <Route index element={<Home />} />
            </Route>
            <Route path="/" element={<MainLayoutWithoutBreadcrumb />}>
                <Route path="login" element={<Login />} />
                <Route path="login/callback" element={<LoginCallback />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
        </Routes>
    </Suspense>
);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <BrowserRouter>
        <ScrollToTop />
        <ThemeProvider>
            <MessageProvider>
                <AnnouncementProvider>
                    <AuthProvider>
                        {isMaintenanceMode ? (
                            <MaintenanceModeRoutes />
                        ) : (
                            <Suspense fallback={<AppLoading />}>
                                <Routes>
                                    {/* 主布局路由 */}
                                    <Route path="/" element={<MainLayout />}>
                                        <Route index element={<Home />} />
                                        <Route path="my" element={<Navigate to="/" />} />

                                        {/* 媒体中心 */}
                                        <Route path="media" element={<MediaCenter />} />
                                        <Route path="media/shop" element={<Shop />} />

                                        {/* 我的账号 */}
                                        <Route path="account" element={<Account />} />
                                        <Route path="account/:ecid" element={<AccountDetail />} />
                                        <Route
                                            path="account/:ecid/manage"
                                            element={<AccountManagement />}
                                        />
                                        {/* 公开文档 */}
                                        <Route
                                            path="media-guidelines"
                                            element={<Document docName="MediaGuidelines" />}
                                        />
                                        <Route
                                            path="shop-guidelines"
                                            element={<Document docName="ShopGuidelines" />}
                                        />
                                        <Route
                                            path="player-guidelines"
                                            element={<Document docName="PlayerGuidelines" />}
                                        />
                                        <Route
                                            path="player-guidelines-supplement"
                                            element={
                                                <Document
                                                    docName="PlayerGuidelinesSupplement"
                                                    content={playerGuidelinesSupplement}
                                                />
                                            }
                                        />
                                        <Route
                                            path="general-guidelines"
                                            element={<Document docName="GeneralGuidelines" />}
                                        />
                                        <Route path="lotteries" element={<Lotteries />} />

                                        {/* 文档中心 */}
                                        <Route path="document" element={<DocumentCenter />} />

                                        {/* 玩家侧工单 */}
                                        <Route path="ticket" element={<TicketList />} />
                                        <Route path="ticket/new" element={<TicketTypeSelect />} />
                                        <Route path="ticket/:tid" element={<TicketDetail />} />

                                        {/* 公开裁议厅（复用反馈中心发言资格与设置上下文） */}
                                        <Route path="judgement" element={<FeedbackLayout />}>
                                            <Route index element={<JudgementList />} />
                                            <Route
                                                path="subscriptions"
                                                element={<JudgementSubscriptions />}
                                            />
                                            <Route path=":caseId" element={<JudgementDetail />} />
                                        </Route>

                                        {/* 排行榜 */}
                                        <Route path="scoretop" element={<PublicScoreTop />} />
                                        <Route
                                            path="sgmatch"
                                            element={<PublicStageDataSGMatch />}
                                        />

                                        {/* 更多资源 */}
                                        <Route path="resources" element={<Resources />} />

                                        {/* Wiki工具集合 */}
                                        <Route path="resources/wiki" element={<Wiki />} />

                                        {/* EC 小助手快捷绑定 */}
                                        <Route
                                            path="resources/bind-qq-bot"
                                            element={<EcHelper />}
                                        />

                                        {/* 原石商城（玩家端：我的记录、消费原石） */}
                                        <Route path="tlgift" element={<Tlgift />} />

                                        {/* 交互式回放：仅保留账号页 URL 入口 */}
                                        <Route
                                            path="account/:ecid/replay/:replayId"
                                            element={<ReplayViewer />}
                                        />

                                        {/* 反馈中心（共享 FeedbackEligibilityProvider，子路由切换不会重新挂载） */}
                                        <Route path="feedback" element={<FeedbackLayout />}>
                                            <Route index element={<Feedback />} />
                                            <Route path="draw" element={<FeedbackDraw />} />
                                            <Route
                                                path="leaderboard"
                                                element={<FeedbackSeedLeaderboard />}
                                            />
                                            <Route path="java" element={<FeedbackJava />} />
                                            <Route path="java/:tid" element={<FeedbackDetail />} />
                                            <Route path="poll" element={<PollCenter />} />
                                            <Route path=":tid" element={<FeedbackDetail />} />
                                            <Route
                                                path="subscriptions"
                                                element={<FeedbackSubscriptions />}
                                            />
                                            <Route path="settings" element={<FeedbackSettings />} />
                                        </Route>
                                        <Route
                                            path="poll/*"
                                            element={<Navigate to="/feedback/poll" replace />}
                                        />
                                    </Route>

                                    {/* 简化布局路由 */}
                                    <Route path="/" element={<SimpleLayoutComponent />}>
                                        <Route
                                            path="tksnapshot/:tid"
                                            element={<TicketSnapshot />}
                                        />
                                    </Route>

                                    {/* 卡片布局路由 */}
                                    <Route path="/" element={<CardOnlyLayoutComponent />}>
                                        <Route
                                            path="account/:ecid/annual-report"
                                            element={<AnnualReport />}
                                        />
                                        <Route
                                            path="account/:ecid/weekly-report"
                                            element={<WeeklyReport />}
                                        />
                                        <Route path="weekly-report" element={<WeeklyReport />} />
                                        <Route
                                            path="annual-report/share"
                                            element={<AnnualReportShare />}
                                        />
                                    </Route>

                                    {/* 无面包屑布局路由 */}
                                    <Route path="/" element={<MainLayoutWithoutBreadcrumb />}>
                                        <Route path="login" element={<Login />} />
                                        <Route path="login/callback" element={<LoginCallback />} />
                                        <Route
                                            path="verify-email"
                                            element={<EmailVerificationPage />}
                                        />
                                        <Route
                                            path="verify-registration-code"
                                            element={<VerifyRegistrationCodePage />}
                                        />
                                        <Route path="lotteries" element={<Lotteries />} />
                                        <Route path="scoretop" element={<PublicScoreTop />} />
                                        <Route
                                            path="sgmatch"
                                            element={<PublicStageDataSGMatch />}
                                        />
                                        <Route path="*" element={<NotFound />} />
                                    </Route>
                                </Routes>
                            </Suspense>
                        )}
                    </AuthProvider>
                </AnnouncementProvider>
            </MessageProvider>
        </ThemeProvider>
    </BrowserRouter>
);
