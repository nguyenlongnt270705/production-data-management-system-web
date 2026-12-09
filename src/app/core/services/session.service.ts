import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiService } from '../api/api.service';
import { Endpoint } from '../api/endpoint';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import { SearchRequest, SearchResponse } from '../models/user.model';
import { ApprovalRequestDto } from '../models/approval.model';
import {
  CreateSessionRequest,
  ProductionSessionDto,
  ProductionLine,
  SearchSessionFilter,
  Shift,
  StaffOption,
} from '../models/session.model';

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

  /** Tạo phiên = gửi yêu cầu phê duyệt; trả về yêu cầu PENDING vừa tạo. */
  create(body: CreateSessionRequest): Observable<ApprovalRequestDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ApprovalRequestDto>(Endpoint.sessions.create, body, context);
  }

  /** Chốt ca (TC xác nhận): trả về phiên kèm họ tên + email người chốt. */
  close(id: number): Observable<ProductionSessionDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<ProductionSessionDto>(Endpoint.sessions.close(id), {}, context);
  }

  /** Phiếu của line trong ngày (yyyy-MM-dd) + ca để vẽ chart; null nếu chưa có / không được xem. */
  dashboard(lineCode: ProductionLine, productionDate: string, shift: Shift): Observable<ProductionSessionDto | null> {
    const { context } = withHttpErrorSideEffect();
    const query = new URLSearchParams({ lineCode, productionDate, shift }).toString();
    return this.api.get<ProductionSessionDto | null>(`${Endpoint.sessions.dashboard}?${query}`, context);
  }

  /** Tên lỗi line đã nhập (gợi ý khi gõ). */
  defectNames(lineCode: ProductionLine): Observable<string[]> {
    const query = new URLSearchParams({ lineCode }).toString();
    return this.api.get<string[]>(`${Endpoint.sessions.defectNames}?${query}`);
  }

  /** User đang hoạt động để chọn nhân sự cho phiên (lọc tại FE theo mã / họ tên). */
  staffOptions(): Observable<StaffOption[]> {
    return this.api.get<StaffOption[]>(Endpoint.sessions.staffOptions);
  }

  getById(id: number): Observable<ProductionSessionDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<ProductionSessionDto>(Endpoint.sessions.byId(id), context);
  }
}
