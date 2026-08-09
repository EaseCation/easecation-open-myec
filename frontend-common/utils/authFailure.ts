const SESSION_AUTH_EPF_CODES = new Set([8002, 8003]);

export const isSessionAuthFailure = (status: unknown, epfCode: unknown): boolean => {
    const normalizedStatus = Number(status || 0);
    const normalizedCode = Number(epfCode || 0);

    return (
        (normalizedStatus === 401 && SESSION_AUTH_EPF_CODES.has(normalizedCode)) ||
        (normalizedStatus === 403 && normalizedCode === 8003)
    );
};
