import { HttpErrorResponse } from '@angular/common/http';

import { Endpoint } from '../api/endpoint';
import { shouldForceLogout } from '../utils/session-logout.util';

const SKIP_ACCESS_TOKEN = [Endpoint.auth.login, Endpoint.auth.refresh];
const SKIP_REFRESH = [Endpoint.auth.login, Endpoint.auth.refresh, Endpoint.auth.logout];

export function skipsAccessToken(url: string): boolean {
  const path = requestPath(url);
  return SKIP_ACCESS_TOKEN.some((item) => path.includes(item));
}

export function skipsRefresh(url: string): boolean {
  const path = requestPath(url);
  return SKIP_REFRESH.some((item) => path.includes(item));
}

export function isAuthExemptUrl(url: string): boolean {
  return skipsAccessToken(url);
}

export function readErrorCode(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse) || !isRecord(error.error)) {
    return null;
  }
  const code = error.error['errorCode'];
  return typeof code === 'string' ? code : null;
}

export function readErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && isRecord(error.error)) {
    const message = error.error['message'];
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }
  return 'Không kết nối được máy chủ';
}

export function isForceLogout(error: unknown): boolean {
  return shouldForceLogout(readErrorCode(error));
}

function requestPath(url: string): string {
  try {
    return new URL(url, 'http://localhost').pathname;
  } catch {
    return url;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
