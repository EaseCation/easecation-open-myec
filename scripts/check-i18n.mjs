#!/usr/bin/env node
/**
 * CI script: check i18n key usage for gLang().
 * - Parse language objects via Babel AST (supports nested keys, e.g. a.b.c).
 * - Parse gLang(...) usages via Babel AST to avoid matching comments/strings.
 * - Validate:
 *   1) exact keys: gLang('x.y.z')
 *   2) dynamic patterns: gLang(`x.${id}.z`) / gLang('x.' + id)
 * - Exit 0 when no issues, otherwise 1.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getNodeText, parseSource, walkAst } from './lib/source-ast.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const COMMON_LANGUAGE_FILE = path.join(ROOT, 'frontend-common', 'language.ts');
const COMMON_PRIVATE_LANGUAGE_FILE = path.join(ROOT, 'frontend-common', 'language.private.ts');
const ADMIN_LANGUAGE_FILE = path.join(ROOT, 'frontend-admin', 'src', 'language', 'language.ts');
const ADMIN_PRIVATE_LANGUAGE_FILE = path.join(
    ROOT,
    'frontend-admin',
    'src',
    'language',
    'language.private.ts'
);

const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx']);

function exists(filePath) {
    return fs.existsSync(filePath);
}

function toRelative(filePath) {
    return path.relative(ROOT, filePath);
}

function escapeRegex(input) {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getPropertyName(node) {
    if (!node) return null;
    if (node.type === 'Identifier') {
        return node.name;
    }
    if (node.type === 'StringLiteral' || node.type === 'NumericLiteral') {
        return String(node.value);
    }
    if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
        return node.quasis[0]?.value.cooked ?? node.quasis[0]?.value.raw ?? null;
    }
    return null;
}

function unwrapExpression(expr) {
    let current = expr;
    while (true) {
        if (current.type === 'ParenthesizedExpression') {
            current = current.expression;
            continue;
        }
        if (
            current.type === 'TSAsExpression' ||
            current.type === 'TSTypeAssertion' ||
            current.type === 'TSSatisfiesExpression'
        ) {
            current = current.expression;
            continue;
        }
        return current;
    }
}

function looksLikeDynamicObject(expr) {
    return (
        expr.type === 'Identifier' ||
        expr.type === 'MemberExpression' ||
        expr.type === 'CallExpression'
    );
}

function flattenObjectLiteral(node, prefix, exactKeys, wildcardPrefixes) {
    for (const prop of node.properties) {
        if (prop.type === 'ObjectProperty') {
            const name = getPropertyName(prop.key);
            if (!name) continue;
            const fullKey = prefix ? `${prefix}.${name}` : name;
            if (prop.shorthand) {
                wildcardPrefixes.add(fullKey);
                continue;
            }
            const initializer = unwrapExpression(prop.value);
            if (initializer.type === 'ObjectExpression') {
                flattenObjectLiteral(initializer, fullKey, exactKeys, wildcardPrefixes);
            } else if (looksLikeDynamicObject(initializer)) {
                wildcardPrefixes.add(fullKey);
            } else {
                exactKeys.add(fullKey);
            }
            continue;
        }
    }
}

function getExportedObjectLiteral(filePath, exportName) {
    const content = fs.readFileSync(filePath, 'utf8');
    const sourceFile = parseSource(content, filePath);

    for (const statement of sourceFile.program.body) {
        if (
            statement.type !== 'ExportNamedDeclaration' ||
            statement.declaration?.type !== 'VariableDeclaration'
        ) {
            continue;
        }
        for (const declaration of statement.declaration.declarations) {
            if (
                declaration.id.type !== 'Identifier' ||
                declaration.id.name !== exportName ||
                !declaration.init
            ) {
                continue;
            }
            const initializer = unwrapExpression(declaration.init);
            if (initializer.type === 'ObjectExpression') {
                return initializer;
            }
        }
    }

    return null;
}

function extractLanguageKeys(filePath, exportName) {
    const exactKeys = new Set();
    const wildcardPrefixes = new Set();
    if (!exists(filePath)) return { exactKeys, wildcardPrefixes };

    const objectLiteral = getExportedObjectLiteral(filePath, exportName);
    if (!objectLiteral) return { exactKeys, wildcardPrefixes };

    flattenObjectLiteral(objectLiteral, '', exactKeys, wildcardPrefixes);
    return { exactKeys, wildcardPrefixes };
}

function mergeKeyCollections(collections) {
    return {
        exactKeys: new Set(collections.flatMap(item => Array.from(item.exactKeys))),
        wildcardPrefixes: new Set(collections.flatMap(item => Array.from(item.wildcardPrefixes))),
    };
}

function getAdminLanguageKeys() {
    const mergedKeys = mergeKeyCollections([
        extractLanguageKeys(COMMON_LANGUAGE_FILE, 'languageConfig'),
        extractLanguageKeys(COMMON_PRIVATE_LANGUAGE_FILE, 'languageConfig'),
        extractLanguageKeys(ADMIN_LANGUAGE_FILE, 'adminLanguageConfig'),
        extractLanguageKeys(ADMIN_PRIVATE_LANGUAGE_FILE, 'adminPrivateLanguageConfig'),
    ]);
    const exactKeys = new Set(mergedKeys.exactKeys);
    const wildcardPrefixes = new Set(mergedKeys.wildcardPrefixes);

    // frontend-admin/src/language/index.ts promotes ticketMyAdmin.adminMain.* -> adminMain.*
    for (const key of exactKeys) {
        const prefix = 'ticketMyAdmin.adminMain.';
        if (key.startsWith(prefix)) {
            exactKeys.add(`adminMain.${key.slice(prefix.length)}`);
        }
    }
    for (const prefix of wildcardPrefixes) {
        const sourcePrefix = 'ticketMyAdmin.adminMain.';
        if (prefix.startsWith(sourcePrefix)) {
            wildcardPrefixes.add(`adminMain.${prefix.slice(sourcePrefix.length)}`);
        }
    }

    return { exactKeys, wildcardPrefixes };
}

function getUserLanguageKeys() {
    return mergeKeyCollections([
        extractLanguageKeys(COMMON_LANGUAGE_FILE, 'languageConfig'),
        extractLanguageKeys(COMMON_PRIVATE_LANGUAGE_FILE, 'languageConfig'),
    ]);
}

function* walkFiles(dirPath) {
    if (!exists(dirPath)) return;

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
            if (entry.name === 'node_modules' || entry.name === 'dist') continue;
            yield* walkFiles(fullPath);
            continue;
        }

        const ext = path.extname(entry.name);
        if (EXTENSIONS.has(ext)) {
            yield fullPath;
        }
    }
}

function expressionToTokens(expr) {
    if (expr.type === 'ParenthesizedExpression') {
        return expressionToTokens(expr.expression);
    }

    if (expr.type === 'StringLiteral') {
        return [{ kind: 'text', value: expr.value }];
    }

    if (expr.type === 'TemplateLiteral') {
        const tokens = [];
        for (let index = 0; index < expr.quasis.length; index += 1) {
            const text = expr.quasis[index].value.cooked ?? expr.quasis[index].value.raw;
            if (text) {
                tokens.push({ kind: 'text', value: text });
            }
            if (index < expr.expressions.length) {
                tokens.push({ kind: 'wildcard' });
            }
        }
        return tokens;
    }

    if (expr.type === 'BinaryExpression' && expr.operator === '+') {
        const left = expressionToTokens(expr.left);
        const right = expressionToTokens(expr.right);
        if (!left || !right) return null;
        return [...left, ...right];
    }

    return null;
}

function tokensToMatcher(tokens) {
    if (!tokens || tokens.length === 0) return null;

    const merged = [];
    for (const token of tokens) {
        const last = merged[merged.length - 1];
        if (token.kind === 'text' && last?.kind === 'text') {
            last.value += token.value;
        } else {
            merged.push({ ...token });
        }
    }

    const hasWildcard = merged.some(t => t.kind === 'wildcard');
    const textOnly = merged.every(t => t.kind === 'text');

    if (textOnly) {
        const value = merged.map(t => t.value).join('');
        return { type: 'exact', value };
    }

    if (!hasWildcard) return null;

    let pattern = '^';
    let display = '';
    for (const token of merged) {
        if (token.kind === 'wildcard') {
            pattern += '.*';
            display += '*';
        } else {
            pattern += escapeRegex(token.value);
            display += token.value;
        }
    }
    pattern += '$';

    return {
        type: 'pattern',
        value: display || '*',
        regex: new RegExp(pattern),
    };
}

function collectGLangUsagesInFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const sourceFile = parseSource(content, filePath);

    const usages = [];

    walkAst(sourceFile, node => {
        if (
            node.type === 'CallExpression' &&
            node.callee.type === 'Identifier' &&
            node.callee.name === 'gLang' &&
            node.arguments.length > 0
        ) {
            const arg = node.arguments[0];
            if (arg.type === 'SpreadElement' || arg.type === 'JSXNamespacedName') return;
            const line = arg.loc.start.line;
            const tokens = expressionToTokens(arg);
            const matcher = tokensToMatcher(tokens);

            if (!matcher) {
                usages.push({
                    type: 'dynamic',
                    file: toRelative(filePath),
                    line,
                    text: getNodeText(content, arg),
                });
            } else {
                usages.push({
                    ...matcher,
                    file: toRelative(filePath),
                    line,
                });
            }
        }
    });
    return usages;
}

function collectGLangUsages(dirs) {
    const allUsages = [];
    for (const dirPath of dirs) {
        if (!exists(dirPath)) continue;
        for (const filePath of walkFiles(dirPath)) {
            allUsages.push(...collectGLangUsagesInFile(filePath));
        }
    }
    return allUsages;
}

function checkUsages(panelName, languageKeys, sourceDirs) {
    const usages = collectGLangUsages(sourceDirs);
    const exactKeyList = Array.from(languageKeys.exactKeys);
    const wildcardPrefixList = Array.from(languageKeys.wildcardPrefixes);

    function hasKey(key) {
        if (languageKeys.exactKeys.has(key)) return true;
        return wildcardPrefixList.some(prefix => key === prefix || key.startsWith(`${prefix}.`));
    }

    function matchesPattern(regex) {
        if (exactKeyList.some(key => regex.test(key))) return true;
        return wildcardPrefixList.some(
            prefix => regex.test(`${prefix}.__DYNAMIC__`) || regex.test(prefix)
        );
    }

    const missingExact = new Map();
    const missingPattern = new Map();
    const dynamicUnresolved = new Map();

    for (const usage of usages) {
        if (usage.type === 'exact') {
            if (!hasKey(usage.value) && !missingExact.has(usage.value)) {
                missingExact.set(usage.value, usage);
            }
            continue;
        }

        if (usage.type === 'pattern') {
            const matched = matchesPattern(usage.regex);
            if (!matched && !missingPattern.has(usage.value)) {
                missingPattern.set(usage.value, usage);
            }
            continue;
        }

        if (!dynamicUnresolved.has(usage.text)) {
            dynamicUnresolved.set(usage.text, usage);
        }
    }

    console.log(`Checking ${panelName}:`);

    if (missingExact.size === 0 && missingPattern.size === 0) {
        console.log('  OK: no undefined i18n keys found.');
    } else {
        if (missingExact.size > 0) {
            console.log(`  Undefined exact keys (${missingExact.size}):`);
            for (const [key, usage] of missingExact) {
                console.log(`    - ${key} (${usage.file}:${usage.line})`);
            }
        }

        if (missingPattern.size > 0) {
            console.log(`  Undefined dynamic key patterns (${missingPattern.size}):`);
            for (const [pattern, usage] of missingPattern) {
                console.log(`    - ${pattern} (${usage.file}:${usage.line})`);
            }
        }
    }

    if (dynamicUnresolved.size > 0) {
        console.log(
            `  Note: ${dynamicUnresolved.size} dynamic gLang(...) call(s) could not be statically validated.`
        );
    }

    return {
        missingExact,
        missingPattern,
        dynamicUnresolved,
    };
}

function main() {
    if (!exists(COMMON_LANGUAGE_FILE)) {
        console.error(`i18n check failed: missing file ${toRelative(COMMON_LANGUAGE_FILE)}`);
        process.exit(1);
    }
    if (!exists(ADMIN_LANGUAGE_FILE)) {
        console.error(`i18n check failed: missing file ${toRelative(ADMIN_LANGUAGE_FILE)}`);
        process.exit(1);
    }

    console.log('=== I18n Key Check ===\n');

    const adminKeys = getAdminLanguageKeys();
    const userKeys = getUserLanguageKeys();

    const adminResult = checkUsages('Admin Panel', adminKeys, [
        path.join(ROOT, 'frontend-admin', 'src'),
        path.join(ROOT, 'frontend-common'),
    ]);
    console.log('');
    const userResult = checkUsages('User Panel', userKeys, [
        path.join(ROOT, 'frontend-user', 'src'),
        path.join(ROOT, 'frontend-common'),
    ]);

    const issueCount =
        adminResult.missingExact.size +
        adminResult.missingPattern.size +
        userResult.missingExact.size +
        userResult.missingPattern.size;

    if (issueCount === 0) {
        console.log('\ncheck:i18n OK');
        process.exit(0);
    }

    console.error(`\ncheck:i18n failed: found ${issueCount} undefined i18n key issue(s).`);
    process.exit(1);
}

main();
