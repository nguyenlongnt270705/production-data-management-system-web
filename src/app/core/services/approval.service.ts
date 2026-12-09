import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiService } from '../api/api.service';
import { Endpoint } from '../api/endpoint';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { ApprovalRequestDto, SearchApprovalFilter } from '../models/approval.model';
import { SearchRequest, SearchResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class ApprovalService {
  private readonly api = inject(ApiService);

  search(
    request: SearchRequest<SearchApprovalFilter> = {},
  ): Observable<SearchResponse<ApprovalRequestDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<ApprovalRequestDto>>(
      Endpoint.approvals.search,
      request,
      context,
    );
  }

  approve(id: number): Observable<ApprovalRequestDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ApprovalRequestDto>(Endpoint.approvals.approve(id), {}, context);
  }

  reject(id: number, reason: string): Observable<ApprovalRequestDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ApprovalRequestDto>(Endpoint.approvals.reject(id), { reason }, context);
  }

  getById(id: number): Observable<ApprovalRequestDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<ApprovalRequestDto>(Endpoint.approvals.byId(id), context);
  }
}
