import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { isJwtExpired } from '../utils/jwt.util';
import { AuthService } from '../services/auth.service';
import { isForceLogout, skipsAccessToken, skipsRefresh } from './interceptor.util';

const RETRY_HEADER = 'X-Auth-Retry';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  if (shouldRefreshFirst(auth, req)) {
    return refreshAndSend(auth, req, next);
  }

  return next(withAccessToken(auth, req)).pipe(
    catchError((error: unknown) => {
      if (isForceLogout(error)) {
        auth.handleLogout();
        return throwError(() => error);
      }
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !skipsRefresh(req.url) &&
        !req.headers.has(RETRY_HEADER)
      ) {
        return refreshAndSend(auth, req, next);
      }
      return throwError(() => error);
    }),
  );
};

function shouldRefreshFirst(auth: AuthService, req: HttpRequest<unknown>): boolean {
  if (skipsRefresh(req.url) || req.headers.has(RETRY_HEADER) || !auth.refreshToken()) {
    return false;
  }
  const accessToken = auth.accessToken();
  return !accessToken || isJwtExpired(accessToken);
}

function refreshAndSend(
  auth: AuthService,
  req: HttpRequest<unknown>,
  next: Parameters<HttpInterceptorFn>[1],
) {
  return auth.refresh().pipe(
    switchMap(() => next(withAccessToken(auth, req, true))),
    catchError((error: unknown) => {
      auth.handleLogout();
      return throwError(() => error);
    }),
  );
}

function withAccessToken(
  auth: AuthService,
  req: HttpRequest<unknown>,
  retry = false,
): HttpRequest<unknown> {
  const headers: Record<string, string> = {};
  if (retry) {
    headers[RETRY_HEADER] = '1';
  }
  if (!skipsAccessToken(req.url)) {
    const token = auth.accessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return Object.keys(headers).length > 0 ? req.clone({ setHeaders: headers }) : req;
}
