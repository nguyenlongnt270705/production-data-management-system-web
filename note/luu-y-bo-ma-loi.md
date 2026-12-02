# Lưu ý bộ mã lỗi

File: `src/app/core/auth/session-logout.util.ts`

`FORCE_LOGOUT_ERROR_CODES` lấy từ enum `ErrorMessage` của backend (`errorCode` trong `ApiResponse`). Gặp các mã này thì không refresh token, xóa phiên và về trang đăng nhập. Hiện `handleLogout()` trỏ `/login`. Khi route chuyển sang `auth/login`, sửa cùng lúc. Xem `note/luu-y-routes.md`.

| Mã | HTTP | Khi nào backend trả |
| --- | --- | --- |
| `SESSION_EXPIRED` | 401 | Redis không còn phiên (đã logout, hết hạn, hoặc bị khóa) |
| `SESSION_REPLACED` | 401 | `sid` trong token khác phiên hiện tại (đăng nhập ở nơi khác) |
| `INVALID_REFRESH_TOKEN` | 401 | Refresh token sai, hết hạn, hoặc không khớp phiên |
| `ACCOUNT_INACTIVE` | 403 | Tài khoản đã bị vô hiệu hóa |

`ACCOUNT_INACTIVE` là 403. Nhánh 401 trong `auth.interceptor.ts` không bắt mã này. Refresh thất bại vẫn gọi `handleLogout()`.

`INVALID_TOKEN` (401) có trên backend nhưng không nằm trong set này. Access token hết hạn vẫn được refresh.

Các mã `AUTH_ACCOUNT_LOCKED`, `AUTH_SESSION_REPLACED`, `AUTH_SESSION_REVOKED`, `AUTH_TOKEN_REVOKED` không có trên backend này.
