#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getNodeText, parseSource, walkAst } from './lib/source-ast.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoots = ['frontend-user/src', 'frontend-admin/src', 'frontend-common']
    .map(relativePath => path.join(root, relativePath))
    .filter(fs.existsSync);
const sourceExtensions = new Set(['.css', '.less', '.scss', '.js', '.jsx', '.ts', '.tsx']);
const codeExtensions = new Set(['.js', '.jsx', '.ts', '.tsx']);
const skippedDirectories = new Set(['coverage', 'dist', 'node_modules']);

// These experiences deliberately own their geometry and full-surface interaction model.
const customInteractionScopes = [
    'frontend-user/src/pages/annual-report/',
    'frontend-user/src/pages/weekly-report/',
];

// 已登记的叙事型动效可以保留内容相关的时长，但仍必须显式列出过渡属性，
// 且不得永久占用合成层或用布局属性做 transition。
const customMotionScopes = [
    'frontend-user/src/pages/annual-report/',
    'frontend-user/src/pages/weekly-report/',
    'frontend-user/src/pages/replay/',
    'frontend-user/src/pages/media/',
    'frontend-user/src/pages/account/detail/components/Farm',
    'frontend-user/src/pages/home/Home',
];

// 已登记的自定义视觉范围（DESIGN.md「自定义体验」）：内部允许中间层叠值与自有断点。
// 首页 Hero 仅豁免层叠中间值，内容区断点仍须符合标准，故不在断点豁免列表中。
const customLayerScopes = [
    'frontend-user/src/pages/annual-report/',
    'frontend-user/src/pages/weekly-report/',
    'frontend-user/src/pages/replay/',
    'frontend-user/src/pages/media/',
    'frontend-user/src/pages/account/detail/components/Farm',
    'frontend-user/src/pages/home/Home.css',
];
const customBreakpointScopes = customLayerScopes.filter(scope => !scope.endsWith('Home.css'));

// 已登记的自定义体验可继续拥有专用 Modal/Drawer 几何；普通业务弹层必须走共享封装。
const customOverlayScopes = [
    'frontend-user/src/pages/annual-report/',
    'frontend-user/src/pages/weekly-report/',
    'frontend-user/src/pages/replay/',
    'frontend-user/src/pages/media/MediaCenter.tsx',
    'frontend-user/src/pages/home/Home.tsx',
    'frontend-user/src/pages/feedback/components/FeedbackJavaZoneHero.tsx',
    'frontend-user/src/pages/account/detail/components/Farm',
    'frontend-user/src/pages/account/detail/components/BedWarsMatchDetail.tsx',
    'frontend-user/src/pages/account/detail/components/SkyWarsMatchDetail.tsx',
    'frontend-user/src/pages/account/detail/components/PlayerHero.tsx',
];

// DESIGN.md「字体」：字号豁免范围同自定义视觉范围（首页 Home.css 一并豁免）。
const customFontScopes = [...customLayerScopes];

// 存量违规 baseline：首次收紧规则时把暂不处理的存量登记在此，只允许减少、不允许新增。
// 结构：rawOverlay 记录每个文件仍允许的原生弹层数量，fontSize 记录存量字面字号。
const baselinePath = path.join(root, 'scripts', 'design-language-baseline.json');
const baseline = fs.existsSync(baselinePath)
    ? JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
    : { fontSize: {} };

// DESIGN.md「层级（z-index）」：业务代码层级上限，覆盖层一律交给 Ant Design。
const maxBusinessZIndex = 100;
// DESIGN.md「响应式 → 断点」：max-width 取档位减 1，min-width 取档位值。
const allowedMaxWidths = new Set(['575', '767', '1199']);
const allowedMinWidths = new Set(['576', '768', '1200']);

const deprecatedCardItemProps = new Set([
    'backgroundColor',
    'borderColor',
    'descColor',
    'hoverColor',
    'isDark',
    'isResponsive',
    'textColor',
]);

const violations = [];

function* walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const filePath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            if (!skippedDirectories.has(entry.name)) yield* walk(filePath);
        } else if (entry.isFile() && sourceExtensions.has(path.extname(entry.name))) {
            yield filePath;
        }
    }
}

const relativePath = filePath => path.relative(root, filePath).split(path.sep).join('/');

const addViolation = (file, node, message) => {
    violations.push({ file, line: node.loc?.start.line ?? 1, message });
};

const getJsxName = name => (name?.type === 'JSXIdentifier' ? name.name : null);

