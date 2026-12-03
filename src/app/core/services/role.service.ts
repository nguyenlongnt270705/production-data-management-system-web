import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { SearchRequest, SearchResponse } from '../models/user.model';
import { RoleDetailDto, RoleDto } from '../models/role.model';

@Injectable({ providedIn: 'root' })
export class RoleService {
  private readonly api = inject(ApiService);

  search(request: SearchRequest<Record<string, unknown>> = {}): Observable<SearchResponse<RoleDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<RoleDto>>(Endpoint.roles.search, request, context);
  }

  getById(id: number): Observable<RoleDetailDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<RoleDetailDto>(Endpoint.roles.byId(id), context);
  }
}
