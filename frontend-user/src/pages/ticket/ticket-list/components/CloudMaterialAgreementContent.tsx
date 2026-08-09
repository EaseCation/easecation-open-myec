import React from 'react';
import { Typography } from 'antd';
import { gLang } from '@common/language';
import styles from './CloudMaterialAgreementModal.module.css';

const { Paragraph, Title } = Typography;

const AGREEMENT_LINKS = {
    guide: 'https://ningboesh.feishu.cn/wiki/Ndsdw7dgcicYdTk415PcVPDanTf',
    netease: 'http://update.unisdk.163.com/html/latest_v5.html',
    generalGuide: 'https://www.easecation.net/readGeneralGuide/',
    playerGuide: 'https://www.easecation.net/readPlayerGuide/',
    secondCreate: 'https://www.easecation.net/read2ndCreateGuidelines/',
    aimAssist: 'https://minecraft.wiki/w/Commands/aimassist',
} as const;

interface CloudMaterialAgreementContentProps {
    isDark?: boolean;
}

const AgreementLink: React.FC<{ href: string; children: React.ReactNode }> = ({
    href,
    children,
}) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className={styles.agreementLink}>
        {children}
    </a>
);

const SectionTitle: React.FC<{ children: React.ReactNode; isDark?: boolean }> = ({
    children,
    isDark,
}) => (
    <Title level={5} className={`${styles.sectionTitle} ${isDark ? styles.sectionTitleDark : ''}`}>
        {children}
    </Title>
);

const CloudMaterialAgreementContent: React.FC<CloudMaterialAgreementContentProps> = ({
    isDark = false,
}) => {
    const prefix = 'ticketList.cloudMaterialAgreement';

    return (
        <div className={styles.agreementContent}>
            <Paragraph
                className={`${styles.updateNotice} ${isDark ? styles.updateNoticeDark : ''}`}
            >
                {gLang(`${prefix}.updateNoticePrefix`)}
                <AgreementLink href={AGREEMENT_LINKS.guide}>
                    {gLang(`${prefix}.confirmInputLinkText`)}
                </AgreementLink>
                {gLang(`${prefix}.updateNoticeSuffix`)}
            </Paragraph>
            <Paragraph>{gLang(`${prefix}.intro1`)}</Paragraph>
            <Paragraph>
                {gLang(`${prefix}.intro2Prefix`)}
                <AgreementLink href={AGREEMENT_LINKS.generalGuide}>
                    {gLang(`${prefix}.linkGeneralGuide`)}
                </AgreementLink>
                {gLang(`${prefix}.intro2Suffix`)}
            </Paragraph>
            <Paragraph>{gLang(`${prefix}.intro3`)}</Paragraph>

            <SectionTitle isDark={isDark}>
                {gLang(`${prefix}.section.compliance.title`)}
            </SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.compliance.item1`)}</Paragraph>
            <Paragraph>
                {gLang(`${prefix}.section.compliance.item2Prefix`)}
                <AgreementLink href={AGREEMENT_LINKS.netease}>
                    {gLang(`${prefix}.linkNeteaseAgreement`)}
                </AgreementLink>
                <AgreementLink href={AGREEMENT_LINKS.generalGuide}>
                    {gLang(`${prefix}.linkGeneralGuide`)}
                </AgreementLink>
                <AgreementLink href={AGREEMENT_LINKS.playerGuide}>
                    {gLang(`${prefix}.linkPlayerGuide`)}
                </AgreementLink>
                <AgreementLink href={AGREEMENT_LINKS.secondCreate}>
                    {gLang(`${prefix}.linkSecondCreateGuide`)}
                </AgreementLink>
                {gLang(`${prefix}.section.compliance.item2Suffix`)}
            </Paragraph>
            <Paragraph>{gLang(`${prefix}.section.compliance.item3`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.compliance.item4`)}</Paragraph>

            <SectionTitle isDark={isDark}>
                {gLang(`${prefix}.section.resourceUsage.title`)}
            </SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.resourceUsage.intro`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.resourceUsage.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.resourceUsage.item2`)}</Paragraph>
            <Paragraph>
                <a href={AGREEMENT_LINKS.aimAssist} target="_blank" rel="noopener noreferrer">
                    {AGREEMENT_LINKS.aimAssist}
                </a>
            </Paragraph>
            <Paragraph>{gLang(`${prefix}.section.resourceUsage.item3`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.shader.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.shader.intro`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.shader.item1`)}</Paragraph>

            <Paragraph className={styles.subSectionTitle}>
                {gLang(`${prefix}.section.entity.title`)}
            </Paragraph>
            <Paragraph>{gLang(`${prefix}.section.entity.content`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.font.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.font.content`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.audio.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.audio.intro`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.audio.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.audio.item2`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.audio.item3`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.audio.item4`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.voucher.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.voucher.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.voucher.item2`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.pricing.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.pricing.intro`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.pricing.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.pricing.item2`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.update.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.update.intro`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.update.guide`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.update.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.update.item2`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.update.item3`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.update.item4`)}</Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.other.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.other.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.other.item2`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.other.item3`)}</Paragraph>
            <Paragraph className={`${styles.warningText} ${isDark ? styles.warningTextDark : ''}`}>
                {gLang(`${prefix}.section.other.warning`)}
            </Paragraph>

            <SectionTitle isDark={isDark}>{gLang(`${prefix}.section.appendix.title`)}</SectionTitle>
            <Paragraph>{gLang(`${prefix}.section.appendix.item1`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.appendix.item2`)}</Paragraph>
            <Paragraph>{gLang(`${prefix}.section.appendix.item3`)}</Paragraph>
            <div
                className={`${styles.agreementFooter} ${isDark ? styles.agreementFooterDark : ''}`}
            >
                <div>{gLang(`${prefix}.section.appendix.company`)}</div>
                <div>{gLang(`${prefix}.section.appendix.date`)}</div>
            </div>
        </div>
    );
};

export default CloudMaterialAgreementContent;
