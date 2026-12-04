import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { RoleService } from '../../../core/services/role.service';
import { UserService } from '../../../core/services/user.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto, RoleDto } from '../../../core/models/role.model';
import { UserDetailDto } from '../../../core/models/user.model';
import { AppDatePicker } from '../../../shared/components/date-picker/date-picker';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { AppFileUpload } from '../../../shared/components/file-upload/file-upload';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';
import { groupPermissions } from '../permission-groups';

function pastDateValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    return null;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const picked = new Date(value);
  picked.setHours(0, 0, 0, 0);
  return picked < today ? null : { past: true };
}

@Component({
  selector: 'app-user-edit',
  imports: [
    AppHeader,
    AppSidebar,
    RouterLink,
    ReactiveFormsModule,
    InputText,
    AppDatePicker,
    AppFileUpload,
  ],
  templateUrl: './user-edit.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class UserEdit implements OnInit {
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
  readonly status = signal<string>('');
  readonly avatarUrl = signal<string | null>(null);
  readonly avatarFile = signal<File | null>(null);
  readonly submitting = signal(false);
  readonly today = new Date();

  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  readonly form = this.fb.group({
    userCode: this.fb.nonNullable.control({ value: '', disabled: true }),
    fullName: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(100),
    ]),
    email: this.fb.nonNullable.control({ value: '', disabled: true }),
    phoneNumber: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.pattern(/^0\d{9}$/),
    ]),
    address: this.fb.nonNullable.control('', [Validators.maxLength(255)]),
    dateOfBirth: this.fb.control<Date | null>(null, [
      Validators.required,
      pastDateValidator,
    ]),
    roleId: this.fb.nonNullable.control('', [Validators.required]),
    permissionIds: this.fb.nonNullable.control<number[]>(
      [],
      [(control) => (control.value?.length ? null : { required: true })],
    ),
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
    this.loadRoles();
    this.loadPermissions();
    this.loadDetail(id);
  }

  fieldError(
    controlName: 'fullName' | 'phoneNumber' | 'address' | 'dateOfBirth' | 'roleId' | 'permissionIds',
  ): string {
    const control = this.form.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      return '';
    }
    if (control.hasError('required')) {
      if (controlName === 'fullName') {
        return 'Họ tên không được để trống';
      }
      if (controlName === 'phoneNumber') {
        return 'Số điện thoại không được để trống';
      }
      if (controlName === 'dateOfBirth') {
        return 'Ngày sinh không được để trống';
      }
      if (controlName === 'roleId') {
        return 'Vai trò không được để trống';
      }
      if (controlName === 'permissionIds') {
        return 'Phải chọn ít nhất một quyền';
      }
      return 'Trường này là bắt buộc';
    }
    if (control.hasError('maxlength')) {
      return 'Độ dài vượt quá giới hạn cho phép';
    }
    if (control.hasError('pattern') && controlName === 'phoneNumber') {
      return 'Số điện thoại gồm 10 chữ số và bắt đầu bằng 0';
    }
    if (control.hasError('past')) {
      return 'Ngày sinh phải ở quá khứ';
    }
    return 'Giá trị không hợp lệ';
  }

  onRoleChange(raw: string): void {
    this.form.controls.roleId.setValue(raw);
    this.form.controls.roleId.markAsTouched();
    const roleId = Number(raw);
    if (!raw || Number.isNaN(roleId)) {
      return;
    }
    this.roleService.getById(roleId).subscribe({
      next: (detail) => {
        const ids = (detail.permissions ?? []).map((item) => item.id);
        if (ids.length > 0) {
          this.form.controls.permissionIds.setValue(ids);
          this.form.controls.permissionIds.markAsTouched();
        }
      },
    });
  }

  togglePermission(id: number, checked: boolean): void {
    const current = this.form.controls.permissionIds.value;
    if (checked) {
      if (!current.includes(id)) {
        this.form.controls.permissionIds.setValue([...current, id]);
      }
    } else {
      this.form.controls.permissionIds.setValue(current.filter((item) => item !== id));
    }
    this.form.controls.permissionIds.markAsTouched();
  }

  isPermissionSelected(id: number): boolean {
    return this.form.controls.permissionIds.value.includes(id);
  }

  onAvatarFileChange(file: File | null): void {
    if (file) {
      this.avatarFile.set(file);
    }
  }

  close(): void {
    const id = this.userId();
    void this.router.navigateByUrl(id != null ? `/user/${id}` : '/user');
  }

  save(): void {
    this.form.markAllAsTouched();
    const id = this.userId();
    if (this.form.invalid || this.submitting() || id == null) {
      return;
    }

    const value = this.form.getRawValue();
    const roleId = Number(value.roleId);
    const dateOfBirth = value.dateOfBirth;
    if (
      Number.isNaN(roleId) ||
      value.permissionIds.length === 0 ||
      !(dateOfBirth instanceof Date) ||
      (!this.avatarUrl() && !this.avatarFile())
    ) {
      this.toast.warning('Thiếu thông tin', 'Vui lòng điền đủ các trường bắt buộc (kể cả ảnh đại diện).');
      return;
    }

    this.submitting.set(true);
    this.loading.show();

    this.userService
      .update(
        id,
        {
          fullName: value.fullName.trim(),
          phoneNumber: value.phoneNumber.trim(),
          address: value.address.trim() || null,
          dateOfBirth: this.toIsoDate(dateOfBirth),
        },
        this.avatarFile(),
      )
      .pipe(
        switchMap(() =>
          this.userService.assignRolePermission(id, {
            roleIds: [roleId],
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
          this.toast.success('Thành công', 'Đã cập nhật người dùng.');
          void this.router.navigateByUrl(`/user/${id}`);
        },
        error: (error: unknown) => {
          this.toast.error('Cập nhật thất bại', readErrorMessage(error));
        },
      });
  }

  private loadDetail(id: number): void {
    const cached = this.userService.peekDetail(id);
    if (cached) {
      this.applyUser(cached);
      return;
    }

    this.loading.show();
    this.userService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (user) => this.applyUser(user),
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/user');
        },
      });
  }

  private applyUser(user: UserDetailDto): void {
    this.status.set(user.status ?? '');
    this.avatarUrl.set(user.avatarUrl ?? null);
    this.avatarFile.set(null);
    const roleId = user.roles?.[0]?.id != null ? String(user.roles[0].id) : '';
    this.form.patchValue({
      userCode: user.userCode ?? '',
      fullName: user.fullName ?? '',
      email: user.email ?? '',
      phoneNumber: user.phoneNumber ?? '',
      address: user.address ?? '',
      dateOfBirth: this.parseDate(user.dateOfBirth),
      roleId,
      permissionIds: (user.permissions ?? []).map((item) => item.id),
    });
  }

  private loadRoles(): void {
    this.roleService
      .search({
        pagination: { page: 1, size: 100 },
      })
      .subscribe({
        next: (response) => this.roles.set(response.data ?? []),
        error: () => this.roles.set([]),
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

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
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
