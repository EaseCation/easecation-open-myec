// Markdown文档页面级组件

import React, { useEffect, useState } from 'react';
import { Skeleton } from 'antd';
import useDarkMode from '@common/hooks/useDarkMode';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import { PageShell } from '@common/components/PageLayout';
import { BACKEND_DOMAIN } from '@common/global';
import { gLang } from '@common/language';

interface DocumentPageProps {
    docName: string;
    content?: string;
}

const Document: React.FC<DocumentPageProps> = ({ docName, content }) => {
    const [markdownContent, setMarkdownContent] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const isDarkMode = useDarkMode();

    useEffect(() => {
        if (content !== undefined) {
            setMarkdownContent(content);
            setLoading(false);
            return;
        }

        let isCancelled = false;
        const run = async () => {
            try {
                // 直接从 UC 后端获取文档
                const requestUrl = `${BACKEND_DOMAIN}/proxy/docs/${docName}.md`;
                const resp = await fetch(requestUrl, { mode: 'cors', credentials: 'omit' });
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                const text = await resp.text();
                if (!isCancelled) {
                    setMarkdownContent(text);
                }
            } catch {
                if (!isCancelled) setMarkdownContent(gLang('document.loadFailed'));
            } finally {
                if (!isCancelled) setLoading(false);
            }
        };
        run();
        return () => {
            isCancelled = true;
        };
    }, [docName, content]);

    return (
        <PageShell variant="standard">
            {loading ? (
                <Skeleton active paragraph={{ rows: 4 }} />
            ) : (
                <MarkdownRenderer
                    content={markdownContent}
                    isDarkMode={isDarkMode}
                    baseUrl="https://www.easecation.net/docs/"
                />
            )}
        </PageShell>
    );
};

export default Document;
