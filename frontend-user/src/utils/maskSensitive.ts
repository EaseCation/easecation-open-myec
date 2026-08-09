/**
 * Mask sensitive strings for display
 */

export function maskId(id: string | undefined | null): string {
    if (!id) return '-';
    if (id.length <= 6) return id;
    return id.substring(0, 3) + '***' + id.substring(id.length - 3);
}

export function maskEmail(email: string | undefined | null): string {
    if (!email) return '-';
    const parts = email.split('@');
    if (parts.length !== 2) return email;
    const local = parts[0];
    if (local.length <= 2) return '***@' + parts[1];
    return local.substring(0, 2) + '***@' + parts[1];
}