const getAttributeName = attribute =>
    attribute.type === 'JSXAttribute' && attribute.name.type === 'JSXIdentifier'
        ? attribute.name.name
        : null;

const getAttribute = (attributes, name) =>
    attributes.find(attribute => getAttributeName(attribute) === name);

const getLiteralAttributeValue = attribute => {
    if (!attribute || attribute.type !== 'JSXAttribute') return null;
    if (attribute.value?.type === 'StringLiteral') return attribute.value.value;
    return null;
};

const isFalseAttribute = attribute =>
    attribute?.type === 'JSXAttribute' &&
    attribute.value?.type === 'JSXExpressionContainer' &&
    attribute.value.expression?.type === 'BooleanLiteral' &&
    attribute.value.expression.value === false;

const getOpeningElementName = node =>
    node?.type === 'JSXElement' ? getJsxName(node.openingElement.name) : null;

const lineOf = (content, index) => content.slice(0, index).split(/\r?\n/).length;

const getStaticTransitionDeclarations = (file, content) => {
    const declarations = [];
    const isStylesheet = /\.(?:css|less|scss)$/.test(file);
    const pattern = isStylesheet
        ? /\btransition(?:-property|-duration|-timing-function|-delay)?\s*:\s*([^;]+);/gi
        : /\btransition(?:Property|Duration|TimingFunction|Delay)?\s*:\s*(['"`])([\s\S]*?)\1/g;

    for (const match of content.matchAll(pattern)) {
        declarations.push({
            index: match.index,
            value: isStylesheet ? match[1] : match[2],
        });
    }

    return declarations;
};

function checkMotionStyles(file, content) {
    const isCustomMotionScope = customMotionScopes.some(scope => file.startsWith(scope));
    const forbiddenTransitionProperty =
        /\b(?:width|height|top|right|bottom|left|margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|filter|backdrop-filter)\b/i;

    for (const declaration of getStaticTransitionDeclarations(file, content)) {
        const value = declaration.value.replace(/\s+/g, ' ').trim();
        if (/\ball\b/i.test(value)) {
            violations.push({
                file,
                line: lineOf(content, declaration.index),
                message: 'List transition properties explicitly; `transition: all` is forbidden.',
            });
        }

        const forbiddenProperty = value.match(forbiddenTransitionProperty)?.[0];
        if (forbiddenProperty) {
            violations.push({
                file,
                line: lineOf(content, declaration.index),
                message: `Do not transition layout or paint-heavy property \`${forbiddenProperty}\`; use transform and opacity.`,
            });
        }

        const isReducedMotionOverride = /^1ms(?:\s*!important)?$/i.test(value);
        if (
            !isCustomMotionScope &&
            !isReducedMotionOverride &&
            /\b\d*\.?\d+(?:ms|s)\b/i.test(value)
        ) {
            violations.push({
                file,
                line: lineOf(content, declaration.index),
                message:
                    'Use the shared --motion-duration-* and --motion-ease-* tokens instead of literal transition timing.',
            });
        }
    }

    const willChangePattern =
        /\b(?:will-change|willChange)\s*:\s*(?:['"`]\s*)?(?!auto\b|none\b)([^;,'"`}\n]+)/gi;
    for (const match of content.matchAll(willChangePattern)) {
        violations.push({
            file,
            line: lineOf(content, match.index),
            message:
                'Permanent `will-change` is forbidden; add it only immediately before complex motion and remove it afterwards.',
        });
    }

    const forcedReflowPattern =
        /^[\t ]*(?:void\s+)?[A-Za-z_$][\w$.[\]]*\.(?:offset(?:Width|Height)|getBoundingClientRect\(\))\s*;[\t ]*$/gm;
    for (const match of content.matchAll(forcedReflowPattern)) {
        violations.push({
            file,
            line: lineOf(content, match.index),
            message:
                'Do not use a standalone layout read to force reflow and restart animation; switch animation names or state instead.',
        });
    }
}

function checkStyles(file, content) {
    checkMotionStyles(file, content);

    // 层级（z-index）：非自定义范围必须全部使用 --ec-z-* token；自定义范围也不得超过业务上限。
    const isCustomLayerScope = customLayerScopes.some(scope => file.startsWith(scope));
    const zIndexPattern = /\bz-index\s*:\s*(-?\d+)|\bzIndex\s*:\s*['"]?(-?\d+)['"]?/g;
    for (const match of content.matchAll(zIndexPattern)) {
        const value = Number(match[1] ?? match[2]);
        if (!isCustomLayerScope) {
            violations.push({
                file,
                line: lineOf(content, match.index),
                message: `Use the --ec-z-* tokens instead of a literal z-index (${value}); see DESIGN.md "层级（z-index）".`,
            });
        } else if (value > maxBusinessZIndex) {
            violations.push({
                file,
                line: lineOf(content, match.index),
                message: `z-index ${value} exceeds the business ceiling (--ec-z-sticky: ${maxBusinessZIndex}); overlays must come from Ant Design.`,
            });
        }
    }

    // 断点：只允许 576 / 768 / 1200 三档，max-width 写档位减 1，min-width 写档位值。
    if (!customBreakpointScopes.some(scope => file.startsWith(scope))) {
        const mediaPattern = /@media[^{]*?\((max|min)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)/g;
        for (const match of content.matchAll(mediaPattern)) {
            const [, bound, width] = match;
            const allowed = bound === 'max' ? allowedMaxWidths : allowedMinWidths;
            if (!allowed.has(width)) {
                violations.push({
                    file,
                    line: lineOf(content, match.index),
                    message: `Non-standard breakpoint (${bound}-width: ${width}px); use only the 576/768/1200 tiers, see DESIGN.md "响应式 → 断点".`,
                });
            }
        }
    }

    // 字号：普通页面必须使用 --ec-font-* token 或 AntD fontSize token；
    // 存量字面值登记在 baseline 中渐进收口，新增字面值直接报错。
    if (customFontScopes.some(scope => file.startsWith(scope))) return;
    const fontBaseline = baseline.fontSize?.[file] ?? [];
    const fontPattern =
        /\bfont-size\s*:\s*(\d+(?:\.\d+)?)px|\bfontSize\s*:\s*(\d+(?:\.\d+)?)\b|\bfontSize\s*:\s*['"](\d+(?:\.\d+)?)px['"]/g;
    for (const match of content.matchAll(fontPattern)) {
        const value = `${match[1] ?? match[2] ?? match[3]}px`;
        if (fontBaseline.includes(value)) continue;
        violations.push({
            file,
            line: lineOf(content, match.index),
            message: `Literal font-size ${value} is not in the baseline; use the --ec-font-* tokens or AntD fontSize tokens, see DESIGN.md "字体".`,
        });
    }
}

function checkSource(filePath, file, content) {
    let ast;
    try {
        ast = parseSource(content, filePath);
    } catch (error) {
        violations.push({ file, line: 1, message: `Could not parse source: ${error.message}` });
        return;
    }

    const isCustomInteractionScope = customInteractionScopes.some(scope => file.startsWith(scope));
    const cssModules = new Map();
    const rawOverlaySeen = { Modal: 0, Drawer: 0 };
    const parents = new WeakMap();
    const overlayChildComponents = new Set();

    walkAst(ast, (node, parent) => {
        if (parent) parents.set(node, parent);
    });

    const findAncestorElement = (node, names) => {
        let current = parents.get(node);
        if (current?.type === 'JSXElement' && current.openingElement === node) {
            current = parents.get(current);
        }
        while (current) {
            const name = getOpeningElementName(current);
            if (name && names.has(name)) return current;
            current = parents.get(current);
        }
        return null;
    };

    walkAst(ast, node => {
        if (node.type !== 'JSXOpeningElement') return;
        const name = getJsxName(node.name);
        if (!name || !/^[A-Z]/.test(name)) return;
        if (findAncestorElement(node, new Set(['ResponsiveModal', 'ResponsiveDrawer']))) {
            overlayChildComponents.add(name);
        }
    });

    const getEnclosingComponentName = node => {
        let current = parents.get(node);
        while (current) {
            if (current.type === 'FunctionDeclaration' && current.id?.name) {
                return current.id.name;
            }
            if (current.type === 'VariableDeclarator' && current.id.type === 'Identifier') {
                return current.id.name;
            }
            current = parents.get(current);
        }
        return null;
    };

    walkAst(ast, node => {
        if (node.type !== 'ImportDeclaration' || !node.source.value.endsWith('.module.css')) return;
        const defaultImport = node.specifiers.find(
            specifier => specifier.type === 'ImportDefaultSpecifier'
        );
        if (!defaultImport) return;

        const cssPath = path.resolve(path.dirname(filePath), node.source.value);
        if (!fs.existsSync(cssPath)) {
            addViolation(file, node, `CSS Module does not exist: ${node.source.value}`);
            return;
        }

        const css = fs.readFileSync(cssPath, 'utf8');
        const classNames = new Set(
            [...css.matchAll(/\.([A-Za-z_][\w-]*)/g)].map(match => match[1])
        );
        cssModules.set(defaultImport.local.name, classNames);
    });

    walkAst(ast, node => {
        if (
            node.type === 'CallExpression' &&
            node.callee.type === 'MemberExpression' &&
            !node.callee.computed &&
            node.callee.object.type === 'Identifier' &&
            node.callee.property.type === 'Identifier' &&
            ((node.callee.object.name === 'message' &&
                node.callee.property.name === 'useMessage') ||
                (node.callee.object.name === 'Modal' && node.callee.property.name === 'useModal'))
        ) {
            addViolation(
                file,
                node,
                'Use App.useApp() from the root Ant Design App context instead of rendering a local feedback context holder.'
            );
            return;
        }

        if (node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression') {
            if (node.object.type !== 'Identifier' || !cssModules.has(node.object.name)) return;
            const className = node.computed
                ? node.property.type === 'StringLiteral'
                    ? node.property.value
                    : null
                : node.property.type === 'Identifier'
                  ? node.property.name
                  : null;
            if (className && !cssModules.get(node.object.name).has(className)) {
                addViolation(
                    file,
                    node,
                    `CSS Module class \`${node.object.name}.${className}\` is not defined.`
                );
            }
            return;
        }

        if (node.type !== 'JSXOpeningElement') return;
        const name = getJsxName(node.name);
        if (!name) return;

        if (
            (name === 'Modal' || name === 'Drawer') &&
            file !== 'frontend-common/components/Overlay/ResponsiveOverlay.tsx' &&
            !customOverlayScopes.some(scope => file.startsWith(scope))
        ) {
            rawOverlaySeen[name] += 1;
            const allowedCount = baseline.rawOverlay?.[name]?.[file] ?? 0;
            if (rawOverlaySeen[name] > allowedCount) {
                addViolation(
                    file,
                    node,
                    `New raw <${name}> is not allowed; use Responsive${name} or register a custom experience.`
                );
            }
        }

        if (
            (name === 'ResponsiveModal' || name === 'ResponsiveDrawer') &&
            file !== 'frontend-common/components/Overlay/ResponsiveOverlay.tsx'
        ) {
            const size = getLiteralAttributeValue(getAttribute(node.attributes, 'size'));
            const allowedSizes =
                name === 'ResponsiveModal'
                    ? new Set(['compact', 'standard'])
                    : new Set(['small', 'standard', 'large']);
            if (!allowedSizes.has(size)) {
                addViolation(file, node, `${name} must explicitly use a documented size tier.`);
            }

            const overlayElement = parents.get(node);
            const firstContentElement = overlayElement?.children?.find(
                child => child.type !== 'JSXText' || child.value.trim()
            );
            const contentStyle = firstContentElement
                ? firstContentElement.type === 'JSXElement'
                    ? getAttribute(firstContentElement.openingElement.attributes, 'style')
                    : null
                : null;
            if (
                contentStyle &&
                /\b(?:marginTop|paddingTop)\b/.test(getNodeText(content, contentStyle))
            ) {
                addViolation(
                    file,
                    contentStyle,
                    'Do not add marginTop or paddingTop to the overlay content root; shared header spacing already defines this gap.'
                );
            }
        }

        if (
            (name === 'Modal' ||
                name === 'Drawer' ||
                name === 'ResponsiveModal' ||
                name === 'ResponsiveDrawer') &&
            isFalseAttribute(getAttribute(node.attributes, 'footer'))
        ) {
            addViolation(
                file,
                node,
                `${name} uses footer={null} when no standard footer is rendered; footer={false} is not supported.`
            );
        }

        if (name === 'Form') {
            const responsiveOverlay = findAncestorElement(
                node,
                new Set(['ResponsiveModal', 'ResponsiveDrawer'])
            );
            const enclosingComponent = getEnclosingComponentName(node);
            const isOverlayForm =
                Boolean(responsiveOverlay) || overlayChildComponents.has(enclosingComponent);
            if (isOverlayForm && !isFalseAttribute(getAttribute(node.attributes, 'preserve'))) {
                addViolation(
                    file,
                    node,
                    'Forms inside responsive overlays must explicitly use `preserve={false}` so closed overlays do not retain stale fields.'
                );
            }

            const styleAttribute = getAttribute(node.attributes, 'style');
            if (
                isOverlayForm &&
                styleAttribute &&
                /\b(?:marginTop|paddingTop)\b/.test(getNodeText(content, styleAttribute))
            ) {
                addViolation(
                    file,
                    styleAttribute,
                    'Do not add marginTop or paddingTop to an overlay Form; use the shared title-to-content spacing.'
                );
            }

            if (
                responsiveOverlay &&
                getOpeningElementName(responsiveOverlay) === 'ResponsiveModal' &&
                getAttribute(responsiveOverlay.openingElement.attributes, 'footer')
            ) {
                addViolation(
                    file,
                    responsiveOverlay.openingElement,
                    'Form modals must use the standard ResponsiveModal footer instead of footer={null} or a custom footer.'
                );
            }
        }

        if (
            (name === 'Modal' || name === 'ResponsiveModal') &&
            !customOverlayScopes.some(scope => file.startsWith(scope)) &&
            findAncestorElement(node, new Set(['Modal', 'ResponsiveModal']))
        ) {
            addViolation(
                file,
                node,
                'Do not nest one modal inside another; render sibling overlays and show only one at a time.'
            );
        }

        const onClick = getAttribute(node.attributes, 'onClick');
        const onClickSource = onClick ? getNodeText(content, onClick) : '';
        if (
            !isCustomInteractionScope &&
            (name === 'div' || name === 'span') &&
            onClick &&
            /\b(?:navigate|window\.open|location\.(?:assign|replace))\b/.test(onClickSource)
        ) {
            addViolation(file, node, `Use a semantic link instead of navigating from <${name}>.`);
        }

        if (name === 'CardItem') {
            for (const attribute of node.attributes) {
                const attributeName = getAttributeName(attribute);
                if (deprecatedCardItemProps.has(attributeName)) {
                    addViolation(
                        file,
                        attribute,
                        `CardItem appearance is token-owned; remove \`${attributeName}\`.`
                    );
                }
            }
        }

        if (
            (name === 'PageShell' || name === 'AdminPage') &&
            file !== 'frontend-common/components/PageLayout/PageLayout.tsx'
        ) {
            const variant = node.attributes.find(
                attribute => getAttributeName(attribute) === 'variant'
            );
            const value = getLiteralAttributeValue(variant);
            if (value !== 'standard' && value !== 'wide') {
                addViolation(
                    file,
                    variant ?? node,
                    `${name} must explicitly use only \`standard\` (800px) or \`wide\` (1200px).`
                );
            }
        }

        if (name === 'PageHeader' || name === 'AdminPage') {
            const actions = getAttribute(node.attributes, 'actions');
            const actionsSource = actions ? getNodeText(content, actions) : '';
            if (/ArrowLeftOutlined/.test(actionsSource) && /\bnavigate\b/.test(actionsSource)) {
                addViolation(
                    file,
                    actions,
                    `Use \`${name} back={{ to, label }}\` instead of placing return navigation in \`actions\`.`
                );
            }
        }
    });
}

if (process.argv.includes('--motion-self-test')) {
    checkMotionStyles(
        'frontend-user/src/pages/account/__motion-check-fixture.tsx',
        `const style = {
            transition: 'all 200ms ease, width 200ms ease',
            willChange: 'transform',
        };
        void element.offsetWidth;
        `
    );

    const expectedMessages = [
        '`transition: all` is forbidden',
        'Do not transition layout or paint-heavy property',
        'Use the shared --motion-duration-*',
        'Permanent `will-change` is forbidden',
        'Do not use a standalone layout read to force reflow',
    ];
    const missingMessage = expectedMessages.find(expected =>
        violations.every(violation => !violation.message.includes(expected))
    );
    if (missingMessage) {
        console.error(`check-design-language motion self-test failed: ${missingMessage}`);
        process.exit(1);
    }

    console.log('check-design-language motion self-test: OK');
    process.exit(0);
}

for (const sourceRoot of sourceRoots) {
    for (const filePath of walk(sourceRoot)) {
        const file = relativePath(filePath);
        const content = fs.readFileSync(filePath, 'utf8');
        checkStyles(file, content);
        if (codeExtensions.has(path.extname(filePath))) checkSource(filePath, file, content);
    }
}

if (violations.length === 0) {
    console.log('check-design-language: OK, shared layout and interaction rules are consistent.');
    process.exit(0);
}

console.error('check-design-language: Found design-language violations:\n');
for (const violation of violations) {
    console.error(`  ${violation.file}:${violation.line} - ${violation.message}`);
}
console.error('\nSee DESIGN.md for the design contract.');
process.exit(1);
