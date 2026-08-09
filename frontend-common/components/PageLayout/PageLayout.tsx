import React from 'react';
import { Card, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import styles from './PageLayout.module.css';

const { Title, Paragraph, Text } = Typography;

export type PageShellVariant = 'standard' | 'wide';
export type PageHeaderVariant = 'center' | 'section' | 'admin-section';
export type PageShellStyle = Omit<React.CSSProperties, 'margin' | 'maxWidth' | 'width'>;

export interface PageBackTarget {
    to: string;
    label: React.ReactNode;
}

export interface PageBackLinkProps extends PageBackTarget {
    className?: string;
}

export interface PageShellProps {
    children: React.ReactNode;
    /** Shared content scale. Business pages must not define their own page width. */
    variant: PageShellVariant;
    className?: string;
    style?: PageShellStyle;
}

export interface AdminPageProps {
    title: React.ReactNode;
    description: React.ReactNode;
    children: React.ReactNode;
    actions?: React.ReactNode;
    back?: PageBackTarget;
    variant: PageShellVariant;
    className?: string;
}

export interface PageGuideCardProps {
    children: React.ReactNode;
    className?: string;
    variant?: 'gradient' | 'plain';
}

export interface PageGuideStep {
    title: React.ReactNode;
    description: React.ReactNode;
}

export interface PageGuideStepsProps {
    items: PageGuideStep[];
    columns?: 3 | 4;
}

interface PageHeaderBaseProps {
    title: React.ReactNode;
}

export type PageHeaderProps =
    | (PageHeaderBaseProps & {
          /** 功能大入口页（纯入口卡片页，如文档中心、AI 中心、实用工具）：标题与描述居中 */
          variant: 'center';
          description?: React.ReactNode;
          actions?: never;
          back?: never;
      })
    | (PageHeaderBaseProps & {
          /** 功能子页（列表、详情、表单等）：标题与描述左对齐，默认 */
          variant?: 'section' | 'admin-section';
          description?: React.ReactNode;
          actions?: React.ReactNode;
          back?: PageBackTarget;
      });

export const PageBackLink: React.FC<PageBackLinkProps> = ({ to, label, className }) => (
    <Link className={[styles['page-back-link'], className].filter(Boolean).join(' ')} to={to}>
        <ArrowLeftOutlined aria-hidden="true" />
        <span>{label}</span>
    </Link>
);

export const PageShell: React.FC<PageShellProps> = ({ children, variant, className, style }) => {
    const classNames = [styles.shell, styles[`shell-${variant}`], className]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={classNames} style={style}>
            {children}
        </div>
    );
};

export const PageHeader: React.FC<PageHeaderProps> = ({
    variant = 'section',
    title,
    description,
    actions,
    back,
}) => {
    const isCenter = variant === 'center';
    const isAdminSection = variant === 'admin-section';
    const headerClassName = [
        styles['page-header'],
        styles[isCenter ? 'center-header' : 'section-header'],
        isAdminSection ? styles['admin-section-header'] : '',
    ]
        .filter(Boolean)
        .join(' ');
    const titleClassName = [
        styles['header-title'],
        styles[isCenter ? 'center-header-title' : 'section-header-title'],
        isAdminSection ? styles['admin-section-header-title'] : '',
    ]
        .filter(Boolean)
        .join(' ');
    const descriptionClassName = [
        styles['header-description'],
        styles[isCenter ? 'center-header-description' : 'section-header-description'],
    ].join(' ');
    const mainClassName = [
        styles['header-main'],
        styles[isCenter ? 'center-header-main' : 'section-header-main'],
    ].join(' ');

    return (
        <header className={headerClassName}>
            {!isCenter && back && <PageBackLink to={back.to} label={back.label} />}
            <div className={mainClassName}>
                <div className={styles['header-copy']}>
                    <Title level={1} className={titleClassName}>
                        {title}
                    </Title>
                    {description && (
                        <Paragraph type="secondary" className={descriptionClassName}>
                            {description}
                        </Paragraph>
                    )}
                </div>
                {!isCenter && actions && (
                    <div className={styles['section-header-actions']}>{actions}</div>
                )}
            </div>
        </header>
    );
};

export const PageGuideCard: React.FC<PageGuideCardProps> = ({
    children,
    className,
    variant = 'gradient',
}) => {
    const classNames = [
        styles['guide-card'],
        styles[`guide-card-${variant}`],
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return <Card className={classNames}>{children}</Card>;
};

export const PageGuideSteps: React.FC<PageGuideStepsProps> = ({ items, columns = 3 }) => (
    <div className={[styles['guide-steps'], styles[`guide-steps-${columns}`]].join(' ')}>
        {items.map((item, index) => (
            <div key={index} className={styles['guide-step']}>
                <Text strong>
                    {index + 1}. {item.title}
                </Text>
                <Text type="secondary" className={styles['guide-step-description']}>
                    {item.description}
                </Text>
            </div>
        ))}
    </div>
);

export const AdminPage: React.FC<AdminPageProps> = ({
    title,
    description,
    children,
    actions,
    back,
    variant,
    className,
}) => (
    <PageShell variant={variant} className={className}>
        <PageHeader
            variant="admin-section"
            title={title}
            description={description}
            actions={actions}
            back={back}
        />
        {children}
    </PageShell>
);
