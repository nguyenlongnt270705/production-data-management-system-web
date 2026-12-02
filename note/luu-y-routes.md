# Lưu ý route

Khi bổ sung màn, `src/app/app.routes.ts` viết lại theo kiểu bản gốc: path rỗng vào login, login là con của `auth` và load lười, path lạ vào trang lỗi.

```ts
{ path: '', pathMatch: 'full', redirectTo: 'auth/login' },
{
  path: 'auth',
  children: [
    {
      path: 'login',
      loadComponent: () =>
        import('./pages/auth/login/login.page').then((m) => m.LoginPage),
    },
  ],
},
{ path: '**', redirectTo: 'error/not-found' },
```

File route hiện tại là tạm. Chưa có `pages/auth/login/login.page` và trang `error/not-found`, nên login khai báo thẳng tại `/login` và path lạ cũng về đó.

Khi chuyển sang `auth/login`, sửa `AuthService.handleLogout()` cùng lúc. Hiện method này gán `window.location.href = '/login'`.

Màn sau đăng nhập dùng `loadComponent` và `canActivate: [authGuard]`. Backend này có users, roles, permissions, api-rules. Không mang các path LMS (khóa học, bài thi, ngân hàng câu hỏi, giáo viên, học viên).

`firstLoginGuard` và path `auth/change-password-first-time` không có API tương ứng. Đổi mật khẩu của hệ thống này là `POST /api/auth/change-password`.

`roleGuard` chỉ dùng role có thật. Hằng số trên backend là `SYSTEM_ADMIN`. Không gắn sẵn `ADMIN`, `TEACHER`, `STUDENT`.

`app.config.ts` giữ `provideRouter` và `provideHttpClient(withInterceptors([authInterceptor]))`. PrimeNG, ngx-translate, ngx-markdown chỉ thêm khi đã cài thư viện và có màn dùng chúng. Interceptor báo lỗi, nếu thêm, đặt phía ngoài `authInterceptor`.
