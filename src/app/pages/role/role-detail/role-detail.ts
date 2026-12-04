import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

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
  selector: 'app-role-detail',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './role-detail.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class RoleDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly roleService = inject(RoleService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly roleId = signal<number | null>(null);
  readonly systemAdmin = signal(false);
  readonly permissions = signal<PermissionDto[]>([]);
  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control({ value: '', disabled: true }),
    description: this.fb.nonNullable.control({ value: '', disabled: true }),
    createdBy: this.fb.nonNullable.control({ value: '', disabled: true }),
    createdDate: this.fb.nonNullable.control({ value: '', disabled: true }),
    modifiedBy: this.fb.nonNullable.control({ value: '', disabled: true }),
    modifiedDate: this.fb.nonNullable.control({ value: '', disabled: true }),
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

  close(): void {
    void this.router.navigateByUrl('/role');
  }

  openEdit(): void {
    const id = this.roleId();
    if (id == null) {
      return;
    }
    if (this.systemAdmin()) {
      this.toast.warning('Không thể sửa', 'Không thể chỉnh sửa vai trò quản trị hệ thống.');
      return;
    }
    void this.router.navigateByUrl(`/role/${id}/edit`);
  }

  isPermissionSelected(id: number): boolean {
    return this.permissions().some((item) => item.id === id);
  }

  private loadDetail(id: number): void {
    const cached = this.roleService.peekDetail(id);
    if (cached) {
      this.applyRole(cached);
      return;
    }

    this.loading.show();
    this.roleService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (role) => this.applyRole(role),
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
      createdBy: role.createdBy ?? '',
      createdDate: this.formatDateTime(role.createdDate),
      modifiedBy: role.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(role.modifiedDate),
    });
    this.permissions.set(role.permissions ?? []);
  }

  private formatDateTime(value: string | null | undefined): string {
    if (!value) {
      return '';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
