import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { AuthService } from '../services/auth.service';

/** Chặn route nếu profile không có ít nhất một quyền trong `data.permissions`. */
export const permissionGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const required = (route.data['permissions'] as string[] | undefined) ?? [];

  if (!auth.accessToken()) {
    return router.createUrlTree(['/login']);
  }

  return auth.ensureProfile().pipe(
    map((profile) => {
      if (required.length === 0) {
        return true;
      }
      const held = new Set((profile.permissions ?? []).map((item) => item.code));
      if (required.some((code) => held.has(code))) {
        return true;
      }
      return router.createUrlTree(['/home']);
    }),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};
