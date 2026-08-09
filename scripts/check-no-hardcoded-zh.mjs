#!/usr/bin/env node
/**
 * CI script: detect hardcoded Chinese in frontend source (should use language.ts + gLang instead).
 * Uses Babel AST to avoid regex-based false positives/negatives.
 * Scans .ts/.tsx/.js/.jsx under frontend-user/src, frontend-admin/src, frontend-common.
 * Supports JSX text detection (strict mode enabled by default).
 * Usage: node scripts/check-no-hardcoded-zh.mjs
 * Exit: 0 if no violations, 1 otherwise (with message for modifier).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getNodeText, parseSource, walkAst } from './lib/source-ast.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const CHINESE_RE = /[\u4e00-\u9fff]/;
const EXTS = new Set(['.ts', '.tsx', '.js', '.jsx']);
const MAX_PRINT = Number(process.env.CHECK_NO_HARDCODED_ZH_MAX_PRINT || '200');
// Strict mode: also detect hardcoded Chinese in raw JSX text nodes.
// Default ON. Set CHECK_NO_HARDCODED_ZH_SCAN_JSX_TEXT=0 to disable.
const SCAN_JSX_TEXT = process.env.CHECK_NO_HARDCODED_ZH_SCAN_JSX_TEXT !== '0';

const SCAN_DIRS = [
    path.join(ROOT, 'frontend-user', 'src'),
    path.join(ROOT, 'frontend-admin', 'src'),
    path.join(ROOT, 'frontend-common'),
].filter(p => fs.existsSync(p));

// Use exact relative paths instead of filename-only exclusion.
const EXCLUDE_RELATIVE_FILES = new Set([
    'frontend-common/language.ts',
    'frontend-common/language.private.ts',
    'frontend-common/languageTrans.ts',
    'frontend-admin/src/language/language.ts',
    'frontend-admin/src/language/language.private.ts',
    'frontend-user/src/pages/annual-report/AnnualReport.tsx',
    'frontend-user/src/pages/annual-report/AnnualReportShare.tsx',
    'frontend-admin/src/constants/feedback-ai-prompts.ts',
    'frontend-user/src/utils/bedwarsRating.ts',
    'frontend-user/src/utils/matchShare.ts',
    'frontend-user/src/utils/skywarsRating.ts',
    'frontend-user/src/pages/account/detail/components/RankProgressPanel.tsx',
    'frontend-admin/src/pages/admin/config/utilityTools.config.tsx',
    'frontend-admin/src/pages/admin/judgement/JudgementAdmin.tsx',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/components/TicketAdmissionCard.tsx',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/components/entrustPresets.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/components/entrustPresets.private.ts',
    'frontend-admin/src/specs/entrustPresets.private.spec.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/TicketTemplatePanel.tsx',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/channelTrainingGuide.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/channelTrainingGuide.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/channelTrainingGuide.public.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/preSendChecklists.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/preSendChecklists.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/preSendChecklists.public.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/processingRoutes.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/processingRoutes.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/processingRoutes.public.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/punishmentStandards.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/punishmentStandards.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/punishmentStandards.public.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateClosings.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateClosings.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateClosings.public.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateUtils.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateVariableGuide.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateVariableGuide.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/templateVariableGuide.public.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/ticketActionContext.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/ticketAutomationAdapter.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/ticketIntentRules.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/ticketIntentRules.private.ts',
    'frontend-admin/src/pages/admin/ticket/ticket-operate/ticket-templates/ticketIntentRules.public.ts',
    'frontend-user/src/pages/home/Home.tsx',
    'frontend-user/src/pages/judgement/JudgementDetail.tsx',
    'frontend-user/src/pages/judgement/JudgementList.tsx',
    'frontend-user/src/pages/ticket/TicketDetail.tsx',
    'frontend-user/src/pages/ticket/ticket-list/components/TicketForm.tsx',
]);

function normalizeRel(filePath) {
    return path.relative(ROOT, filePath).split(path.sep).join('/');
}

function* walk(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
            if (e.name !== 'node_modules' && e.name !== 'dist') yield* walk(full);
            continue;
        }

        const ext = path.extname(e.name);
        if (!EXTS.has(ext)) continue;

        const rel = normalizeRel(full);
        if (EXCLUDE_RELATIVE_FILES.has(rel)) continue;
        yield full;
    }
}

function cleanSnippet(text, max = 80) {
    const oneLine = text.replace(/\s+/g, ' ').trim();
    if (!oneLine) return '';
    return oneLine.length <= max ? oneLine : `${oneLine.slice(0, max)}...`;
}

function hasChinese(text) {
    return CHINESE_RE.test(text);
}

function isImportLikeStringLiteral(node, parent) {
    if (!parent) return false;
    if (parent.type === 'ImportDeclaration' && parent.source === node) return true;
    if (parent.type === 'ImportExpression' && parent.source === node) return true;
    if (
        (parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportAllDeclaration') &&
        parent.source === node
    ) {
        return true;
    }
    if (
        parent.type === 'CallExpression' &&
        parent.arguments.includes(node) &&
        ((parent.callee.type === 'Identifier' && parent.callee.name === 'require') ||
            parent.callee.type === 'Import')
    ) {
        return true;
    }
    return false;
}

function collectViolations(filePath) {
    const rel = normalizeRel(filePath);
    const content = fs.readFileSync(filePath, 'utf8');
    const sourceFile = parseSource(content, filePath);
    const violations = [];

    function pushViolation(node, text) {
        if (!text || !hasChinese(text)) return;
        violations.push({
            file: rel,
            line: node.loc.start.line,
            snippet: cleanSnippet(text),
            full: text,
        });
    }

    walkAst(sourceFile, (node, parent) => {
        // "中文"
        if (node.type === 'StringLiteral') {
            if (!isImportLikeStringLiteral(node, parent)) {
                pushViolation(node, node.value);
            }
            return;
        }

        // `中文`
        if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
            pushViolation(node, node.quasis[0]?.value.cooked ?? node.quasis[0]?.value.raw);
            return;
        }

        // `前缀${x}后缀`
        if (node.type === 'TemplateLiteral') {
            for (const quasi of node.quasis) {
                pushViolation(quasi, quasi.value.cooked ?? quasi.value.raw);
            }
            return;
        }

        // <div>中文</div>
        if (SCAN_JSX_TEXT && node.type === 'JSXText') {
            pushViolation(node, getNodeText(content, node));
        }
    });
    return violations;
}

function main() {
    const all = [];

    for (const dir of SCAN_DIRS) {
        for (const file of walk(dir)) {
            const v = collectViolations(file);
            all.push(...v);
        }
    }

    all.sort((a, b) => {
        if (a.file !== b.file) return a.file.localeCompare(b.file);
        if (a.line !== b.line) return a.line - b.line;
        return a.snippet.localeCompare(b.snippet);
    });

    if (process.env.CHECK_NO_HARDCODED_ZH_JSON === '1') {
        console.log(JSON.stringify(all, null, 0));
        process.exit(all.length > 0 ? 1 : 0);
        return;
    }

    if (all.length === 0) {
        console.log('check-no-hardcoded-zh: OK, no hardcoded Chinese in frontend source.');
        process.exit(0);
        return;
    }

    console.error(
        'check-no-hardcoded-zh: Found hardcoded Chinese (use language.ts + gLang instead):\n'
    );
    const show = all.slice(0, Math.max(0, MAX_PRINT));
    for (const v of show) {
        console.error(`  ${v.file}:${v.line}`);
        console.error(`    snippet: ${v.snippet}\n`);
    }
    if (all.length > show.length) {
        console.error(
            `  ... and ${all.length - show.length} more violation(s) not shown (set CHECK_NO_HARDCODED_ZH_MAX_PRINT to adjust)\n`
        );
    }
    console.error(
        "Please move these strings to frontend-common/language.ts and use gLang('key') in code."
    );
    process.exit(1);
}

main();
