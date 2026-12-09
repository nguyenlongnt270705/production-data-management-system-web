import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { isJwtExpired } from '../../core/utils/jwt.util';
import { readErrorMessage } from '../../core/interceptors/interceptor.util';
import { AuthService } from '../../core/services/auth.service';
import { InputText } from '../../shared/components/input-text/input-text';
import { PasswordRequirements } from '../../shared/components/password-requirements/password-requirements';
import { ToastService } from '../../shared/components/global-toast/toast.service';

const REMEMBER_ID_KEY = 'login.identifier';
const REMEMBER_PASSWORD_KEY = 'login.password';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, InputText, PasswordRequirements],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly form = new FormGroup({
    identifier: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    remember: new FormControl(false, { nonNullable: true }),
  });

  readonly submitting = signal(false);

  constructor() {
    const identifier = localStorage.getItem(REMEMBER_ID_KEY);
    const password = localStorage.getItem(REMEMBER_PASSWORD_KEY);
    if (identifier) {
      this.form.patchValue({
        identifier,
        password: password ?? '',
        remember: true,
      });
    }

    if (sessionStorage.getItem('authNotice') === 'PASSWORD_CHANGED') {
      sessionStorage.removeItem('authNotice');
      this.toast.success('Đã đổi mật khẩu', 'Vui lòng đăng nhập lại bằng mật khẩu mới.');
    }

    const token = this.auth.accessToken();
    if (token && !isJwtExpired(token)) {
      void this.router.navigateByUrl('/home');
    }
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const { identifier, password, remember } = this.form.getRawValue();
    if (remember) {
      localStorage.setItem(REMEMBER_ID_KEY, identifier);
      localStorage.setItem(REMEMBER_PASSWORD_KEY, password);
    } else {
      localStorage.removeItem(REMEMBER_ID_KEY);
      localStorage.removeItem(REMEMBER_PASSWORD_KEY);
    }

    this.submitting.set(true);
    this.auth
      .login({ identifier, password })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Đăng nhập thành công', 'Chào mừng bạn quay trở lại hệ thống.');
          setTimeout(() => void this.router.navigateByUrl('/home'), 250);
        },
        error: (error: unknown) => {
          this.toast.error('Đăng nhập thất bại', readErrorMessage(error));
        },
      });
  }
}
