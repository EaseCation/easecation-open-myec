import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { gLang } from '@common/language';
import { useTheme } from '@common/contexts/ThemeContext';
import useReducedMotion from '@common/hooks/useReducedMotion';
import './HomeSplash.css';

const HOME_SPLASH_HOLD_DURATION = 1960;
const HOME_SPLASH_SESSION_KEY = 'ec-home-splash-shown';
type SplashPhase = 'open' | 'closing' | 'closed';

const getInitialSplashPhase = (): SplashPhase => {
    if (
        typeof window === 'undefined' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return 'closed';
    }

    try {
        if (window.sessionStorage.getItem(HOME_SPLASH_SESSION_KEY)) {
            return 'closed';
        }
        window.sessionStorage.setItem(HOME_SPLASH_SESSION_KEY, 'true');
    } catch {
        // Storage can be unavailable in private or restricted browser contexts.
    }

    return 'open';
};

const HomeSplash: React.FC = () => {
    const { isDark } = useTheme();
    const prefersReducedMotion = useReducedMotion();
    const [phase, setPhase] = useState<SplashPhase>(getInitialSplashPhase);
    const isVisible = phase !== 'closed';

    const dismiss = useCallback(() => {
        setPhase(current => (current === 'open' ? 'closing' : current));
    }, []);

    useEffect(() => {
        if (prefersReducedMotion) {
            setPhase('closed');
            return;
        }
        if (phase !== 'open') return;
        const timer = window.setTimeout(dismiss, HOME_SPLASH_HOLD_DURATION);
        return () => window.clearTimeout(timer);
    }, [dismiss, phase, prefersReducedMotion]);

    useEffect(() => {
        if (!isVisible || typeof document === 'undefined') return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [isVisible]);

    if (!isVisible || typeof document === 'undefined') return null;

    return createPortal(
        <section
            className={`ec-home-splash${phase === 'closing' ? ' is-closing' : ''}`}
            aria-label={gLang('dashboard.homeSplashAriaLabel')}
            onAnimationEnd={event => {
                if (
                    phase === 'closing' &&
                    event.target === event.currentTarget &&
                    event.animationName === 'ec-home-splash-exit'
                ) {
                    setPhase('closed');
                }
            }}
        >
            <img
                className="ec-home-splash-background"
                src={
                    isDark
                        ? '/image/home/myec-splash-titlecard-v1.png'
                        : '/image/home/myec-splash-titlecard-light-v1.png'
                }
                alt=""
                aria-hidden="true"
                fetchPriority="high"
                width={1672}
                height={941}
            />
            <span className="ec-home-splash-pixel ec-home-splash-pixel-a" aria-hidden="true" />
            <span className="ec-home-splash-pixel ec-home-splash-pixel-b" aria-hidden="true" />
            <span className="ec-home-splash-pixel ec-home-splash-pixel-c" aria-hidden="true" />
            <div className="ec-home-splash-center">
                <div className="ec-home-splash-titlecard">
                    <div className="ec-home-splash-product">
                        <img
                            alt={gLang('brand.name')}
                            src="/logo/EaseCation.png"
                            width={1474}
                            height={518}
                        />
                    </div>
                    <h1
                        aria-label={gLang('dashboard.homeSplashTitle')}
                        className="ec-home-splash-title"
                    >
                        <span className="ec-home-splash-title-its">
                            {gLang('dashboard.homeSplashIts')}
                        </span>
                        <span className="ec-home-splash-title-my">
                            {gLang('dashboard.homeSplashMy')}
                        </span>
                        <span className="ec-home-splash-title-ec">
                            {gLang('dashboard.homeSplashEc')}
                        </span>
                        <span className="ec-home-splash-title-bang">
                            {gLang('dashboard.homeSplashBang')}
                        </span>
                    </h1>
                </div>
                <p className="ec-home-splash-slogan">{gLang('brand.slogan')}</p>
                <p className="ec-home-splash-intro">{gLang('dashboard.homeSplashIntro')}</p>
            </div>
            <button className="ec-home-splash-skip" onClick={dismiss} type="button">
                {gLang('dashboard.homeSplashSkip')}
            </button>
        </section>,
        document.body
    );
};

export default HomeSplash;
