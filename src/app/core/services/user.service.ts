import { Injectable, inject } from '@angular/core';
import { Observable, concatMap, finalize, from, last, map, of, shareReplay, tap } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import {
  ChangeUserStatusRequest,
  CreateUserRequest,
  ExportResponse,
  ExportUserRequest,
  ImportExcelResult,
  SearchRequest,
  SearchResponse,
  SearchUserFilter,
  UpdateUserRequest,
  UserDetailDto,
  UserDto,
} from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly api = inject(ApiService);
  /** Chỉ giữ 1 user đang xem — đủ Detail ↔ Edit, không phình theo số user. */
  private detailCache: UserDetailDto | null = null;
  private detailInflightId: number | null = null;
  private detailInflight$: Observable<UserDetailDto> | null = null;

  search(request: SearchRequest<SearchUserFilter>): Observable<SearchResponse<UserDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<UserDto>>(Endpoint.users.search, request, context);
  }

  export(request: ExportUserRequest = {}): Observable<ExportResponse> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ExportResponse>(Endpoint.users.export, request, context);
  }

  importUser(file: File): Observable<ImportExcelResult> {
    const { context } = withHttpErrorSideEffect();
    const formData = new FormData();
    formData.append('file', file);
    return this.api.postFormData<ImportExcelResult>(Endpoint.users.import, formData, context);
  }

  downloadImportTemplate(): Observable<ExportResponse> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<ExportResponse>(Endpoint.users.importTemplate, context);
  }

  create(request: CreateUserRequest): Observable<UserDetailDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<UserDetailDto>(Endpoint.users.create, request, context).pipe(
      tap((user) => this.putDetail(user)),
    );
  }

  /** Bản cache hiện tại nếu đúng id (không gọi API). */
  peekDetail(id: number): UserDetailDto | null {
    return this.detailCache?.id === id ? this.detailCache : null;
  }

  getById(id: number, options?: { force?: boolean }): Observable<UserDetailDto> {
    if (!options?.force) {
      const cached = this.peekDetail(id);
      if (cached) {
        return of(cached);
      }
      if (this.detailInflightId === id && this.detailInflight$) {
        return this.detailInflight$;
      }
    }

    const { context } = withHttpErrorSideEffect();
    const request$ = this.api.get<UserDetailDto>(Endpoint.users.byId(id), context).pipe(
      tap((user) => this.putDetail(user)),
      finalize(() => {
        if (this.detailInflightId === id) {
          this.detailInflightId = null;
          this.detailInflight$ = null;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.detailInflightId = id;
    this.detailInflight$ = request$;
    return request$;
  }

  update(id: number, request: UpdateUserRequest, file?: File | null): Observable<UserDetailDto> {
    const { context } = withHttpErrorSideEffect();
    if (file) {
      const formData = new FormData();
      formData.append(
        'data',
        new Blob([JSON.stringify(request)], { type: 'application/json' }),
      );
      formData.append('file', file);
      return this.api
        .postFormData<UserDetailDto>(Endpoint.users.update(id), formData, context)
        .pipe(tap((user) => this.putDetail(user)));
    }
    return this.api.post<UserDetailDto>(Endpoint.users.update(id), request, context).pipe(
      tap((user) => this.putDetail(user)),
    );
  }

  changeStatus(id: number, request: ChangeUserStatusRequest): Observable<UserDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<UserDto>(Endpoint.users.status(id), request, context).pipe(
      tap(() => {
        if (this.detailCache?.id === id) {
          this.detailCache = null;
        }
      }),
    );
  }

  resetPassword(id: number, newPassword: string): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<void>(Endpoint.users.resetPassword(id), { newPassword }, context);
  }

  assignRolePermission(
    id: number,
    request: { roleIds: number[]; permissionIds: number[] },
  ): Observable<UserDetailDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api
      .post<UserDetailDto>(Endpoint.users.assignRolePermission(id), request, context)
      .pipe(tap((user) => this.putDetail(user)));
  }

  delete(id: number): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    return this.api.delete<void>(Endpoint.users.delete(id), context).pipe(
      tap(() => {
        if (this.detailCache?.id === id) {
          this.detailCache = null;
        }
      }),
    );
  }

  /** Gọi lần lượt DELETE /{id} cho từng id đã chọn. */
  deleteMany(ids: number[]): Observable<void> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) {
      return of(undefined);
    }
    return from(unique).pipe(
      concatMap((id) => this.delete(id)),
      last(),
      map(() => undefined),
    );
  }

  uploadAvatar(id: number, file: File): Observable<UserDetailDto> {
    const { context } = withHttpErrorSideEffect();
    const formData = new FormData();
    formData.append('file', file);
    return this.api.postFormData<UserDetailDto>(Endpoint.users.avatar(id), formData, context).pipe(
      tap((user) => this.putDetail(user)),
    );
  }

  private putDetail(user: UserDetailDto): void {
    this.detailCache = user?.id != null ? user : null;
  }
}
