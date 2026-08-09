/// <reference types="node" />

import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('UtilityToolEntry design contract', () => {
    const componentSource = readSource('src/pages/admin/components/UtilityToolEntry.tsx');
    const styleSource = readSource('src/pages/admin/components/UtilityToolEntry.module.css');

    it('uses links for navigation, buttons for actions, and native disabled semantics', () => {
        expect(componentSource).toContain('<Link to={to}');
        expect(componentSource).toContain('<button type="button" onClick={onClick}');
        expect(componentSource).toContain('<button type="button" disabled');
    });

    it('defines the required interaction and reduced-motion states', () => {
        expect(styleSource).toContain('.entry:not(:disabled):hover');
        expect(styleSource).toContain('.entry:not(:disabled):active');
        expect(styleSource).toContain('.entry:disabled');
        expect(styleSource).toContain('.entry:focus-visible');
        expect(styleSource).toContain('@media (prefers-reduced-motion: reduce)');
    });

    it('keeps the standalone entry page on the standard page width', () => {
        const pageSource = readSource('src/pages/admin/utility-tools/UtilityTools.tsx');

        expect(pageSource).toContain('<PageShell variant="standard">');
    });

    it('keeps the dashboard section heading hierarchy continuous', () => {
        const panelSource = readSource('src/pages/admin/admin-dashboard/AdminToolsPanel.tsx');

        expect(panelSource).toContain('<Title level={2}');
        expect(panelSource).toContain('<Title level={3}');
        expect(panelSource).not.toContain('<Title level={4}');
        expect(panelSource).not.toContain('<Title level={5}');
    });
});
