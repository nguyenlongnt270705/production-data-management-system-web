import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { RoleService } from '../../../core/services/role.service';
import { UserService } from '../../../core/services/user.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { UserDto, UserStatus } from '../../../core/models/user.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { DataTable } from '../../../shared/components/data-table/data-table';
import {
  DataTableColumn,
  DataTablePageEvent,
  DataTableSortEvent,
} from '../../../shared/components/data-table/data-table.model';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';

type UserListRow = Record<string, unknown> & {
  id: number;
  userCode: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  address: string;
  dateOfBirth: string;
  status: string;
  statusCode: UserStatus;
  roles: string;
  createdBy: string;
  createdDate: string;
  modifiedBy: string;
  modifiedDate: string;
};

type StatusFilter = 'ALL' | UserStatus;

function matchResetPasswordValidator(group: AbstractControl): ValidationErrors | null {
  const next = group.get('newPassword')?.value ?? '';
  const confirm = group.get('confirmPassword')?.value ?? '';
  if (!confirm) {
    return null;
  }
  return next === confirm ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-user-list',
  imports: [
    AppHeader,
    AppSidebar,
    RouterLink,
    DataTable,
    InputText,
    FormsModule,
    ReactiveFormsModule,
  ],
  templateUrl: './user-list.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class UserList implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly roleService = inject(RoleService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchName$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'userCode', header: 'Mã người dùng', sortable: true },
    { key: 'fullName', header: 'Họ tên', sortable: true },
    { key: 'email', header: 'Email' },
    { key: 'phoneNumber', header: 'Số điện thoại' },
    { key: 'address', header: 'Địa chỉ' },
    { key: 'dateOfBirth', header: 'Ngày sinh' },
    { key: 'status', header: 'Trạng thái', statusPill: true },
    { key: 'roles', header: 'Vai trò' },
    { key: 'createdBy', header: 'Người tạo' },
    { key: 'createdDate', header: 'Ngày tạo', sortable: true },
    { key: 'modifiedBy', header: 'Người sửa' },
    { key: 'modifiedDate', header: 'Ngày sửa', sortable: true },
  ];

  readonly rows = signal<UserListRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly sortField = signal('modifiedDate');
  readonly sortOrder = signal<'ASC' | 'DESC'>('DESC');

  readonly searchName = signal('');
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly roleFilter = signal<string>('');
  readonly roleOptions = signal<{ value: string; label: string }[]>([]);
  readonly selectionReset = signal(0);
  readonly selectedIds = signal<number[]>([]);
  readonly exporting = signal(false);
  readonly importing = signal(false);
  readonly resetPasswordOpen = signal(false);
  readonly resettingPassword = signal(false);
  readonly resetPasswordUserId = signal<number | null>(null);
  readonly resetPasswordLabel = signal('');
  readonly showResetNewPassword = signal(false);
  readonly showResetConfirmPassword = signal(false);

  readonly resetPasswordForm = this.fb.nonNullable.group(
    {
      newPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirmPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    },
    { validators: matchResetPasswordValidator },
  );

  ngOnInit(): void {
    this.searchName$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadUsers();
      });

    this.loadRoleOptions();
    this.loadUsers();
  }

  onSearchNameChange(value: string): void {
    this.searchName.set(value);
    this.searchName$.next(value);
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadUsers();
  }

  onStatusFilterChange(value: string): void {
    this.statusFilter.set(value as StatusFilter);
    this.page.set(1);
    this.loadUsers();
  }

  onRoleFilterChange(value: string): void {
    this.roleFilter.set(value);
    this.page.set(1);
    this.loadUsers();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadUsers();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadUsers();
  }

  onRefresh(): void {
    this.loadUsers({ withGlobalLoading: true });
  }

  onSelectionChange(ids: unknown[]): void {
    this.selectedIds.set(
      ids.map((id) => Number(id)).filter((id) => !Number.isNaN(id)),
    );
  }

  onDownloadImportTemplate(): void {
    if (this.importing() || this.exporting()) {
      return;
    }
    this.importing.set(true);
    this.loadingService.show();
    this.userService
      .downloadImportTemplate()
      .pipe(
        finalize(() => {
          this.importing.set(false);
          this.loadingService.hide();
        }),
      )
      .subscribe({
        next: (response) => {
          this.downloadExportFile(response.fileName, response.contentType, response.content);
          this.toast.success('Thành công', 'Đã tải file mẫu import.');
        },
        error: (error: unknown) => {
          this.toast.error('Tải mẫu thất bại', readErrorMessage(error));
        },
      });
  }

  onImportFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.importing()) {
      return;
    }
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      this.toast.error('Nhập Excel thất bại', 'Chỉ hỗ trợ file .xlsx');
      return;
    }

    this.importing.set(true);
    this.loadingService.show();
    this.userService
      .importUser(file)
      .pipe(
        finalize(() => {
          this.importing.set(false);
          this.loadingService.hide();
        }),
      )
      .subscribe({
        next: (result) => {
          if (result.rows?.length) {
            const first = result.rows[0];
            const detail = Object.values(first.fieldErrors ?? {}).join('; ');
            this.toast.error(
              'Nhập Excel thất bại',
              detail || `Có ${result.rows.length} dòng lỗi — chưa import.`,
            );
            return;
          }
          this.toast.success(
            'Thành công',
            `Tạo ${result.success}, bỏ qua ${result.skipped}.`,
          );
          this.loadUsers();
        },
        error: (error: unknown) => {
          this.toast.error('Nhập Excel thất bại', readErrorMessage(error));
        },
      });
  }

  onExportExcel(): void {
    if (this.exporting() || this.importing()) {
      return;
    }

    const status = this.statusFilter();
    const roleIdRaw = this.roleFilter();
    const roleId = roleIdRaw ? Number(roleIdRaw) : null;
    const selected = this.selectedIds();

    this.exporting.set(true);
    this.loadingService.show();
    this.userService
      .export({
        userIds: selected.length > 0 ? selected : null,
        fullName: selected.length > 0 ? null : this.searchName().trim() || null,
        status: selected.length > 0 || status === 'ALL' ? null : status,
        roleId:
          selected.length > 0 || roleId == null || Number.isNaN(roleId) ? null : roleId,
      })
      .pipe(
        finalize(() => {
          this.exporting.set(false);
          this.loadingService.hide();
        }),
      )
      .subscribe({
        next: (response) => {
          this.downloadExportFile(response.fileName, response.contentType, response.content);
          this.toast.success('Thành công', 'Đã xuất file Excel.');
        },
        error: (error: unknown) => {
          this.toast.error('Xuất Excel thất bại', readErrorMessage(error));
        },
      });
  }

  onDeleteSelected(ids: unknown[]): void {
    const userIds = ids
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));
    if (userIds.length === 0) {
      return;
    }
    if (!window.confirm(`Xóa ${userIds.length} người dùng đã chọn?`)) {
      return;
    }
    this.userService.deleteMany(userIds).subscribe({
      next: () => {
        this.toast.success('Thành công', `Đã xóa ${userIds.length} người dùng.`);
        this.selectionReset.update((value) => value + 1);
        this.loadUsers();
      },
      error: (error: unknown) => {
        this.toast.error('Xóa thất bại', readErrorMessage(error));
      },
    });
  }

  onRowClick(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    void this.router.navigateByUrl(`/user/${id}`);
  }

  onEditRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    void this.router.navigateByUrl(`/user/${id}/edit`);
  }

  onLockRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    const locking = String(row['statusCode'] ?? row['status']).toUpperCase() === 'ACTIVE';
    const nextStatus: UserStatus = locking ? 'INACTIVE' : 'ACTIVE';
    this.userService.changeStatus(id, { status: nextStatus }).subscribe({
      next: () => {
        this.toast.success(
          'Thành công',
          locking ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.',
        );
        this.loadUsers();
      },
      error: (error: unknown) => {
        this.toast.error('Thao tác thất bại', readErrorMessage(error));
      },
    });
  }

  onResetPasswordRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    this.resetPasswordUserId.set(id);
    this.resetPasswordLabel.set(String(row['userCode'] ?? row['fullName'] ?? id));
    this.resetPasswordForm.reset({ newPassword: '', confirmPassword: '' });
    this.showResetNewPassword.set(false);
    this.showResetConfirmPassword.set(false);
    this.resetPasswordOpen.set(true);
  }

  closeResetPassword(): void {
    if (this.resettingPassword()) {
      return;
    }
    this.resetPasswordOpen.set(false);
  }

  resetFieldError(controlName: 'newPassword' | 'confirmPassword'): string {
    const control = this.resetPasswordForm.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      if (
        controlName === 'confirmPassword' &&
        control?.touched &&
        this.resetPasswordForm.hasError('passwordMismatch')
      ) {
        return 'Xác nhận mật khẩu không khớp';
      }
      return '';
    }
    if (control.hasError('required')) {
      return controlName === 'newPassword'
        ? 'Mật khẩu mới không được để trống'
        : 'Xác nhận mật khẩu không được để trống';
    }
    if (control.hasError('minlength') || control.hasError('maxlength')) {
      return 'Mật khẩu từ 8 đến 72 ký tự';
    }
    if (
      controlName === 'confirmPassword' &&
      this.resetPasswordForm.hasError('passwordMismatch')
    ) {
      return 'Xác nhận mật khẩu không khớp';
    }
    return 'Giá trị không hợp lệ';
  }

  isResetFieldInvalid(controlName: 'newPassword' | 'confirmPassword'): boolean {
    return !!this.resetFieldError(controlName);
  }

  submitResetPassword(): void {
    this.resetPasswordForm.markAllAsTouched();
    const id = this.resetPasswordUserId();
    if (id == null || this.resetPasswordForm.invalid || this.resettingPassword()) {
      return;
    }

    const password = this.resetPasswordForm.controls.newPassword.value;
    this.resettingPassword.set(true);
    this.loadingService.show();
    this.userService
      .resetPassword(id, password)
      .pipe(
        finalize(() => {
          this.resettingPassword.set(false);
          this.loadingService.hide();
        }),
      )
      .subscribe({
        next: () => {
          this.resetPasswordOpen.set(false);
          this.toast.success('Thành công', 'Đã đặt lại mật khẩu.');
        },
        error: (error: unknown) => {
          this.toast.error('Đặt lại mật khẩu thất bại', readErrorMessage(error));
        },
      });
  }

  private loadRoleOptions(): void {
    this.roleService
      .search({
        pagination: { page: 1, size: 100 },
        sort: { field: 'name', order: 'ASC' },
      })
      .subscribe({
        next: (response) => {
          this.roleOptions.set(
            (response.data ?? []).map((role) => ({
              value: String(role.id),
              label: role.name,
            })),
          );
        },
        error: () => this.roleOptions.set([]),
      });
  }

  private loadUsers(options?: { withGlobalLoading?: boolean }): void {
    const withGlobalLoading = options?.withGlobalLoading === true;
    if (withGlobalLoading) {
      this.loadingService.show();
    }

    const status = this.statusFilter();
    const roleIdRaw = this.roleFilter();
    const roleId = roleIdRaw ? Number(roleIdRaw) : null;

    this.userService
      .search({
        pagination: {
          page: this.page(),
          size: this.pageSize(),
        },
        sort: {
          field: this.sortField(),
          order: this.sortOrder(),
        },
        filter: {
          fullName: this.searchName().trim() || null,
          status: status === 'ALL' ? null : status,
          roleId: roleId != null && !Number.isNaN(roleId) ? roleId : null,
        },
      })
      .pipe(
        finalize(() => {
          if (withGlobalLoading) {
            this.loadingService.hide();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          this.rows.set(response.data.map((user) => this.toRow(user)));
          this.total.set(response.total);
        },
        error: () => {
          this.rows.set([]);
          this.total.set(0);
        },
      });
  }

  private toRow(user: UserDto): UserListRow {
    return {
      id: user.id,
      userCode: user.userCode,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber ?? '',
      address: user.address ?? '',
      dateOfBirth: this.formatDate(user.dateOfBirth),
      status: user.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng hoạt động',
      statusCode: user.status,
      roles: (user.roles ?? []).map((role) => role.name).join(', '),
      createdBy: user.createdBy ?? '',
      createdDate: this.formatDateTime(user.createdDate),
      modifiedBy: user.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(user.modifiedDate),
    };
  }

  private downloadExportFile(fileName: string, contentType: string, content: string): void {
    const binary = atob(content);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], {
      type: contentType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = (fileName || 'export_user.xlsx').replace(/[\\/:*?"<>|]/g, '_');
    link.click();
    URL.revokeObjectURL(url);
  }

  private formatDate(value: string | null): string {
    if (!value) {
      return '';
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) {
      return value;
    }
    return `${match[3]}/${match[2]}/${match[1]}`;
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
