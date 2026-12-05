import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto } from '../../../core/models/role.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';

@Component({
  selector: 'app-permission-detail',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './permission-detail.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class PermissionDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissionService = inject(PermissionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly permissionId = signal<number | null>(null);

  readonly form = this.fb.group({
    code: this.fb.nonNullable.control({ value: '', disabled: true }),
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
      this.toast.error('Không hợp lệ', 'Không tìm thấy quyền.');
      void this.router.navigateByUrl('/permission');
      return;
    }
    this.permissionId.set(id);
    this.loadDetail(id);
  }

  close(): void {
    void this.router.navigateByUrl('/permission');
  }

  openEdit(): void {
    const id = this.permissionId();
    if (id == null) {
      return;
    }
    void this.router.navigateByUrl(`/permission/${id}/edit`);
  }

  private loadDetail(id: number): void {
    this.loading.show();
    this.permissionService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (permission) => this.applyPermission(permission),
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/permission');
        },
      });
  }

  private applyPermission(permission: PermissionDto): void {
    this.form.patchValue({
      code: permission.code ?? '',
      name: permission.name ?? '',
      description: permission.description ?? '',
      createdBy: permission.createdBy ?? '',
      createdDate: this.formatDateTime(permission.createdDate),
      modifiedBy: permission.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(permission.modifiedDate),
    });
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
