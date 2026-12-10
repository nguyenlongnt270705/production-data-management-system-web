import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, of, shareReplay, tap, throwError } from 'rxjs';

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
  private profileRequest: Observable<UserProfile> | null = null;

  /** Profile đã load — dùng chung toàn app, không gọi API lại khi đổi trang. */
  readonly profile = signal<UserProfile | null>(null);

  accessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  refreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<LoginResponse>(Endpoint.auth.login, request, context).pipe(
      tap((tokens) => {
        this.clearProfileState();
        this.saveTokens(tokens);
      }),
    );
  }

  /**
   * Lấy profile từ state; chỉ gọi API khi chưa có.
   * Redis trên BE vẫn cache khi cần hit API — FE không gọi lặp khi đổi route.
   */
  ensureProfile(): Observable<UserProfile> {
    const cached = this.profile();
    if (cached) {
      return of(cached);
    }
    if (!this.profileRequest) {
      const { context } = withHttpErrorSideEffect();
      this.profileRequest = this.api.get<UserProfile>(Endpoint.auth.profile, context).pipe(
        tap((profile) => this.profile.set(profile)),
        finalize(() => {
          this.profileRequest = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.profileRequest;
  }

  /** Ép tải lại profile (sau đổi mật khẩu / cập nhật user hiện tại). */
  reloadProfile(): Observable<UserProfile> {
    this.clearProfileState();
    return this.ensureProfile();
  }

  changePassword(request: ChangePasswordRequest): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    const refreshToken = this.refreshToken();
    return this.api.post<void>(
      Endpoint.auth.changePassword,
      {
        ...request,
        ...(refreshToken ? { refreshToken } : {}),
      },
      context,
    );
  }

  logout(): void {
    const { context } = withSilentHttpErrorSideEffect();
    this.api.post<void>(Endpoint.auth.logout, {}, context).subscribe({
      next: () => this.handleLogout(),
      error: () => this.handleLogout(),
    });
  }

  /**
   * Sau đổi mật khẩu: session/refresh BE đã hủy — chỉ clear local, không gọi /logout
   * (tránh 401 SESSION_EXPIRED trên request logout).
   */
  forceReLoginAfterPasswordChange(): void {
    sessionStorage.setItem('authNotice', 'PASSWORD_CHANGED');
    this.handleLogout();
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
    this.clearProfileState();
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.location.href = '/login';
  }

  /** User hiện tại có vai trò quản trị hệ thống (SA) không. */
  isSystemAdmin(): boolean {
    return (this.profile()?.roles ?? []).some((role) => !!role.systemAdmin);
  }

  hasPermission(code: string): boolean {
    const permissions = this.profile()?.permissions ?? [];
    return permissions.some((item) => item.code === code);
  }

  hasAnyPermission(codes: readonly string[]): boolean {
    if (codes.length === 0) {
      return true;
    }
    const held = new Set((this.profile()?.permissions ?? []).map((item) => item.code));
    return codes.some((code) => held.has(code));
  }

  private clearProfileState(): void {
    this.profile.set(null);
    this.profileRequest = null;
  }

  private saveTokens(tokens: LoginResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  }
}
