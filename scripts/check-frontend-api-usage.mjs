#!/usr/bin/env node
/**
 * Frontend API usage quality gate.
 * Business code should go through fetchData/submitData from axiosConfig instead
 * of importing axios directly or bypassing the shared wrapper with axiosInstance.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SCAN_DIRS = ['frontend-user/src', 'frontend-admin/src', 'frontend-common']
    .map(dir => path.join(ROOT, dir))
    .filter(dir => fs.existsSync(dir));

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx']);
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage']);

const isAxiosConfigFile = filePath => filePath.endsWith(`${path.sep}axiosConfig.ts`);

function* walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!SKIP_DIRS.has(entry.name)) yield* walk(fullPath);
            continue;
        }
        if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
            yield fullPath;
        }
    }
}

const stripLineComment = line => {
    let inDouble = false;
    let inSingle = false;
    let inTemplate = false;
    for (let index = 0; index < line.length; index += 1) {
        const char = line[index];
        const next = line[index + 1];
        if (!inDouble && !inSingle && !inTemplate) {
            if (char === '/' && next === '/') return line.slice(0, index);
            if (char === '"') inDouble = true;
            else if (char === "'") inSingle = true;
            else if (char === '`') inTemplate = true;
        } else if (char === '\\') {
            index += 1;
        } else if (inDouble && char === '"') {
            inDouble = false;
        } else if (inSingle && char === "'") {
            inSingle = false;
        } else if (inTemplate && char === '`') {
            inTemplate = false;
        }
    }
    return line;
};

const collectViolations = filePath => {
    const rel = path.relative(ROOT, filePath);
    if (isAxiosConfigFile(filePath)) return [];

    const content = fs.readFileSync(filePath, 'utf8');
    const violations = [];

    const importRegex = /import\s+([^;]+?)\s+from\s+['"]([^'"]+)['"]/gs;
    for (const match of content.matchAll(importRegex)) {
        const clause = match[1].replace(/\s+/g, ' ').trim();
        const source = match[2];
        const line = content.slice(0, match.index).split(/\r?\n/).length;

        if (source === 'axios') {
            violations.push({ rel, line, message: 'Do not import axios directly; use fetchData/submitData.' });
            continue;
        }

        if (source.endsWith('axiosConfig') && !clause.startsWith('{') && !clause.startsWith('type {')) {
            violations.push({ rel, line, message: 'Do not import the default axiosInstance; use named fetchData/submitData.' });
        }
    }

    const lines = content.split(/\r?\n/);
    lines.forEach((rawLine, index) => {
        const line = stripLineComment(rawLine);
        if (/\baxiosInstance\s*\(/.test(line) || /\baxiosInstance\.(get|post|put|delete|patch|request)\s*\(/.test(line)) {
            violations.push({ rel, line: index + 1, message: 'Do not call axiosInstance directly; use fetchData/submitData.' });
        }
        if (/\baxios\.(get|post|put|delete|patch|request)\s*\(/.test(line)) {
            violations.push({ rel, line: index + 1, message: 'Do not call axios directly; use fetchData/submitData.' });
        }
    });

    const backendGameDataFetchRegex = /\bfetch\s*\([\s\S]{0,300}BACKEND_DOMAIN[\s\S]{0,300}\/ec\/(?:gamedata|sw-rating)\b/g;
    for (const match of content.matchAll(backendGameDataFetchRegex)) {
        const line = content.slice(0, match.index).split(/\r?\n/).length;
        violations.push({
            rel,
            line,
            message: 'Do not fetch backend game-data APIs directly; use fetchData/submitData from axiosConfig.',
        });
    }

    return violations;
};

const violations = [];
for (const dir of SCAN_DIRS) {
    for (const file of walk(dir)) {
        violations.push(...collectViolations(file));
    }
}

if (violations.length === 0) {
    console.log('check-frontend-api-usage: OK, frontend API calls use shared wrappers.');
    process.exit(0);
}

console.error('check-frontend-api-usage: Found frontend API wrapper bypasses:\n');
for (const violation of violations) {
    console.error(`  ${violation.rel}:${violation.line} - ${violation.message}`);
}
console.error('\nUse fetchData/submitData from @common/axiosConfig so auth refresh and error handling stay centralized.');
process.exit(1);
