import * as publicModule from './ticketIntentRules.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./ticketIntentRules.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type { TicketIntentRule, TicketIntentType } from './ticketIntentRules.public';
export const TICKET_INTENT_RULES = selectedModule.TICKET_INTENT_RULES;
export const GENERAL_INTENT = selectedModule.GENERAL_INTENT;
