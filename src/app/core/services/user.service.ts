import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Endpoint } from '../api/endpoint';
import { ApiService } from '../api/api.service';
import { withHttpErrorSideEffect } from '../interceptors/http-error.context';
import {
  ChangeUserStatusRequest,
  CreateUserRequest,
  SearchRequest,
  SearchResponse,
  SearchUserFilter,
  UserDetailDto,
  UserDto,
} from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly api = inject(ApiService);

  search(request: SearchRequest<SearchUserFilter>): Observable<SearchResponse<UserDto>> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<SearchResponse<UserDto>>(Endpoint.users.search, request, context);
  }

  create(request: CreateUserRequest): Observable<UserDetailDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<UserDetailDto>(Endpoint.users.create, request, context);
  }

  getById(id: number): Observable<UserDetailDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.get<UserDetailDto>(Endpoint.users.byId(id), context);
  }

  changeStatus(id: number, request: ChangeUserStatusRequest): Observable<UserDto> {
    const { context } = withHttpErrorSideEffect();
    return this.api.post<UserDto>(Endpoint.users.status(id), request, context);
  }
}
