import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';

@Component({
  selector: 'app-permission-create',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './permission-create.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class PermissionCreate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly submitting = signal(false);

  readonly form = this.fb.group({
    code: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(100),
      Validators.pattern(/^[A-Za-z0-9_]+$/),
    ]),
    name: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(150),
    ]),
    description: this.fb.nonNullable.control('', [Validators.maxLength(255)]),
  });

  fieldError(controlName: 'code' | 'name' | 'description'): string {
    const control = this.form.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      return '';
    }
    if (control.hasError('required')) {
      if (controlName === 'code') {
        return 'Mã quyền không được để trống';
      }
      if (controlName === 'name') {
        return 'Tên quyền không được để trống';
      }
      return 'Trường này là bắt buộc';
    }
    if (control.hasError('pattern')) {
      return 'Mã quyền chỉ gồm chữ, số và gạch dưới';
    }
    if (control.hasError('maxlength')) {
      return 'Độ dài vượt quá giới hạn cho phép';
    }
    return 'Giá trị không hợp lệ';
  }

  close(): void {
    void this.router.navigateByUrl('/permission');
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.loading.show();

    this.permissionService
      .create({
        code: value.code.trim().toUpperCase(),
        name: value.name.trim(),
        description: value.description.trim() || null,
      })
      .pipe(
        finalize(() => {
          this.submitting.set(false);
          this.loading.hide();
        }),
      )
      .subscribe({
        next: () => {
          this.toast.success('Thành công', 'Đã tạo quyền mới.');
          void this.router.navigateByUrl('/permission');
        },
        error: (error: unknown) => {
          this.toast.error('Tạo thất bại', readErrorMessage(error));
        },
      });
  }
}
