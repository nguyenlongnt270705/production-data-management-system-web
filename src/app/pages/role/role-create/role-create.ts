import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { RoleService } from '../../../core/services/role.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto } from '../../../core/models/role.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';
import { groupPermissions } from '../../user/permission-groups';

@Component({
  selector: 'app-role-create',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './role-create.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class RoleCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly roleService = inject(RoleService);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly permissions = signal<PermissionDto[]>([]);
  readonly submitting = signal(false);
  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(50),
    ]),
    description: this.fb.nonNullable.control('', [Validators.maxLength(255)]),
    permissionIds: this.fb.nonNullable.control<number[]>(
      [],
      [(control) => (control.value?.length ? null : { required: true })],
    ),
  });

  ngOnInit(): void {
    this.loadPermissions();
  }

  fieldError(controlName: 'name' | 'description' | 'permissionIds'): string {
    const control = this.form.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      return '';
    }
    if (control.hasError('required')) {
      if (controlName === 'name') {
        return 'Tên vai trò không được để trống';
      }
      if (controlName === 'permissionIds') {
        return 'Vui lòng chọn ít nhất một quyền';
      }
      return 'Trường này là bắt buộc';
    }
    if (control.hasError('maxlength')) {
      return 'Độ dài vượt quá giới hạn cho phép';
    }
    return 'Giá trị không hợp lệ';
  }

  isPermissionSelected(id: number): boolean {
    return this.form.controls.permissionIds.value.includes(id);
  }

  togglePermission(id: number, checked: boolean): void {
    const current = this.form.controls.permissionIds.value;
    const next = checked ? [...current, id] : current.filter((item) => item !== id);
    this.form.controls.permissionIds.setValue(next);
    this.form.controls.permissionIds.markAsTouched();
  }

  close(): void {
    void this.router.navigateByUrl('/role');
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.loading.show();

    this.roleService
      .create({
        name: value.name.trim(),
        description: value.description.trim() || null,
      })
      .pipe(
        switchMap((role) =>
          this.roleService.assignPermissions(role.id, {
            permissionIds: value.permissionIds,
          }),
        ),
        finalize(() => {
          this.submitting.set(false);
          this.loading.hide();
        }),
      )
      .subscribe({
        next: (role) => {
          this.toast.success('Thành công', 'Đã tạo vai trò mới.');
          void this.router.navigateByUrl(`/role/${role.id}`);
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
      })
      .subscribe({
        next: (response) => this.permissions.set(response.data ?? []),
        error: () => this.permissions.set([]),
      });
  }
}
