import { Injectable, inject } from '@angular/core';
import { Observable, finalize, shareReplay, tap, throwError } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import {
  withHttpErrorSideEffect,
  withSilentHttpErrorSideEffect,
} from '../interceptors/http-error.context';
import { ChangePasswordRequest, LoginRequest, LoginResponse, UserProfile } from '../models/auth.model';

const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private refreshRequest: Observable<LoginResponse> | null = null;

  accessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  refreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    const { context } = withHttpErrorSideEffect();
    return this.api
      .post<LoginResponse>(Endpoint.auth.login, request, context)
      .pipe(tap((tokens) => this.saveTokens(tokens)));
  }

  profile(): Observable<UserProfile> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<UserProfile>(Endpoint.auth.profile, context);
  }

  changePassword(request: ChangePasswordRequest): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<void>(Endpoint.auth.changePassword, request, context);
  }

  logout(): void {
    const { context } = withSilentHttpErrorSideEffect();
    this.api.post<void>(Endpoint.auth.logout, {}, context).subscribe({
      next: () => this.handleLogout(),
      error: () => this.handleLogout(),
    });
  }

  refresh(): Observable<LoginResponse> {
    const refreshToken = this.refreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('Thiếu refresh token'));
    }
    if (!this.refreshRequest) {
      const { context } = withHttpErrorSideEffect();
      this.refreshRequest = this.api
        .post<LoginResponse>(Endpoint.auth.refresh, { refreshToken }, context)
        .pipe(
          tap((tokens) => this.saveTokens(tokens)),
          finalize(() => {
            this.refreshRequest = null;
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.refreshRequest;
  }

  handleLogout(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.location.href = '/login';
  }

  private saveTokens(tokens: LoginResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  }
}
