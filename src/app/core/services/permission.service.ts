import { Injectable, inject } from '@angular/core';
import { Observable, concatMap, from, last, map, of } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { SearchRequest, SearchResponse } from '../models/user.model';
import {
  PermissionDto,
  PermissionRequest,
  SearchPermissionFilter,
} from '../models/role.model';

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly api = inject(ApiService);

  search(
    request: SearchRequest<SearchPermissionFilter> = {},
  ): Observable<SearchResponse<PermissionDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<PermissionDto>>(Endpoint.permissions.search, request, context);
  }

  getById(id: number): Observable<PermissionDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<PermissionDto>(Endpoint.permissions.byId(id), context);
  }

  create(request: PermissionRequest): Observable<PermissionDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<PermissionDto>(Endpoint.permissions.create, request, context);
  }

  update(id: number, request: PermissionRequest): Observable<PermissionDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<PermissionDto>(Endpoint.permissions.update(id), request, context);
  }

  delete(id: number): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    return this.api.delete<void>(Endpoint.permissions.delete(id), context);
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
}
