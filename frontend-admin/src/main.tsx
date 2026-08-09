import React from 'react';
import ReactDOM from 'react-dom/client';
import 'antd/dist/reset.css';
import '@common/styles/index.css';
import './index.css';
import { BrowserRouter, Route, Routes } from 'react-router';
import ScrollToTop from './components/ScrollToTop';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { AuthProvider } from '@common/contexts/AuthContext';
import { ThemeProvider } from '@common/contexts/ThemeContext';
import MessageProvider from '@common/contexts/MessageProvider';
import Login from './pages/login/Login';
import LoginCallback from './pages/login/LoginCallback';
import MainLayoutWithoutBreadcrumb from './pages/layout/MainLayoutWithoutBreadcrumb';
import { RootErrorBoundary } from '@common/components/ApplicationState';
import { adminRoutes } from './protected-app';

function PublicApp() {
    return (
        <Routes>
            {adminRoutes}
            <Route path="login" element={<MainLayoutWithoutBreadcrumb />}>
                <Route index element={<Login />} />
            </Route>
            <Route path="login/callback" element={<LoginCallback />} />
        </Routes>
    );
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <RootErrorBoundary>
        <React.StrictMode>
            <BrowserRouter>
                <ScrollToTop />
                <ConfigProvider
                    locale={zhCN}
                    theme={{
                        token: {
                            fontFamily:
                                "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans SC', 'Source Han Sans SC', 'HarmonyOS Sans SC', 'MiSans', 'Helvetica Neue', Arial, sans-serif",
                        },
                    }}
                >
                    <ThemeProvider>
                        <MessageProvider>
                            <AuthProvider>
                                <PublicApp />
                            </AuthProvider>
                        </MessageProvider>
                    </ThemeProvider>
                </ConfigProvider>
            </BrowserRouter>
        </React.StrictMode>
    </RootErrorBoundary>
);
