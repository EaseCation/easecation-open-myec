import * as publicModule from './preSendChecklists.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./preSendChecklists.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type { ChecklistItem } from './preSendChecklists.public';
export const PRE_SEND_CHECKLISTS = selectedModule.PRE_SEND_CHECKLISTS;
export const DEFAULT_CHECKLIST = selectedModule.DEFAULT_CHECKLIST;
export const getPreSendChecklist = selectedModule.getPreSendChecklist;
