import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePicker } from 'primeng/datepicker';
import { finalize } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { RoleService } from '../../../core/services/role.service';
import { UserService } from '../../../core/services/user.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto, RoleDto } from '../../../core/models/role.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';
import { groupPermissions } from '../permission-groups';

@Component({
  selector: 'app-user-detail',
  imports: [
    AppHeader,
    AppSidebar,
    RouterLink,
    ReactiveFormsModule,
    InputText,
    DatePicker,
  ],
  templateUrl: './user-detail.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class UserDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly roleService = inject(RoleService);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly userId = signal<number | null>(null);
  readonly roles = signal<RoleDto[]>([]);
  readonly permissions = signal<PermissionDto[]>([]);
  readonly selectedPermissionIds = signal<number[]>([]);
  readonly status = signal<string>('');

  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  readonly form = this.fb.group({
    userCode: this.fb.nonNullable.control({ value: '', disabled: true }),
    fullName: this.fb.nonNullable.control({ value: '', disabled: true }),
    email: this.fb.nonNullable.control({ value: '', disabled: true }),
    phoneNumber: this.fb.nonNullable.control({ value: '', disabled: true }),
    address: this.fb.nonNullable.control({ value: '', disabled: true }),
    dateOfBirth: this.fb.control<Date | null>({ value: null, disabled: true }),
    roleId: this.fb.nonNullable.control({ value: '', disabled: true }),
  });

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy người dùng.');
      void this.router.navigateByUrl('/user');
      return;
    }
    this.userId.set(id);
    this.loadCatalogs();
    this.loadDetail(id);
  }

  isPermissionSelected(id: number): boolean {
    return this.selectedPermissionIds().includes(id);
  }

  close(): void {
    void this.router.navigateByUrl('/user');
  }

  openEdit(): void {
    // Màn edit sẽ làm sau — cùng layout create.
    this.toast.warning('Thông báo', 'Màn hình sửa sẽ được bổ sung tiếp theo.');
  }

  private loadCatalogs(): void {
    this.roleService
      .search({ pagination: { page: 1, size: 100 } })
      .subscribe({
        next: (response) => this.roles.set(response.data ?? []),
        error: () => this.roles.set([]),
      });

    this.permissionService
      .search({ pagination: { page: 1, size: 100 } })
      .subscribe({
        next: (response) => this.permissions.set(response.data ?? []),
        error: () => this.permissions.set([]),
      });
  }

  private loadDetail(id: number): void {
    this.loading.show();
    this.userService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (user) => {
          this.status.set(user.status ?? '');
          this.form.patchValue({
            userCode: user.userCode ?? '',
            fullName: user.fullName ?? '',
            email: user.email ?? '',
            phoneNumber: user.phoneNumber ?? '',
            address: user.address ?? '',
            dateOfBirth: this.parseDate(user.dateOfBirth),
            roleId: user.roles?.[0] ? String(user.roles[0].id) : '',
          });
          this.selectedPermissionIds.set((user.permissions ?? []).map((item) => item.id));
        },
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/user');
        },
      });
  }

  private parseDate(value: string | null): Date | null {
    if (!value) {
      return null;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
}
