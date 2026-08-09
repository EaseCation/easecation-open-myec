import React from 'react';
import { sanitizeUserHtml } from '@common/utils/sanitizeUserHtml';

interface HtmlContentProps {
    content: string;
}

const HTMLComponent: React.FC<HtmlContentProps> = ({ content }) => {
    return <div dangerouslySetInnerHTML={{ __html: sanitizeUserHtml(content) }} />;
};

export default HTMLComponent;
