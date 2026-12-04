import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { ApiRuleService } from '../../../core/services/api-rule.service';
import { PermissionService } from '../../../core/services/permission.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto } from '../../../core/models/role.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';

@Component({
  selector: 'app-api-rule-create',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './api-rule-create.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class ApiRuleCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly apiRuleService = inject(ApiRuleService);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'] as const;
  readonly permissions = signal<PermissionDto[]>([]);
  readonly submitting = signal(false);

  readonly form = this.fb.group({
    httpMethod: this.fb.nonNullable.control('GET', [Validators.required]),
    pathPattern: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(255),
      Validators.pattern(/^\/api\/.+/),
    ]),
    permissionId: this.fb.nonNullable.control<number | null>(null, [Validators.required]),
    description: this.fb.nonNullable.control('', [Validators.maxLength(255)]),
  });

  ngOnInit(): void {
    this.loadPermissions();
  }

  fieldError(controlName: 'httpMethod' | 'pathPattern' | 'permissionId' | 'description'): string {
    const control = this.form.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      return '';
    }
    if (control.hasError('required')) {
      if (controlName === 'httpMethod') {
        return 'Method không được để trống';
      }
      if (controlName === 'pathPattern') {
        return 'Path không được để trống';
      }
      if (controlName === 'permissionId') {
        return 'Vui lòng chọn quyền';
      }
      return 'Trường này là bắt buộc';
    }
    if (control.hasError('pattern')) {
      return 'Path phải bắt đầu bằng /api/';
    }
    if (control.hasError('maxlength')) {
      return 'Độ dài vượt quá giới hạn cho phép';
    }
    return 'Giá trị không hợp lệ';
  }

  close(): void {
    void this.router.navigateByUrl('/api-rule');
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }

    const value = this.form.getRawValue();
    if (value.permissionId == null) {
      return;
    }

    this.submitting.set(true);
    this.loading.show();

    this.apiRuleService
      .create({
        httpMethod: value.httpMethod,
        pathPattern: value.pathPattern.trim(),
        permissionId: value.permissionId,
        description: value.description.trim() || null,
      })
      .pipe(
        finalize(() => {
          this.submitting.set(false);
          this.loading.hide();
        }),
      )
      .subscribe({
        next: (rule) => {
          this.toast.success('Thành công', 'Đã tạo cấu hình API.');
          void this.router.navigateByUrl(`/api-rule/${rule.id}`);
        },
        error: (error: unknown) => {
          this.toast.error('Tạo thất bại', readErrorMessage(error));
        },
      });
  }

  private loadPermissions(): void {
    this.permissionService
      .search({
        pagination: { page: 1, size: 100 },
        sort: { field: 'code', order: 'ASC' },
      })
      .subscribe({
        next: (response) => this.permissions.set(response.data ?? []),
        error: () => this.permissions.set([]),
      });
  }
}
