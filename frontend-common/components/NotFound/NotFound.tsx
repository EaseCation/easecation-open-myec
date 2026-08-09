import React from 'react';
import { gLang } from '../../language';
import { Button, Space, Typography } from 'antd';
import { PageShell } from '../PageLayout';

const NotFound = () => {
    return (
        <PageShell variant="standard">
            <Space
                direction="vertical"
                align="center"
                style={{
                    padding: '56px 0',
                    width: '100%',
                }}
            >
                <img
                    src="/image/notFound.png"
                    alt="404"
                    style={{
                        width: 160,
                        height: 160,
                        objectFit: 'contain',
                        userSelect: 'none',
                    }}
                />
                <Typography.Title level={1} style={{ margin: 0, textAlign: 'center' }}>
                    {gLang('notFound.title')}
                </Typography.Title>
                <Typography.Text
                    style={{
                        color: '#7a869a',
                        fontSize: 'var(--ec-font-lg)',
                        textAlign: 'center',
                        wordBreak: 'break-all',
                    }}
                >
                    {gLang('notFound.currentPath', { path: window.location.pathname })}
                </Typography.Text>
                <Button
                    type="default"
                    size="large"
                    href="/"
                    style={{
                        marginTop: 24,
                        borderRadius: 'var(--ec-radius-lg)',
                        minWidth: 140,
                        fontSize: 'var(--ec-font-lg)',
                        height: 48,
                        fontWeight: 500,
                        letterSpacing: 0,
                    }}
                >
                    {gLang('notFound.goHome')}
                </Button>
            </Space>
        </PageShell>
    );
};

export default NotFound;
