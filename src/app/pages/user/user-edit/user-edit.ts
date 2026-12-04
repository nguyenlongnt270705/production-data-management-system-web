import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { UserService } from '../../../core/services/user.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto } from '../../../core/models/role.model';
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
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly userId = signal<number | null>(null);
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
    roleName: this.fb.nonNullable.control({ value: '', disabled: true }),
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
    this.loadDetail(id);
  }

  fieldError(controlName: 'fullName' | 'phoneNumber' | 'address' | 'dateOfBirth'): string {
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
    const dateOfBirth = value.dateOfBirth;
    if (!(dateOfBirth instanceof Date) || (!this.avatarUrl() && !this.avatarFile())) {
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
    this.form.patchValue({
      userCode: user.userCode ?? '',
      fullName: user.fullName ?? '',
      email: user.email ?? '',
      phoneNumber: user.phoneNumber ?? '',
      address: user.address ?? '',
      dateOfBirth: this.parseDate(user.dateOfBirth),
      roleName: (user.roles ?? []).map((role) => role.name).join(', '),
    });
    this.permissions.set(
      (user.permissions ?? []).map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        description: item.description,
      })),
    );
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
