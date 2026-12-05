import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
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
  selector: 'app-api-rule-edit',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './api-rule-edit.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class ApiRuleEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiRuleService = inject(ApiRuleService);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'] as const;
  readonly ruleId = signal<number | null>(null);
  readonly locked = signal(false);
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
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy cấu hình API.');
      void this.router.navigateByUrl('/api-rule');
      return;
    }
    this.ruleId.set(id);
    this.loadPermissions();
    this.loadDetail(id);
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
    const id = this.ruleId();
    void this.router.navigateByUrl(id != null ? `/api-rule/${id}` : '/api-rule');
  }

  save(): void {
    this.form.markAllAsTouched();
    const id = this.ruleId();
    if (this.locked()) {
      this.toast.warning('Không thể sửa', 'Quy tắc đã bị khóa.');
      return;
    }
    if (this.form.invalid || this.submitting() || id == null) {
      return;
    }

    const value = this.form.getRawValue();
    if (value.permissionId == null) {
      return;
    }

    this.submitting.set(true);
    this.loading.show();

    this.apiRuleService
      .update(id, {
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
        next: () => {
          this.toast.success('Thành công', 'Đã cập nhật cấu hình API.');
          void this.router.navigateByUrl(`/api-rule/${id}`);
        },
        error: (error: unknown) => {
          this.toast.error('Cập nhật thất bại', readErrorMessage(error));
        },
      });
  }

  private loadDetail(id: number): void {
    this.loading.show();
    this.apiRuleService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (rule) => {
          this.locked.set(!!rule.locked);
          this.form.patchValue({
            httpMethod: rule.httpMethod,
            pathPattern: rule.pathPattern,
            permissionId: rule.permissionId,
            description: rule.description ?? '',
          });
          if (rule.locked) {
            this.form.disable();
            this.toast.warning('Không thể sửa', 'Quy tắc đã bị khóa.');
          }
        },
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/api-rule');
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
