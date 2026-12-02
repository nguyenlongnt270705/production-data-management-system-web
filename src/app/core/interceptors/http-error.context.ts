import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Mặc định false: kết thúc stream bằng EMPTY. True khi subscribe cần error callback. */
export const HTTP_ERROR_RETHROW = new HttpContextToken<boolean>(() => false);

/** True = không hiện lỗi ra UI (logout fire-and-forget). */
export const HTTP_ERROR_SILENT = new HttpContextToken<boolean>(() => false);

/** Options cho HttpClient khi caller cần subscribe.error. */
export function withHttpErrorSideEffect(
  options: { context?: HttpContext } = {},
): { context: HttpContext } {
  const context = (options.context ?? new HttpContext()).set(HTTP_ERROR_RETHROW, true);
  return { ...options, context };
}

/** Options khi lỗi chỉ xử lý nội bộ, không báo trên UI. */
export function withSilentHttpError(
  options: { context?: HttpContext } = {},
): { context: HttpContext } {
  const context = (options.context ?? new HttpContext()).set(HTTP_ERROR_SILENT, true);
  return { ...options, context };
}

/** Rethrow lỗi cho subscribe.error nhưng không báo trên UI. */
export function withSilentHttpErrorSideEffect(
  options: { context?: HttpContext } = {},
): { context: HttpContext } {
  const context = (options.context ?? new HttpContext())
    .set(HTTP_ERROR_RETHROW, true)
    .set(HTTP_ERROR_SILENT, true);
  return { ...options, context };
}
