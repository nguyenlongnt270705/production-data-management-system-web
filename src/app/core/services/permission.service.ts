import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { SearchRequest, SearchResponse } from '../models/user.model';
import { PermissionDto } from '../models/role.model';

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly api = inject(ApiService);

  search(
    request: SearchRequest<Record<string, unknown>> = {},
  ): Observable<SearchResponse<PermissionDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<PermissionDto>>(Endpoint.permissions.search, request, context);
  }
}
