import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { SearchRequest, SearchResponse } from '../models/user.model';
import { ProductionSessionDto, SearchSessionFilter } from '../models/session.model';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(ApiService);

  search(
    request: SearchRequest<SearchSessionFilter> = {},
  ): Observable<SearchResponse<ProductionSessionDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<ProductionSessionDto>>(
      Endpoint.sessions.search,
      request,
      context,
    );
  }
}
