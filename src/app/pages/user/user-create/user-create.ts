import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { RoleService } from '../../../core/services/role.service';
import { UserService } from '../../../core/services/user.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto, RoleDto } from '../../../core/models/role.model';
import { AppDatePicker } from '../../../shared/components/date-picker/date-picker';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { AppFileUpload } from '../../../shared/components/file-upload/file-upload';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';
import { PasswordRequirements } from '../../../shared/components/password-requirements/password-requirements';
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
  selector: 'app-user-create',
  imports: [
    AppHeader,
    AppSidebar,
    RouterLink,
    ReactiveFormsModule,
    InputText,
    PasswordRequirements,
    AppDatePicker,
    AppFileUpload,
  ],
  templateUrl: './user-create.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class UserCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly roleService = inject(RoleService);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly roles = signal<RoleDto[]>([]);
  readonly permissions = signal<PermissionDto[]>([]);
  readonly submitting = signal(false);
  readonly today = new Date();
  readonly avatarFile = signal<File | null>(null);

  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  readonly form = this.fb.group({
    userCode: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(20),
    ]),
    fullName: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(100),
    ]),
    email: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.email,
      Validators.maxLength(50),
    ]),
    password: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(8),
      Validators.maxLength(72),
    ]),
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
    this.loadRoles();
    this.loadPermissions();
  }

  fieldError(controlName: keyof typeof this.form.controls): string {
    const control = this.form.controls[controlName];
    if (!control || !(control.invalid && control.touched)) {
      return '';
    }
    if (control.hasError('required')) {
      switch (controlName) {
        case 'userCode':
          return 'Mã người dùng không được để trống';
        case 'fullName':
          return 'Họ tên không được để trống';
        case 'email':
          return 'Email không được để trống';
        case 'password':
          return 'Mật khẩu không được để trống';
        case 'phoneNumber':
          return 'Số điện thoại không được để trống';
        case 'dateOfBirth':
          return 'Ngày sinh không được để trống';
        case 'roleId':
          return 'Vui lòng chọn vai trò';
        case 'permissionIds':
          return 'Vui lòng chọn ít nhất một quyền';
        default:
          return 'Trường này là bắt buộc';
      }
    }
    if (control.hasError('email')) {
      return 'Email không đúng định dạng';
    }
    if (control.hasError('minlength')) {
      return 'Mật khẩu tối thiểu 8 ký tự';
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

  close(): void {
    void this.router.navigateByUrl('/user');
  }

  onAvatarFileChange(file: File | null): void {
    this.avatarFile.set(file);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }

    const value = this.form.getRawValue();
    const roleId = Number(value.roleId);
    const dateOfBirth = value.dateOfBirth;
    const avatar = this.avatarFile();
    if (Number.isNaN(roleId) || value.permissionIds.length === 0 || !(dateOfBirth instanceof Date) || !avatar) {
      this.toast.warning('Thiếu thông tin', 'Vui lòng điền đủ các trường bắt buộc (kể cả ảnh đại diện).');
      return;
    }

    this.submitting.set(true);
    this.loading.show();

    this.userService
      .create({
        userCode: value.userCode.trim(),
        fullName: value.fullName.trim(),
        email: value.email.trim(),
        password: value.password,
        phoneNumber: value.phoneNumber.trim(),
        address: value.address.trim() || null,
        dateOfBirth: this.toIsoDate(dateOfBirth),
        roleIds: [roleId],
        permissionIds: value.permissionIds,
      })
      .pipe(
        switchMap((user) => this.userService.uploadAvatar(user.id, avatar)),
        finalize(() => {
          this.submitting.set(false);
          this.loading.hide();
        }),
      )
      .subscribe({
        next: (user) => {
          this.toast.success('Thành công', 'Đã tạo người dùng mới.');
          void this.router.navigateByUrl(`/user/${user.id}`);
        },
        error: (error: unknown) => {
          this.toast.error('Tạo thất bại', readErrorMessage(error));
        },
      });
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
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
}
