import * as publicModule from './templateClosings.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./templateClosings.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type { TemplateClosing, TemplateClosingType } from './templateClosings.public';
export const TEMPLATE_CLOSINGS = selectedModule.TEMPLATE_CLOSINGS;
export const getClosingByType = selectedModule.getClosingByType;
