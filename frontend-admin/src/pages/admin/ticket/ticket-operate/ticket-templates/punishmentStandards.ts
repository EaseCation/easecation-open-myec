import * as publicModule from './punishmentStandards.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./punishmentStandards.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type {
    PunishmentFastActionType,
    PunishmentStandard,
    PunishmentSuggestion,
} from './punishmentStandards.public';
export const PUNISHMENT_DURATION_PRESETS = selectedModule.PUNISHMENT_DURATION_PRESETS;
export const PUNISHMENT_STANDARDS = selectedModule.PUNISHMENT_STANDARDS;
export const matchPunishmentStandard = selectedModule.matchPunishmentStandard;
export const getPunishmentStandardOptions = selectedModule.getPunishmentStandardOptions;
export const getPunishmentSuggestionByStandardId =
    selectedModule.getPunishmentSuggestionByStandardId;
export const inferPunishmentStandard = selectedModule.inferPunishmentStandard;
