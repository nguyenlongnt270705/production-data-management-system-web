import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, of, switchMap } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { RoleService } from '../../../core/services/role.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto, RoleDetailDto } from '../../../core/models/role.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';
import { groupPermissions } from '../../user/permission-groups';

@Component({
  selector: 'app-role-edit',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './role-edit.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class RoleEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly roleService = inject(RoleService);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly roleId = signal<number | null>(null);
  readonly systemAdmin = signal(false);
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
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy vai trò.');
      void this.router.navigateByUrl('/role');
      return;
    }
    this.roleId.set(id);
    this.loadDetail(id);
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
    const id = this.roleId();
    void this.router.navigateByUrl(id != null ? `/role/${id}` : '/role');
  }

  save(): void {
    this.form.markAllAsTouched();
    const id = this.roleId();
    if (this.form.invalid || this.submitting() || id == null || this.systemAdmin()) {
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.loading.show();

    this.roleService
      .update(id, {
        name: value.name.trim(),
        description: value.description.trim() || null,
      })
      .pipe(
        switchMap(() =>
          this.roleService.assignPermissions(id, {
            permissionIds: value.permissionIds,
          }),
        ),
        finalize(() => {
          this.submitting.set(false);
          this.loading.hide();
        }),
      )
      .subscribe({
        next: () => {
          this.toast.success('Thành công', 'Đã cập nhật vai trò.');
          void this.router.navigateByUrl(`/role/${id}`);
        },
        error: (error: unknown) => {
          this.toast.error('Cập nhật thất bại', readErrorMessage(error));
        },
      });
  }

  private loadDetail(id: number): void {
    this.loading.show();
    const role$ = this.roleService.peekDetail(id)
      ? of(this.roleService.peekDetail(id)!)
      : this.roleService.getById(id);
    const permissions$ = this.permissionService.search({
      pagination: { page: 1, size: 100 },
    });

    forkJoin({ role: role$, permissions: permissions$ })
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: ({ role, permissions }) => {
          if (role.systemAdmin) {
            this.toast.warning('Không thể sửa', 'Không thể chỉnh sửa vai trò quản trị hệ thống.');
            void this.router.navigateByUrl(`/role/${id}`);
            return;
          }
          this.applyRole(role);
          this.permissions.set(permissions.data ?? []);
        },
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/role');
        },
      });
  }

  private applyRole(role: RoleDetailDto): void {
    this.systemAdmin.set(!!role.systemAdmin);
    this.form.patchValue({
      name: role.name ?? '',
      description: role.description ?? '',
      permissionIds: (role.permissions ?? []).map((item) => item.id),
    });
  }
}
