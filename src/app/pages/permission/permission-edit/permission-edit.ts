import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';

@Component({
  selector: 'app-permission-edit',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './permission-edit.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class PermissionEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly permissionId = signal<number | null>(null);
  readonly submitting = signal(false);

  readonly form = this.fb.group({
    code: this.fb.nonNullable.control({ value: '', disabled: true }),
    name: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(150),
    ]),
    description: this.fb.nonNullable.control('', [Validators.maxLength(255)]),
  });

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy quyền.');
      void this.router.navigateByUrl('/permission');
      return;
    }
    this.permissionId.set(id);
    this.loadDetail(id);
  }

  fieldError(controlName: 'name' | 'description'): string {
    const control = this.form.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      return '';
    }
    if (control.hasError('required')) {
      return 'Tên quyền không được để trống';
    }
    if (control.hasError('maxlength')) {
      return 'Độ dài vượt quá giới hạn cho phép';
    }
    return 'Giá trị không hợp lệ';
  }

  close(): void {
    const id = this.permissionId();
    void this.router.navigateByUrl(id != null ? `/permission/${id}` : '/permission');
  }

  save(): void {
    this.form.markAllAsTouched();
    const id = this.permissionId();
    if (this.form.invalid || this.submitting() || id == null) {
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.loading.show();

    this.permissionService
      .update(id, {
        code: value.code,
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
          this.toast.success('Thành công', 'Đã cập nhật quyền.');
          void this.router.navigateByUrl(`/permission/${id}`);
        },
        error: (error: unknown) => {
          this.toast.error('Cập nhật thất bại', readErrorMessage(error));
        },
      });
  }

  private loadDetail(id: number): void {
    this.loading.show();
    this.permissionService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (permission) => {
          this.form.patchValue({
            code: permission.code,
            name: permission.name,
            description: permission.description ?? '',
          });
        },
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/permission');
        },
      });
  }
}
