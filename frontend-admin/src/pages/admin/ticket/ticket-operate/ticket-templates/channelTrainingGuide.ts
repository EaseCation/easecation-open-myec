import * as publicModule from './channelTrainingGuide.public';
import { resolvePrivateModule } from './privateModule';

const privateModules = import.meta.glob<typeof publicModule>('./channelTrainingGuide.private.ts', {
    eager: true,
});
const selectedModule = resolvePrivateModule(privateModules, publicModule);

export const CHANNEL_TRAINING_GUIDE = selectedModule.CHANNEL_TRAINING_GUIDE;
export const getChannelTrainingGuide = selectedModule.getChannelTrainingGuide;
