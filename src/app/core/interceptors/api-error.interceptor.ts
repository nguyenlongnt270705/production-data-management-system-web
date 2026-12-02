import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { EMPTY, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { HTTP_ERROR_RETHROW } from './http-error.context';
import { isAuthExemptUrl } from './interceptor.util';

/**
 * Lỗi HTTP sau authInterceptor.
 * 401 luôn rethrow: login/refresh tự xử lý, API đã đăng nhập để authInterceptor refresh hoặc logout.
 * Lỗi khác rethrow khi request gắn HTTP_ERROR_RETHROW, không thì kết thúc bằng EMPTY.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const rethrow = req.context.get(HTTP_ERROR_RETHROW);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      if (error.status === 401) {
        return throwError(() => error);
      }
      if (rethrow || isAuthExemptUrl(req.url)) {
        return throwError(() => error);
      }
      return EMPTY;
    }),
  );
};
