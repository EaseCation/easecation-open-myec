import React, { useMemo, useState } from 'react';
import { Button, Modal, Space, Typography } from 'antd';
import { GlobalOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { FEEDBACK_JAVA_OFFICIAL_SITE_URL } from '@ecuc/shared/constants/feedback-java.constants';
import { gLang, languageConfig } from '@common/language';
import { useTheme } from '@common/contexts/ThemeContext';
import './FeedbackJavaZoneHero.css';

const { Paragraph, Text, Title } = Typography;

const jLang = (path: string) => gLang(`feedback.javaZone.${path}`);

const readStringList = (path: string): string[] => {
    const segments = path.split('.');
    let node: unknown = languageConfig;
    for (const segment of segments) {
        if (!node || typeof node !== 'object') return [];
        node = (node as Record<string, unknown>)[segment];
    }
    if (!Array.isArray(node)) return [];
    return node.filter((item): item is string => typeof item === 'string');
};

const OfficialSiteLink: React.FC<{ href?: string; children: string }> = ({
    href = FEEDBACK_JAVA_OFFICIAL_SITE_URL,
    children,
}) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="feedback-java-zone-link">
        {children}
    </a>
);

type FeedbackJavaZoneHeroProps = {
    isMobile: boolean;
};

const FeedbackJavaZoneHero: React.FC<FeedbackJavaZoneHeroProps> = ({ isMobile }) => {
    const [moreInfoOpen, setMoreInfoOpen] = useState(false);
    const { getThemeColor } = useTheme();

    const highlights = useMemo(() => readStringList('feedback.javaZone.moreInfoHighlights'), []);
    const notes = useMemo(() => readStringList('feedback.javaZone.moreInfoNotes'), []);

    const openOfficialSite = () => {
        window.open(FEEDBACK_JAVA_OFFICIAL_SITE_URL, '_blank', 'noopener,noreferrer');
    };

    return (
        <>
            <div className="feedback-java-zone-hero">
                <div className="feedback-java-zone-hero-body">
                    <Paragraph className="feedback-java-zone-hero-paragraph">
                        {jLang('subtitleParagraph2Before')}
                        <OfficialSiteLink>{jLang('subtitleParagraph2Link')}</OfficialSiteLink>
                        {jLang('subtitleParagraph2After')}
                    </Paragraph>
                    <Paragraph className="feedback-java-zone-hero-paragraph is-last">
                        {jLang('subtitleParagraph3')}
                    </Paragraph>
                </div>
                <Space
                    wrap
                    size={12}
                    className="feedback-java-zone-hero-actions"
                    direction={isMobile ? 'vertical' : 'horizontal'}
                    style={{ width: isMobile ? '100%' : undefined }}
                >
                    <Button
                        type="primary"
                        icon={<GlobalOutlined />}
                        onClick={openOfficialSite}
                        block={isMobile}
                    >
                        {jLang('visitOfficialSite')}
                    </Button>
                    <Button
                        icon={<InfoCircleOutlined />}
                        onClick={() => setMoreInfoOpen(true)}
                        block={isMobile}
                    >
                        {jLang('moreInfo')}
                    </Button>
                </Space>
            </div>

            <Modal
                title={null}
                open={moreInfoOpen}
                onCancel={() => setMoreInfoOpen(false)}
                footer={
                    <Space wrap style={{ width: '100%', justifyContent: 'flex-end' }}>
                        <Button onClick={() => setMoreInfoOpen(false)}>{gLang('close')}</Button>
                        <Button type="primary" icon={<GlobalOutlined />} onClick={openOfficialSite}>
                            {jLang('visitOfficialSite')}
                        </Button>
                    </Space>
                }
                width={isMobile ? 'min(100vw - 32px, 720px)' : 720}
                className="feedback-java-zone-info-modal"
                destroyOnClose
                centered
            >
                <div
                    className="feedback-java-zone-info-modal-banner"
                    style={{
                        background: getThemeColor({
                            light: 'linear-gradient(135deg, #fff7e6 0%, #f6ffed 45%, #f0f5ff 100%)',
                            dark: 'linear-gradient(135deg, #2b1d0e 0%, #14221a 45%, #111827 100%)',
                        }),
                        borderColor: getThemeColor({ light: '#ffe7ba', dark: '#5b4630' }),
                    }}
                >
                    <Text className="feedback-java-zone-info-modal-badge">Java Edition</Text>
                    <Title level={4} className="feedback-java-zone-info-modal-title">
                        {jLang('moreInfoModalTitle')}
                    </Title>
                    <Paragraph className="feedback-java-zone-info-modal-lead">
                        {jLang('moreInfoIntro')}
                    </Paragraph>
                </div>

                <div className="feedback-java-zone-info-modal-content">
                    <Paragraph>{jLang('moreInfoDisclaimer')}</Paragraph>
                    <Paragraph>
                        {jLang('moreInfoEarlyAccessBefore')}
                        <OfficialSiteLink>{jLang('moreInfoEarlyAccessLink')}</OfficialSiteLink>
                        {jLang('moreInfoEarlyAccessAfter')}
                    </Paragraph>

                    <div className="feedback-java-zone-info-section">
                        <Text strong className="feedback-java-zone-info-section-title">
                            {jLang('moreInfoHighlightsHeading')}
                        </Text>
                        <ul className="feedback-java-zone-info-list is-highlight">
                            {highlights.map(item => (
                                <li key={item}>
                                    <Text>{item}</Text>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="feedback-java-zone-info-section">
                        <Text strong className="feedback-java-zone-info-section-title">
                            {jLang('moreInfoNotesHeading')}
                        </Text>
                        <ul className="feedback-java-zone-info-list is-note">
                            {notes.map(item => (
                                <li key={item}>
                                    <Text type="secondary">{item}</Text>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </Modal>
        </>
    );
};

export default FeedbackJavaZoneHero;
