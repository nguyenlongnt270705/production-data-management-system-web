import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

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

  create(request: ApiRuleRequest): Observable<ApiRuleDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ApiRuleDto>(Endpoint.apiRules.create, request, context);
  }
}
