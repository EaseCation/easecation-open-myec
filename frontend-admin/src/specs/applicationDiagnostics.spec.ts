/// <reference types="node" />

import { describe, expect, it } from '@jest/globals';
import { createApplicationDiagnostic } from '@common/components/ApplicationState/diagnostics';

describe('application startup diagnostics', () => {
    it('classifies render errors without exposing the current query string', () => {
        Object.defineProperty(globalThis, 'window', {
            configurable: true,
            value: { location: { pathname: '/admin/panel', search: '?token=secret' } },
        });
        Object.defineProperty(globalThis, 'navigator', {
            configurable: true,
            value: { userAgent: 'Test Browser' },
        });

        const diagnostic = createApplicationDiagnostic(
            'render',
            new TypeError('Cannot read properties of undefined')
        );

        expect(diagnostic.code).toBe('MYEC-RENDER');
        expect(diagnostic.category).toBe('render');
        expect(diagnostic.path).toBe('/admin/panel');
        expect(JSON.stringify(diagnostic)).not.toContain('secret');
    });

    it('separates authentication timeout, network, and server failures', () => {
        expect(
            createApplicationDiagnostic('authentication', {
                code: 'ECONNABORTED',
                message: 'timeout of 15000ms exceeded',
            }).code
        ).toBe('MYEC-AUTH-TIMEOUT');
        expect(
            createApplicationDiagnostic('authentication', {
                code: 'ERR_NETWORK',
                message: 'Network Error',
            }).code
        ).toBe('MYEC-AUTH-NETWORK');
        expect(
            createApplicationDiagnostic('authentication', {
                message: 'Request failed',
                response: { status: 503 },
            }).code
        ).toBe('MYEC-AUTH-SERVER');
    });

    it('classifies protected bundle failures and redacts credentials', () => {
        const diagnostic = createApplicationDiagnostic(
            'protected-bundle',
            new Error(
                'SHA-256 hash mismatch?token=top-secret at https://example.test/app?theme=secret Bearer abc.def.ghi'
            )
        );

        expect(diagnostic.code).toBe('MYEC-BUNDLE-INTEGRITY');
        expect(diagnostic.technicalMessage).toContain('token=[redacted]');
        expect(diagnostic.technicalMessage).toContain('Bearer [redacted]');
        expect(diagnostic.technicalMessage).not.toContain('top-secret');
        expect(diagnostic.technicalMessage).not.toContain('theme=secret');
        expect(diagnostic.technicalMessage).not.toContain('abc.def.ghi');
    });

    it('classifies a protected bundle version mismatch as a reloadable update', () => {
        const diagnostic = createApplicationDiagnostic('protected-bundle', {
            code: 'PROTECTED_BUNDLE_VERSION_MISMATCH',
            message: 'Protected bundle version mismatch: shell old, manifest new',
        });

        expect(diagnostic.code).toBe('MYEC-BUNDLE-VERSION');
        expect(diagnostic.category).toBe('protectedBundleVersion');
    });
});
