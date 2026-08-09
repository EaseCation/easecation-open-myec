// 自定义卡片组件

import React from 'react';
import { Link } from 'react-router';
import { buildEnterMotionStyle } from '@common/utils/motion';
import styles from './CardItem.module.css';

interface CardItemBaseProps {
    Icon: React.ComponentType<{
        style?: React.CSSProperties;
        'aria-hidden'?: boolean;
    }>;
    color: string;
    title: string;
    description: React.ReactNode;
    isDisabled?: boolean;
    disabledLabel?: string;
    fadeInDelay?: number;
}

type CardItemInteractionProps =
    | {
          to: string;
          href?: never;
          target?: never;
          onClick?: never;
      }
    | {
          href: string;
          target?: React.HTMLAttributeAnchorTarget;
          to?: never;
          onClick?: never;
      }
    | {
          onClick: React.MouseEventHandler<HTMLButtonElement>;
          to?: never;
          href?: never;
          target?: never;
      };

export type CardItemProps = CardItemBaseProps & CardItemInteractionProps;

export interface CardItemGridProps {
    children: React.ReactNode;
    className?: string;
}

export const CardItemGrid: React.FC<CardItemGridProps> = ({ children, className }) => (
    <div className={[styles['card-grid'], className].filter(Boolean).join(' ')}>{children}</div>
);

const CardItem: React.FC<CardItemProps> = ({
    onClick,
    to,
    href,
    target,
    Icon,
    color,
    title,
    description,
    isDisabled = false,
    disabledLabel,
    fadeInDelay = 0,
}) => {
    const IconComp = Icon as React.ComponentType<{
        style?: React.CSSProperties;
        'aria-hidden'?: boolean;
    }>;
    const content = (
        <>
            {isDisabled && disabledLabel && (
                <span className={styles['disabled-badge']}>{disabledLabel}</span>
            )}
            <div className={styles['card-content']}>
                <div className={styles['icon-wrapper']}>
                    <IconComp aria-hidden={true} style={{ fontSize: 'var(--ec-font-xl)' }} />
                </div>
                <div className={styles['card-copy']}>
                    <div className={styles['item-title']}>{title}</div>
                    <div className={styles['item-desc']}>{description}</div>
                </div>
            </div>
        </>
    );

    const interactiveStyle = {
        '--card-accent': color,
        ...(fadeInDelay > 0 ? buildEnterMotionStyle(0, { delayMs: fadeInDelay * 1000 }) : {}),
    } as React.CSSProperties;
    const className = `${styles['dashboard-card']} ${isDisabled ? styles['dashboard-card-disabled'] : ''}`;

    let cardContent: React.ReactNode;
    if (isDisabled) {
        cardContent = (
            <button type="button" disabled className={className} style={interactiveStyle}>
                {content}
            </button>
        );
    } else if (to) {
        cardContent = (
            <Link to={to} className={className} style={interactiveStyle}>
                {content}
            </Link>
        );
    } else if (href) {
        cardContent = (
            <a
                href={href}
                target={target}
                rel={target === '_blank' ? 'noreferrer' : undefined}
                className={className}
                style={interactiveStyle}
            >
                {content}
            </a>
        );
    } else {
        cardContent = (
            <button type="button" onClick={onClick} className={className} style={interactiveStyle}>
                {content}
            </button>
        );
    }

    return cardContent;
};

export default CardItem;
