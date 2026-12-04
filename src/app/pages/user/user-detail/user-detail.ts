import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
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

@Component({
  selector: 'app-user-detail',
  imports: [
    AppHeader,
    AppSidebar,
    RouterLink,
    ReactiveFormsModule,
    InputText,
    AppDatePicker,
    AppFileUpload,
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
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly userId = signal<number | null>(null);
  readonly permissions = signal<PermissionDto[]>([]);
  readonly status = signal<string>('');
  readonly avatarUrl = signal<string | null>(null);

  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  readonly form = this.fb.group({
    userCode: this.fb.nonNullable.control({ value: '', disabled: true }),
    fullName: this.fb.nonNullable.control({ value: '', disabled: true }),
    email: this.fb.nonNullable.control({ value: '', disabled: true }),
    phoneNumber: this.fb.nonNullable.control({ value: '', disabled: true }),
    address: this.fb.nonNullable.control({ value: '', disabled: true }),
    dateOfBirth: this.fb.control<Date | null>({ value: null, disabled: true }),
    roleName: this.fb.nonNullable.control({ value: '', disabled: true }),
    createdBy: this.fb.nonNullable.control({ value: '', disabled: true }),
    createdDate: this.fb.nonNullable.control({ value: '', disabled: true }),
    modifiedBy: this.fb.nonNullable.control({ value: '', disabled: true }),
    modifiedDate: this.fb.nonNullable.control({ value: '', disabled: true }),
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

  close(): void {
    void this.router.navigateByUrl('/user');
  }

  openEdit(): void {
    const id = this.userId();
    if (id == null) {
      return;
    }
    void this.router.navigateByUrl(`/user/${id}/edit`);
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
    this.form.patchValue({
      userCode: user.userCode ?? '',
      fullName: user.fullName ?? '',
      email: user.email ?? '',
      phoneNumber: user.phoneNumber ?? '',
      address: user.address ?? '',
      dateOfBirth: this.parseDate(user.dateOfBirth),
      roleName: (user.roles ?? []).map((role) => role.name).join(', '),
      createdBy: user.createdBy ?? '',
      createdDate: this.formatDateTime(user.createdDate),
      modifiedBy: user.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(user.modifiedDate),
    });
    this.permissions.set(
      (user.permissions ?? []).map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        description: item.description,
      })),
    );
    this.avatarUrl.set(user.avatarUrl ?? null);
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
