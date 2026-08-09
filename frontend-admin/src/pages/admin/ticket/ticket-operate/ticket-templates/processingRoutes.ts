import * as publicModule from './processingRoutes.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./processingRoutes.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export type { ProcessingConclusion, ProcessingRoute } from './processingRoutes.public';
export const PROCESSING_ROUTES = selectedModule.PROCESSING_ROUTES;
export const getRouteById = selectedModule.getRouteById;
export const getRouteForTicketType = selectedModule.getRouteForTicketType;
