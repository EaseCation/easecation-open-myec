import { obfuscate, type ObfuscateOptions } from 'js-confuser';
import type { Plugin } from 'vite';

const options: ObfuscateOptions = {
    target: 'browser',
    preset: 'high',
    // These transforms are unsafe after Rolldown has bundled and minified a chunk.
    pack: false,
    variableMasking: false,
    globalConcealing: false,
    flatten: false,
    controlFlowFlattening: false,
    dispatcher: false,
    renameGlobals: false,
    renameVariables: false,
    stringConcealing: false,
    stringEncoding: false,
};

export function javascriptConfuserPlugin(): Plugin {
    return {
        name: 'javascript-confuser',
        enforce: 'post',
        async renderChunk(code, chunk) {
            // Vendor code is already minified and does not contain our application logic.
            if (chunk.name === 'vendor' || chunk.fileName.includes('vendor')) return null;

            const result = await obfuscate(code, options);
            return { code: result.code, map: null };
        },
    };
}
