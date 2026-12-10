import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, context?: HttpContext): Observable<T> {
    return this.http
      .get<ApiResponse<T>>(this.url(path), context ? { context } : {})
      .pipe(map((response) => unwrap(response)));
  }

  post<T>(path: string, body: unknown, context?: HttpContext): Observable<T> {
    return this.http
      .post<ApiResponse<T>>(this.url(path), body, context ? { context } : {})
      .pipe(map((response) => unwrap(response)));
  }

  put<T>(path: string, body: unknown, context?: HttpContext): Observable<T> {
    return this.http
      .put<ApiResponse<T>>(this.url(path), body, context ? { context } : {})
      .pipe(map((response) => unwrap(response)));
  }

  postFormData<T>(path: string, formData: FormData, context?: HttpContext): Observable<T> {
    return this.http
      .post<ApiResponse<T>>(this.url(path), formData, context ? { context } : {})
      .pipe(map((response) => unwrap(response)));
  }

  delete<T>(path: string, context?: HttpContext): Observable<T> {
    return this.http
      .delete<ApiResponse<T>>(this.url(path), context ? { context } : {})
      .pipe(map((response) => unwrap(response)));
  }

  private url(path: string): string {
    return `${environment.apiUrl.replace(/\/$/, '')}${path}`;
  }
}

function unwrap<T>(response: ApiResponse<T>): T {
  if (response.errorCode !== 'SUCCESS') {
    throw new Error(response.message || 'Yêu cầu thất bại');
  }
  return response.data;
}
