#!/usr/bin/env node
/**
 * Source encoding quality gate.
 * Ensures tracked source-like files are UTF-8 and do not contain common mojibake markers.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SOURCE_EXTENSIONS = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.mjs',
    '.cjs',
    '.json',
    '.css',
    '.scss',
    '.html',
    '.md',
    '.sql',
    '.yml',
    '.yaml',
    '.sh',
]);
const replacementChar = String.fromCharCode(0xfffd);
const gbkMojibake = String.fromCharCode(0x951f, 0x65a4, 0x62f7);
const latin1Mojibake = String.fromCharCode(0x00ef, 0x00bf, 0x00bd);
const repeatedUnknownMojibake = replacementChar.repeat(4);
// Store signatures as code points so this checker does not flag its own source.
const commonGbkMojibakeTokens = [
    [0x935b, 0x3126, 0x59e4],
    [0x7ee0, 0xff04, 0x608a],
    [0x7f01, 0x71bb, 0xe178],
    [0x7487, 0x8bf2, 0x5f47],
    [0x9350, 0x6b0f, 0x53c6],
    [0x6434, 0x65c0, 0x5bdc],
    [0x6434, 0x65c7, 0x769f, 0x9422],
    [0x7487, 0x30e5, 0x5f3d, 0x68e3],
    [0x941c, 0x2541, 0xe18d],
    [0x93c7, 0x5b58, 0x67ca],
    [0x9354, 0x3126, 0x20ac],
    [0x5a13, 0x546f, 0x2516],
    [0x9359, 0xe045, 0x6d3f],
].map(codePoints => String.fromCodePoint(...codePoints));
const MOJIBAKE_PATTERNS = [
    { name: 'replacement character', token: replacementChar },
    { name: 'gbk replacement mojibake', token: gbkMojibake },
    { name: 'double replacement mojibake', token: replacementChar.repeat(2) },
    { name: 'latin1 replacement mojibake', token: latin1Mojibake },
    { name: 'repeated unknown mojibake', token: repeatedUnknownMojibake },
    ...commonGbkMojibakeTokens.map(token => ({
        name: 'likely UTF-8-as-GBK mojibake',
        token,
    })),
];
const LATIN1_MOJIBAKE_CHARS = new Set(
    [
        0x00c3,
        0x00c2,
        0x00e5,
        0x00e6,
        0x00e7,
        0x00e8,
        0x00e9,
        0x00e4,
        0x00f6,
        0x00fc,
        0x00f0,
        0x00d0,
        0x00d1,
    ].map(code => String.fromCharCode(code))
);

const listTrackedFiles = () =>
    execFileSync('git', ['ls-files', '-z'], { cwd: ROOT })
        .toString('utf8')
        .split('\0')
        .filter(Boolean);

const shouldScan = relPath => {
    return SOURCE_EXTENSIONS.has(path.extname(relPath));
};

const hasLatin1MojibakeRun = line => {
    let runLength = 0;
    for (const char of line) {
        if (LATIN1_MOJIBAKE_CHARS.has(char)) {
            runLength += 1;
            if (runLength >= 3) return true;
        } else {
            runLength = 0;
        }
    }
    return false;
};

const violations = [];
for (const rel of listTrackedFiles()) {
    if (!shouldScan(rel)) continue;

    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) continue;
    const bytes = fs.readFileSync(file);
    let text;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
        violations.push({ rel, line: 1, message: `file is not valid UTF-8 (${error.message})` });
        continue;
    }

    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
        let foundMojibake = false;
        for (const pattern of MOJIBAKE_PATTERNS) {
            if (line.includes(pattern.token)) {
                violations.push({ rel, line: index + 1, message: `contains ${pattern.name}` });
                foundMojibake = true;
                break;
            }
        }
        if (!foundMojibake && hasLatin1MojibakeRun(line)) {
            violations.push({
                rel,
                line: index + 1,
                message: 'contains likely UTF-8-as-Latin-1 mojibake',
            });
        }
    });
}

if (violations.length === 0) {
    console.log('check-source-encoding: OK, tracked source files are UTF-8 without mojibake markers.');
    process.exit(0);
}

console.error('check-source-encoding: Found source encoding issues:\n');
for (const violation of violations) {
    console.error(`  ${violation.rel}:${violation.line} - ${violation.message}`);
}
console.error('\nSave source files as UTF-8 and fix garbled text before merging.');
process.exit(1);
