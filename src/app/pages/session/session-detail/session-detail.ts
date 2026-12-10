import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import {
  ProductionSessionDto,
  SESSION_STATUS_LABEL,
  SHIFT_LABEL,
  SessionStatus,
} from '../../../core/models/session.model';
import { AuthService } from '../../../core/services/auth.service';
import { SessionService } from '../../../core/services/session.service';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import {
  createSessionForm,
  formatDateTime,
  patchSessionFormFromDto,
  staffOptionsFromDto,
} from '../session-form.util';
import { SessionHoursTable } from '../session-hours-table/session-hours-table';
import { SessionInfoFields } from '../session-info-fields/session-info-fields';

import { SessionSignOff } from '../session-sign-off/session-sign-off';

import { AppSelectOption } from '../../../shared/components/select/select';

@Component({
  selector: 'app-session-detail',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, SessionHoursTable, SessionInfoFields, SessionSignOff],
  templateUrl: './session-detail.html',
  host: { class: 'block h-screen overflow-hidden' },
})
export class SessionDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly form = this.createDetailForm();
  readonly status = signal<SessionStatus | null>(null);
  readonly loaded = signal(false);
  readonly staffOptions = signal<AppSelectOption[]>([]);
  readonly session = signal<ProductionSessionDto | null>(null);
  /** Đã chốt ca → không cho sửa nữa. */
  readonly closed = computed(() => !!this.session()?.tcConfirmedBy);
  readonly canClose = computed(
    () => this.status() === 'ACTIVE' && !this.closed() && this.auth.hasPermission('SESSION_CLOSE'),
  );
  /** Đốc công được gán + có quyền, TC đã chốt, ĐC chưa xác nhận. */
  readonly canForemanConfirm = computed(() => {
    const s = this.session();
    return (
      !!s?.tcConfirmedBy &&
      !s.dcConfirmedBy &&
      this.auth.hasPermission('SESSION_FOREMAN_CONFIRM') &&
      s.staff?.find((member) => member.role === 'FOREMAN')?.userId === this.auth.profile()?.id
    );
  });
  /** Hộp xác nhận đang mở: chốt ca (TC) hoặc xác nhận (ĐC). */
  readonly pendingSign = signal<'close' | 'foreman' | null>(null);
  readonly closing = signal(false);
  private sessionId: number | null = null;

  get statusLabel(): string {
    const value = this.status();
    return value ? (SESSION_STATUS_LABEL[value] ?? value) : '';
  }

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy phiên sản xuất.');
      void this.router.navigateByUrl('/session');
      return;
    }
    this.sessionId = id;
    this.loadDetail(id);
  }

  openEdit(): void {
    if (this.sessionId == null) {
      return;
    }
    void this.router.navigate(['/session', this.sessionId, 'edit']);
  }

  close(): void {
    void this.router.navigateByUrl('/session');
  }

  cancelCloseShift(): void {
    if (!this.closing()) {
      this.pendingSign.set(null);
    }
  }

  /** Chốt ca (TC) hoặc ĐC xác nhận: ghi họ tên + email người bấm. */
  submitSign(): void {
    const id = this.sessionId;
    const action = this.pendingSign();
    if (id === null || action === null || this.closing()) {
      return;
    }
    const isClose = action === 'close';
    this.closing.set(true);
    (isClose ? this.sessionService.close(id) : this.sessionService.foremanConfirm(id))
      .pipe(finalize(() => this.closing.set(false)))
      .subscribe({
        next: (dto) => {
          this.pendingSign.set(null);
          this.session.set(dto);
          this.status.set(dto.status);
          this.toast.success(
            isClose ? 'Đã chốt ca' : 'Đã xác nhận',
            isClose ? 'Phiếu đã được TC xác nhận.' : 'Phiếu đã được đốc công xác nhận.',
          );
        },
        error: (error: unknown) => {
          this.pendingSign.set(null);
          this.toast.error(isClose ? 'Chốt ca thất bại' : 'Xác nhận thất bại', readErrorMessage(error));
          // Có thể người khác vừa chốt / khóa → tải lại để thấy trạng thái mới.
          this.loadDetail(id);
        },
      });
  }

  private createDetailForm(): FormGroup {
    const form = createSessionForm(this.fb);
    form.addControl('createdBy', this.fb.nonNullable.control(''));
    form.addControl('createdDate', this.fb.nonNullable.control(''));
    form.addControl('modifiedBy', this.fb.nonNullable.control(''));
    form.addControl('modifiedDate', this.fb.nonNullable.control(''));
    return form;
  }

  private loadDetail(id: number): void {
    this.loading.show();
    this.sessionService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (dto) => {
          this.staffOptions.set(staffOptionsFromDto(dto.staff));
          patchSessionFormFromDto(this.form, dto, this.fb);
          this.form.patchValue({
            createdBy: dto.createdBy ?? '',
            createdDate: formatDateTime(dto.createdDate),
            modifiedBy: dto.modifiedBy ?? '',
            modifiedDate: formatDateTime(dto.modifiedDate),
          });
          this.form.disable({ emitEvent: false });
          this.status.set(dto.status);
          this.session.set(dto);
          this.loaded.set(true);
        },
        error: (error: unknown) => {
          const message = error instanceof Error ? error.message : readErrorMessage(error);
          this.toast.error('Tải chi tiết thất bại', message);
          void this.router.navigateByUrl('/session');
        },
      });
  }
}
