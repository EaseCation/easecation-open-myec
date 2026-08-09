import * as publicModule from './templateVariableGuide.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./templateVariableGuide.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type { VariableGuide } from './templateVariableGuide.public';
export const TEMPLATE_VARIABLE_GUIDE = selectedModule.TEMPLATE_VARIABLE_GUIDE;
export const getVariableGuide = selectedModule.getVariableGuide;
