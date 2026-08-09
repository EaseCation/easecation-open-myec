import { parse } from '@babel/parser';
import path from 'node:path';

export function parseSource(content, filePath) {
    const extension = path.extname(filePath).toLowerCase();
    const plugins = [];
    if (extension === '.ts' || extension === '.tsx') plugins.push('typescript');
    if (extension === '.jsx' || extension === '.tsx') plugins.push('jsx');

    return parse(content, {
        sourceFilename: filePath,
        sourceType: 'unambiguous',
        plugins,
    });
}

export function walkAst(node, visit, parent = null) {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') return;
    visit(node, parent);

    for (const [key, value] of Object.entries(node)) {
        if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments') continue;
        if (Array.isArray(value)) {
            for (const child of value) {
                walkAst(child, visit, node);
            }
        } else {
            walkAst(value, visit, node);
        }
    }
}

export function getNodeText(content, node) {
    return content.slice(node.start, node.end);
}
