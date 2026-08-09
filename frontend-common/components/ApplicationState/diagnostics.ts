export type ApplicationFailureSource = 'render' | 'authentication' | 'protected-bundle';

export type ApplicationFailureCategory =
    | 'render'
    | 'authenticationTimeout'
    | 'authenticationNetwork'
    | 'authenticationServer'
    | 'authenticationRequest'
    | 'protectedBundleVersion'
    | 'protectedBundleTimeout'
    | 'protectedBundleAccess'
    | 'protectedBundleNetwork'
    | 'protectedBundleIntegrity'
    | 'protectedBundleManifest'
    | 'protectedBundleExecution'
    | 'protectedBundleUnknown';

export interface ApplicationDiagnostic {
    category: ApplicationFailureCategory;
    code: string;
    reference: string;
    occurredAt: string;
    path: string;
    userAgent: string;
    technicalMessage: string;
}

const readErrorField = (error: unknown, field: string): unknown => {
    try {
        if (error && typeof error === 'object' && field in error) {
            return (error as Record<string, unknown>)[field];
        }
    } catch {
        // Some browser errors are host objects whose properties can throw when read.
    }
    return undefined;
};

const readErrorMessage = (error: unknown): string => {
    if (typeof error === 'string') return error;

    const name = readErrorField(error, 'name');
    const message = readErrorField(error, 'message');
    const parts = [name, message].filter(value => typeof value === 'string' && value.trim());
    if (parts.length > 0) return parts.join(': ');

    try {
        return error == null ? '' : String(error);
    } catch {
        return '';
    }
};

const sanitizeTechnicalMessage = (message: string): string =>
    message
        .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
        .replace(/(https?:\/\/[^\s?#]+)\?[^\s#]*/gi, '$1?[redacted]')
        .replace(/([?&](?:access_token|code|jwt|refresh_token|token)=)[^&\s]+/gi, '$1[redacted]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 400);

const readHttpStatus = (error: unknown): number => {
    const response = readErrorField(error, 'response');
    const status = readErrorField(response, 'status');
    return typeof status === 'number' ? status : Number(status) || 0;
};

const isTimeoutError = (error: unknown, message: string): boolean => {
    const code = String(readErrorField(error, 'code') || '').toUpperCase();
    const name = String(readErrorField(error, 'name') || '').toLowerCase();
    return (
        code === 'ECONNABORTED' ||
        code === 'ETIMEDOUT' ||
        name === 'aborterror' ||
        /timed?\s*out|timeout|aborted/i.test(message)
    );
};

const classifyAuthenticationFailure = (
    error: unknown,
    message: string
): Pick<ApplicationDiagnostic, 'category' | 'code'> => {
    if (isTimeoutError(error, message)) {
        return { category: 'authenticationTimeout', code: 'MYEC-AUTH-TIMEOUT' };
    }

    const status = readHttpStatus(error);
    if (status >= 500) {
        return { category: 'authenticationServer', code: 'MYEC-AUTH-SERVER' };
    }

    const code = String(readErrorField(error, 'code') || '').toUpperCase();
    if (
        code === 'ERR_NETWORK' ||
        (!status && /network|failed to fetch|load failed/i.test(message))
    ) {
        return { category: 'authenticationNetwork', code: 'MYEC-AUTH-NETWORK' };
    }

    return { category: 'authenticationRequest', code: 'MYEC-AUTH-REQUEST' };
};

const classifyProtectedBundleFailure = (
    error: unknown,
    message: string
): Pick<ApplicationDiagnostic, 'category' | 'code'> => {
    if (readErrorField(error, 'code') === 'PROTECTED_BUNDLE_VERSION_MISMATCH') {
        return { category: 'protectedBundleVersion', code: 'MYEC-BUNDLE-VERSION' };
    }
    if (isTimeoutError(error, message)) {
        return { category: 'protectedBundleTimeout', code: 'MYEC-BUNDLE-TIMEOUT' };
    }
    if (/unauthorized|\b401\b|\b403\b/i.test(message)) {
        return { category: 'protectedBundleAccess', code: 'MYEC-BUNDLE-ACCESS' };
    }
    if (/sha-?256|hash mismatch|decrypt|aes-gcm|operationerror|tampered/i.test(message)) {
        return { category: 'protectedBundleIntegrity', code: 'MYEC-BUNDLE-INTEGRITY' };
    }
    if (/manifest|missing js entry/i.test(message)) {
        return { category: 'protectedBundleManifest', code: 'MYEC-BUNDLE-MANIFEST' };
    }
    if (/download|network|failed to fetch|load failed/i.test(message)) {
        return { category: 'protectedBundleNetwork', code: 'MYEC-BUNDLE-NETWORK' };
    }

    const name = String(readErrorField(error, 'name') || '');
    if (/syntaxerror|referenceerror|typeerror/i.test(name) || /module|blob|import/i.test(message)) {
        return { category: 'protectedBundleExecution', code: 'MYEC-BUNDLE-EXECUTION' };
    }
    return { category: 'protectedBundleUnknown', code: 'MYEC-BUNDLE-UNKNOWN' };
};

const createReference = (): string => {
    const timePart = Date.now().toString(36).toUpperCase();
    try {
        const randomPart = crypto.randomUUID().replaceAll('-', '').slice(0, 6).toUpperCase();
        return `${timePart}-${randomPart}`;
    } catch {
        const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
        return `${timePart}-${randomPart}`;
    }
};

export const createApplicationDiagnostic = (
    source: ApplicationFailureSource,
    error: unknown
): ApplicationDiagnostic => {
    const rawMessage = readErrorMessage(error);
    const classification =
        source === 'authentication'
            ? classifyAuthenticationFailure(error, rawMessage)
            : source === 'protected-bundle'
              ? classifyProtectedBundleFailure(error, rawMessage)
              : ({ category: 'render', code: 'MYEC-RENDER' } as const);

    let path = '/';
    let userAgent = '';
    try {
        path = window.location.pathname || '/';
    } catch {
        // Do not let diagnostic collection hide the original application error.
    }
    try {
        userAgent = navigator.userAgent;
    } catch {
        // User agent is optional diagnostic context.
    }

    return {
        ...classification,
        reference: createReference(),
        occurredAt: new Date().toISOString(),
        path,
        userAgent,
        technicalMessage: sanitizeTechnicalMessage(rawMessage),
    };
};
