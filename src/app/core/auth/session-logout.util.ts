export const FORCE_LOGOUT_ERROR_CODES = new Set([
  'SESSION_EXPIRED',
  'SESSION_REPLACED',
  'INVALID_REFRESH_TOKEN',
  'ACCOUNT_INACTIVE',
]);

export function shouldForceLogout(errorCode: string | null | undefined): boolean {
  return errorCode != null && FORCE_LOGOUT_ERROR_CODES.has(errorCode);
}
