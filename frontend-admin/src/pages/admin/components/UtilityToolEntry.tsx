import React from 'react';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router';
import styles from './UtilityToolEntry.module.css';

interface UtilityToolEntryBaseProps {
    Icon: React.ComponentType<{
        style?: React.CSSProperties;
        'aria-hidden'?: boolean;
    }>;
    title: React.ReactNode;
    description: React.ReactNode;
    isDisabled?: boolean;
}

type UtilityToolEntryInteractionProps =
    | {
          to: string;
          onClick?: never;
      }
    | {
          onClick: React.MouseEventHandler<HTMLButtonElement>;
          to?: never;
      };

export type UtilityToolEntryProps = UtilityToolEntryBaseProps & UtilityToolEntryInteractionProps;

const UtilityToolEntry: React.FC<UtilityToolEntryProps> = ({
    Icon,
    title,
    description,
    to,
    onClick,
    isDisabled = false,
}) => {
    const content = (
        <>
            <span className={styles.icon}>
                <Icon aria-hidden={true} />
            </span>
            <span className={styles.copy}>
                <span className={styles.title}>{title}</span>
                <span className={styles.description}>{description}</span>
            </span>
            <ArrowRightOutlined className={styles.arrow} aria-hidden={true} />
        </>
    );

    if (isDisabled) {
        return (
            <button type="button" disabled className={styles.entry}>
                {content}
            </button>
        );
    }

    return to ? (
        <Link to={to} className={styles.entry}>
            {content}
        </Link>
    ) : (
        <button type="button" onClick={onClick} className={styles.entry}>
            {content}
        </button>
    );
};

export default UtilityToolEntry;
