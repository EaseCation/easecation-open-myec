import * as publicModule from './entrustPresets.public';
import { resolvePrivateModule } from '../ticket-templates/privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./entrustPresets.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type { EntrustPreset } from './entrustPresets.public';
export const QUICK_ENTRUST_LABEL = selectedModule.QUICK_ENTRUST_LABEL;
export const ENTRUST_PRESETS = selectedModule.ENTRUST_PRESETS;
export const SPECIAL_ENTRUST_CONFIRMATION = selectedModule.SPECIAL_ENTRUST_CONFIRMATION;
export const requiresSpecialEntrustConfirmation =
    selectedModule.requiresSpecialEntrustConfirmation;
