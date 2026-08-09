import React from 'react';
import styles from './DataCard.module.css';

interface DataCardProps {
    title?: React.ReactNode;
    extra?: React.ReactNode;
    right?: React.ReactNode;
    children: React.ReactNode;
    style?: React.CSSProperties;
    noPad?: boolean;
}

const DataCard: React.FC<DataCardProps> = ({ title, extra, right, children, style, noPad }) => {
    return (
        <section className={`${styles.surface} ${noPad ? styles.noPad : ''}`} style={style}>
            {(title || extra || right) && (
                <div className={styles.header}>
                    <div className={styles.headerCopy}>
                        {title && <span className={styles.title}>{title}</span>}
                        {extra && <span className={styles.extra}>{extra}</span>}
                    </div>
                    {right && <div className={styles.right}>{right}</div>}
                </div>
            )}
            {children}
        </section>
    );
};

export default DataCard;
