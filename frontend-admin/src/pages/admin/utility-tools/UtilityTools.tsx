// 实用工具页面
// 用于没有 authorize.normal 权限但仍需要访问部分工具的用户

import { PageHeader, PageShell } from '@common/components/PageLayout';
import { gLang } from '@common/language';
import { App, Button, Input, Typography } from 'antd';
import usePageTitle from '@common/hooks/usePageTitle';
import { useAuth } from '@common/contexts/AuthContext';
import { useState, useMemo } from 'react';
import UtilityToolEntry from '../components/UtilityToolEntry';
import { getUtilityToolsConfig, groupUtilityTools } from '../config/utilityTools.config';
import styles from './UtilityTools.module.css';
import { ResponsiveModal } from '@common/components/Overlay';

const { Text, Title } = Typography;

const UtilityTools = () => {
    usePageTitle(); // 使用页面标题管理Hook
    const { user } = useAuth();
    const { message: messageApi } = App.useApp();
    const [jwtModalVisible, setJwtModalVisible] = useState(false);
    const [jwtValue, setJwtValue] = useState('');

    // Show JWT token modal
    const showJwtToken = () => {
        try {
            const jwt = localStorage.getItem('jwt');
            if (jwt) {
                setJwtValue(jwt);
                setJwtModalVisible(true);
            } else {
                messageApi.warning(gLang('adminMain.jwt.notFound'));
            }
        } catch {
            messageApi.error(gLang('adminMain.jwt.getFailed'));
        }
    };

    const copyJwtToClipboard = () => {
        navigator.clipboard
            .writeText(jwtValue)
            .then(() => {
                messageApi.success(gLang('adminMain.jwt.copySuccess'));
            })
            .catch(() => {
                messageApi.error(gLang('adminMain.jwt.copyFailed'));
            });
    };

    // Get utility tools configuration and filter by permissions
    const utilityToolGroups = useMemo(() => {
        const configs = getUtilityToolsConfig();
        const tools = configs.filter(
            tool => !tool.permission || user?.permission?.includes(tool.permission)
        );

        return groupUtilityTools(tools);
    }, [user]);

    return (
        <PageShell variant="standard">
            <PageHeader
                variant="center"
                title={gLang('utilityTools.title')}
                description={gLang('utilityTools.description')}
            />
            <div className={styles.groups}>
                {utilityToolGroups.map(group => {
                    const headingId = `utility-tools-group-${group.key}`;

                    return (
                        <section key={group.key} aria-labelledby={headingId}>
                            <Title level={2} id={headingId} className={styles['group-title']}>
                                {group.label}
                            </Title>
                            <div className={styles['tool-grid']}>
                                {group.tools.map(tool => {
                                    const sharedProps = {
                                        Icon: tool.Icon,
                                        title: tool.title,
                                        description: tool.desc,
                                    };

                                    if (tool.key === 'jwt') {
                                        return (
                                            <UtilityToolEntry
                                                key={tool.key}
                                                {...sharedProps}
                                                onClick={showJwtToken}
                                            />
                                        );
                                    }

                                    return tool.route ? (
                                        <UtilityToolEntry
                                            key={tool.key}
                                            {...sharedProps}
                                            to={tool.route}
                                        />
                                    ) : null;
                                })}
                            </div>
                        </section>
                    );
                })}
            </div>

            {/* JWT令牌模态框 */}
            <ResponsiveModal
                size="standard"
                title={gLang('adminMain.jwt.modalTitle')}
                open={jwtModalVisible}
                onCancel={() => setJwtModalVisible(false)}
                footer={[
                    <Button key="copy" type="primary" onClick={copyJwtToClipboard}>
                        {gLang('adminMain.jwt.copyButton')}
                    </Button>,
                    <Button key="close" onClick={() => setJwtModalVisible(false)}>
                        {gLang('adminMain.jwt.closeButton')}
                    </Button>,
                ]}
            >
                <Text type="warning" style={{ display: 'block' }}>
                    {gLang('adminMain.jwt.securityTip')}
                </Text>
                <Input.TextArea value={jwtValue} readOnly rows={6} />
            </ResponsiveModal>
        </PageShell>
    );
};

export default UtilityTools;
