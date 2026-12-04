import { Injectable, inject } from '@angular/core';
import { Observable, concatMap, from, last, map, of } from 'rxjs';
import { finalize, shareReplay, tap } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { SearchRequest, SearchResponse } from '../models/user.model';
import {
  AssignPermissionsRequest,
  CreateRoleRequest,
  RoleDetailDto,
  RoleDto,
  SearchRoleFilter,
} from '../models/role.model';

@Injectable({ providedIn: 'root' })
export class RoleService {
  private readonly api = inject(ApiService);
  /** Chỉ giữ 1 role đang xem — đủ Detail ↔ Edit. */
  private detailCache: RoleDetailDto | null = null;
  private detailInflightId: number | null = null;
  private detailInflight$: Observable<RoleDetailDto> | null = null;

  search(request: SearchRequest<SearchRoleFilter> = {}): Observable<SearchResponse<RoleDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<RoleDto>>(Endpoint.roles.search, request, context);
  }

  peekDetail(id: number): RoleDetailDto | null {
    return this.detailCache?.id === id ? this.detailCache : null;
  }

  getById(id: number, options?: { force?: boolean }): Observable<RoleDetailDto> {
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
    const request$ = this.api.get<RoleDetailDto>(Endpoint.roles.byId(id), context).pipe(
      tap((role) => this.putDetail(role)),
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

  create(request: CreateRoleRequest): Observable<RoleDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<RoleDto>(Endpoint.roles.create, request, context);
  }

  update(id: number, request: CreateRoleRequest): Observable<RoleDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<RoleDto>(Endpoint.roles.update(id), request, context).pipe(
      tap(() => {
        if (this.detailCache?.id === id) {
          this.detailCache = null;
        }
      }),
    );
  }

  assignPermissions(id: number, request: AssignPermissionsRequest): Observable<RoleDetailDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api
      .post<RoleDetailDto>(Endpoint.roles.permissions(id), request, context)
      .pipe(tap((role) => this.putDetail(role)));
  }

  delete(id: number): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    return this.api.delete<void>(Endpoint.roles.delete(id), context).pipe(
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

  private putDetail(role: RoleDetailDto): void {
    this.detailCache = role?.id != null ? role : null;
  }
}
