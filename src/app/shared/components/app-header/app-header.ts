import { Component, HostListener, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideCircleUserRound } from '@lucide/angular';
import { finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../global-toast/toast.service';
import { LayoutService } from '../app-sidebar/layout.service';

function matchNewPasswordValidator(group: AbstractControl): ValidationErrors | null {
  const next = group.get('newPassword')?.value ?? '';
  const confirm = group.get('confirmPassword')?.value ?? '';
  if (!confirm) {
    return null;
  }
  return next === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-header',
  imports: [LucideCircleUserRound, RouterLink, ReactiveFormsModule],
  templateUrl: './app-header.html',
  host: {
    class: 'block',
  },
})
export class AppHeader implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly layout = inject(LayoutService);

  readonly menuOpen = signal(false);
  readonly appsOpen = signal(false);
  readonly changePasswordOpen = signal(false);
  readonly changingPassword = signal(false);
  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly email = computed(() => this.auth.profile()?.email ?? null);

  readonly changePasswordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirmPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    },
    { validators: matchNewPasswordValidator },
  );

  ngOnInit(): void {
    this.auth.ensureProfile().subscribe({
      error: () => undefined,
    });
  }

  openNav(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen.set(false);
    this.appsOpen.set(false);
    this.layout.openMobileNav();
  }

  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.appsOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  toggleApps(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen.set(false);
    this.appsOpen.update((open) => !open);
  }

  openUser(): void {
    this.appsOpen.set(false);
    void this.router.navigateByUrl('/user');
  }

  openPermission(): void {
    this.appsOpen.set(false);
    void this.router.navigateByUrl('/role');
  }

  openProduction(): void {
    this.appsOpen.set(false);
    void this.router.navigateByUrl('/session');
  }

  openChangePassword(): void {
    this.menuOpen.set(false);
    this.appsOpen.set(false);
    this.changePasswordForm.reset({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    this.showCurrentPassword.set(false);
    this.showNewPassword.set(false);
    this.showConfirmPassword.set(false);
    this.changePasswordOpen.set(true);
  }

  closeChangePassword(): void {
    if (this.changingPassword()) {
      return;
    }
    this.changePasswordOpen.set(false);
  }

  fieldError(controlName: 'currentPassword' | 'newPassword' | 'confirmPassword'): string {
    const control = this.changePasswordForm.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      if (
        controlName === 'confirmPassword' &&
        control?.touched &&
        this.changePasswordForm.hasError('passwordMismatch')
      ) {
        return 'Xác nhận mật khẩu không khớp';
      }
      return '';
    }
    if (control.hasError('required')) {
      if (controlName === 'currentPassword') {
        return 'Mật khẩu hiện tại không được để trống';
      }
      if (controlName === 'newPassword') {
        return 'Mật khẩu mới không được để trống';
      }
      return 'Xác nhận mật khẩu không được để trống';
    }
    if (control.hasError('minlength') || control.hasError('maxlength')) {
      return 'Mật khẩu từ 8 đến 72 ký tự';
    }
    if (
      controlName === 'confirmPassword' &&
      this.changePasswordForm.hasError('passwordMismatch')
    ) {
      return 'Xác nhận mật khẩu không khớp';
    }
    return 'Giá trị không hợp lệ';
  }

  isFieldInvalid(controlName: 'currentPassword' | 'newPassword' | 'confirmPassword'): boolean {
    return !!this.fieldError(controlName);
  }

  submitChangePassword(): void {
    this.changePasswordForm.markAllAsTouched();
    if (this.changePasswordForm.invalid || this.changingPassword()) {
      return;
    }

    const value = this.changePasswordForm.getRawValue();
    if (value.currentPassword === value.newPassword) {
      this.toast.error('Đổi mật khẩu thất bại', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    this.changingPassword.set(true);
    this.auth
      .changePassword({
        currentPassword: value.currentPassword,
        newPassword: value.newPassword,
      })
      .pipe(finalize(() => this.changingPassword.set(false)))
      .subscribe({
        next: () => {
          this.changePasswordOpen.set(false);
          this.auth.forceReLoginAfterPasswordChange();
        },
        error: (error: unknown) => {
          this.toast.error('Đổi mật khẩu thất bại', readErrorMessage(error));
        },
      });
  }

  logout(): void {
    this.menuOpen.set(false);
    this.appsOpen.set(false);
    this.auth.logout();
  }

  @HostListener('document:click')
  closeMenus(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
    }
    if (this.appsOpen()) {
      this.appsOpen.set(false);
    }
  }
}
