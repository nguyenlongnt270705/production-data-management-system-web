import { Injectable, inject } from '@angular/core';
import { Observable, concatMap, from, last, map, of } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { ApiRuleDto, ApiRuleRequest, SearchApiRuleFilter } from '../models/api-rule.model';
import { SearchRequest, SearchResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class ApiRuleService {
  private readonly api = inject(ApiService);

  search(
    request: SearchRequest<SearchApiRuleFilter> = {},
  ): Observable<SearchResponse<ApiRuleDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<ApiRuleDto>>(Endpoint.apiRules.search, request, context);
  }

  getById(id: number): Observable<ApiRuleDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<ApiRuleDto>(Endpoint.apiRules.byId(id), context);
  }

  create(request: ApiRuleRequest): Observable<ApiRuleDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ApiRuleDto>(Endpoint.apiRules.create, request, context);
  }

  update(id: number, request: ApiRuleRequest): Observable<ApiRuleDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ApiRuleDto>(Endpoint.apiRules.update(id), request, context);
  }

  delete(id: number): Observable<void> {
    const { context } = withHttpErrorSideEffect();
    return this.api.delete<void>(Endpoint.apiRules.delete(id), context);
  }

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
