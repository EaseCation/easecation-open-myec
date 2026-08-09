// ECID超级面板（独立页面，也可以在ticketOperate中以Modal形式使用）

import { useParams, Navigate } from 'react-router';
import SuperPanelPlayerComponent from './components/SuperPanelPlayerComponent';
import { PageShell } from '@common/components/PageLayout';

const SuperPanel = () => {
    const { ecid, tid } = useParams();

    // 如果没有 ecid，重定向到主页
    if (!ecid) {
        return <Navigate to="/" replace />;
    }

    return (
        <PageShell variant="wide">
            <SuperPanelPlayerComponent key={ecid} ecid={ecid} tid={tid ? parseInt(tid) : null} />
        </PageShell>
    );
};

export default SuperPanel;
