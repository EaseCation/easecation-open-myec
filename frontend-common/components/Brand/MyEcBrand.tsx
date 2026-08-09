import React from 'react';
import styles from './MyEcBrand.module.css';

type MyEcBrandProps = {
    size?: 'header' | 'hero' | 'login';
    showEaseCationLogo?: boolean;
    slogan?: string;
    inverse?: boolean;
    className?: string;
};

const MyEcBrand = ({
    size = 'header',
    showEaseCationLogo = false,
    slogan,
    inverse = false,
    className,
}: MyEcBrandProps) => (
    <span
        aria-label={[showEaseCationLogo ? 'EaseCation MyEC' : 'MyEC', slogan]
            .filter(Boolean)
            .join('，')}
        className={[
            'ec-myec-brand',
            `ec-myec-brand--${size}`,
            styles.brand,
            styles[size],
            inverse ? styles.inverse : '',
            className ?? '',
        ]
            .filter(Boolean)
            .join(' ')}
    >
        <span aria-hidden="true" className={`ec-myec-brand__lockup ${styles.lockup}`}>
            {showEaseCationLogo && (
                <span className={`ec-myec-brand__logo-crop ${styles.logoCrop}`}>
                    <img
                        className={`ec-myec-brand__easecation-logo ${styles.easecationLogo}`}
                        src="/logo/EaseCation.png"
                        alt=""
                        draggable={false}
                    />
                </span>
            )}
            {showEaseCationLogo && (
                <span className={`ec-myec-brand__divider ${styles.brandDivider}`} />
            )}
            <span className={`ec-myec-brand__copy ${styles.brandCopy}`}>
                <span className={`ec-myec-brand__name ${styles.myEc}`}>MyEC</span>
                {slogan && (
                    <span className={`ec-myec-brand__slogan ${styles.slogan}`}>{slogan}</span>
                )}
            </span>
        </span>
    </span>
);

export default MyEcBrand;
