export const resolvePrivateModule = <T>(
    privateModules: Record<string, T>,
    publicModule: T
): T => Object.values(privateModules)[0] ?? publicModule;
