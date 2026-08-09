import React, { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { gLang } from '../../language';
import { createApplicationDiagnostic, type ApplicationFailureSource } from './diagnostics';

const loadingLayout = {
    display: 'flex',
    minHeight: '100vh',
    boxSizing: 'border-box',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'var(--ec-app-canvas, Canvas)',
    color: 'var(--ec-text-secondary, CanvasText)',
} as const;

const loadingIndicatorStyle = {
    width: 32,
    height: 32,
    boxSizing: 'border-box',
    border: '3px solid rgba(128, 128, 128, 0.25)',
    borderTopColor: 'var(--ant-color-primary, #1677ff)',
    borderRadius: '50%',
} as const;

const loadingLabelStyle = {
    color: 'inherit',
    fontSize: 'var(--ec-font-sm)',
    lineHeight: 1.6,
} as const;

interface AppLoadingProps {
    label?: string;
}

export const AppLoading = ({ label = gLang('loading') }: AppLoadingProps) => (
    <div className="ec-app-loading" style={loadingLayout} role="status" aria-label={label}>
        <style>{`
            .ec-app-loading__indicator {
                animation: ec-app-loading-spin calc(var(--motion-duration-slow) * 2) linear infinite;
            }
            @keyframes ec-app-loading-spin {
                to { transform: rotate(360deg); }
            }
            @media (prefers-reduced-motion: reduce) {
                .ec-app-loading__indicator { animation: none; }
            }
        `}</style>
        <span
            className="ec-app-loading__indicator"
            style={loadingIndicatorStyle}
            aria-hidden="true"
        />
        <span className="ec-app-state__label" style={loadingLabelStyle}>
            {label}
        </span>
    </div>
);

interface AppLoadErrorProps {
    title?: string;
    description?: string;
    actionLabel?: string;
    onRetry?: () => void;
    error?: unknown;
    source?: ApplicationFailureSource;
}

export const AppLoadError = ({
    title = gLang('applicationState.loadFailedTitle'),
    description = gLang('applicationState.loadFailedDescription'),
    actionLabel = gLang('retry'),
    onRetry = () => window.location.reload(),
    error,
    source = 'render',
}: AppLoadErrorProps) => {
    const [diagnostic] = useState(() => createApplicationDiagnostic(source, error));
    const failureType = gLang(`applicationState.failureTypes.${diagnostic.category}`);
    const technicalMessage =
        diagnostic.technicalMessage || gLang('applicationState.noErrorMessage');
    const diagnosticText = [
        `${gLang('applicationState.errorTypeLabel')}: ${failureType}`,
        `${gLang('applicationState.errorCodeLabel')}: ${diagnostic.code}`,
        `${gLang('applicationState.referenceLabel')}: ${diagnostic.reference}`,
        `${gLang('applicationState.occurredAtLabel')}: ${diagnostic.occurredAt}`,
        `${gLang('applicationState.pathLabel')}: ${diagnostic.path}`,
        `${gLang('applicationState.browserLabel')}: ${diagnostic.userAgent || '-'}`,
        `${gLang('applicationState.exceptionLabel')}: ${technicalMessage}`,
    ].join('\n');

    useEffect(() => {
        console.error('[Application] Failure diagnostic:', diagnostic, error);
    }, [diagnostic, error]);

    return (
        <div className="ec-app-state" role="alert">
            <div className="ec-app-state__panel">
                <h1 className="ec-app-state__title">{title}</h1>
                <p className="ec-app-state__description">{description}</p>
                <button className="ec-app-state__retry" type="button" onClick={onRetry}>
                    {actionLabel}
                </button>
                <div className="ec-app-state__diagnostic">
                    <dl className="ec-app-state__diagnostic-list">
                        <div>
                            <dt>{gLang('applicationState.errorTypeLabel')}</dt>
                            <dd>{failureType}</dd>
                        </div>
                        <div>
                            <dt>{gLang('applicationState.errorCodeLabel')}</dt>
                            <dd>{diagnostic.code}</dd>
                        </div>
                        <div>
                            <dt>{gLang('applicationState.referenceLabel')}</dt>
                            <dd>{diagnostic.reference}</dd>
                        </div>
                    </dl>
                    <details className="ec-app-state__technical-details">
                        <summary>{gLang('applicationState.technicalDetailsLabel')}</summary>
                        <pre>{diagnosticText}</pre>
                    </details>
                </div>
            </div>
        </div>
    );
};

interface RootErrorBoundaryState {
    hasError: boolean;
    error?: unknown;
}

export class RootErrorBoundary extends Component<{ children: ReactNode }, RootErrorBoundaryState> {
    state: RootErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(error: unknown): RootErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('[Application] Root render failed:', error, errorInfo);
    }

    render() {
        return this.state.hasError ? (
            <AppLoadError error={this.state.error} source="render" />
        ) : (
            this.props.children
        );
    }
}
