/// <reference types="node" />

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('admin application loading layout', () => {
    it('shows a shared loading indicator and label without waiting for component-library styles', () => {
        const source = readSource(
            '../frontend-common/components/ApplicationState/ApplicationState.tsx'
        );

        expect(source).toContain('ec-app-loading__indicator');
        expect(source).toContain('ec-app-state__label');
        expect(source).toContain('role="status"');
        expect(source).toContain("display: 'flex'");
        expect(source).toContain("alignItems: 'center'");
        expect(source).toContain("justifyContent: 'center'");
        expect(source).not.toContain("from 'antd'");
    });

    it('uses the shared loading and recoverable error states during authentication', () => {
        const source = readSource('../frontend-common/contexts/AuthContext.tsx');

        expect(source).toContain('<AppLoading />');
        expect(source).toContain('<AppLoadError');
        expect(source).toContain('AUTH_REQUEST_TIMEOUT_MS');
        expect(source).not.toContain("background: 'Canvas'");
    });

    it('uses the vertically centered compact modal for the short entrust reminder', () => {
        const source = readSource('src/pages/admin/admin-dashboard/components/EntrustList.tsx');
        const reminder = source.match(
            /<ResponsiveModal\s+size="([^"]+)"\s+open=\{newEntrustModalOpen\}/
        );

        expect(reminder?.[1]).toBe('compact');
    });
});
