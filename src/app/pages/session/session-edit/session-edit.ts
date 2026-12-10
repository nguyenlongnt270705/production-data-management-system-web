import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { SHIFT_LABEL } from '../../../core/models/session.model';
import { SessionService } from '../../../core/services/session.service';
import { AuthService } from '../../../core/services/auth.service';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import {
  buildCreateSessionRequest,
  createSessionForm,
  patchSessionFormFromDto,
  sheetError,
  staffOptionsFromDto,
} from '../session-form.util';
import { AppSelectOption } from '../../../shared/components/select/select';
import { SessionHoursTable } from '../session-hours-table/session-hours-table';
import { SessionInfoFields } from '../session-info-fields/session-info-fields';

import { SessionSignOff } from '../session-sign-off/session-sign-off';

@Component({
  selector: 'app-session-edit',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, SessionHoursTable, SessionInfoFields, SessionSignOff],
  templateUrl: './session-edit.html',
  host: { class: 'block h-dvh overflow-hidden' },
})
export class SessionEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly auth = inject(AuthService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = createSessionForm(this.fb);
  readonly submitting = signal(false);
  readonly loaded = signal(false);
  /** Phiếu đã khác bản đang lưu chưa: sửa mà không đổi gì thì không gửi duyệt. */
  readonly changed = signal(false);
  readonly staffOptions = signal<AppSelectOption[]>([]);
  private sessionId: number | null = null;
  private initialSnapshot = '';

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy phiên sản xuất.');
      void this.router.navigateByUrl('/session');
      return;
    }
    this.sessionId = id;
    this.loadSession(id);
  }

  close(): void {
    if (this.sessionId != null) {
      void this.router.navigate(['/session', this.sessionId]);
      return;
    }
    void this.router.navigateByUrl('/session');
  }

  /** Gửi yêu cầu phê duyệt sửa phiếu; data entry duyệt xong mới ghi đè phiếu. */
  submit(): void {
    const id = this.sessionId;
    if (id === null || this.submitting()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning(
        'Thiếu thông tin',
        'Vui lòng điền đủ thông tin phiếu và nhân sự; các ô KH / SL là số nguyên ≥ 0; mỗi lỗi phải có tên và số lượng ≥ 1.',
      );
      return;
    }
    const request = buildCreateSessionRequest(this.form);
    if (JSON.stringify(request) === this.initialSnapshot) {
      this.toast.warning('Chưa có thay đổi', 'Phiếu chưa khác gì so với bản đang lưu.');
      return;
    }
    const error = sheetError(request);
    if (error) {
      this.toast.warning('Chưa thể gửi', error);
      return;
    }

    this.submitting.set(true);
    this.sessionService
      .update(id, request)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Đã gửi yêu cầu phê duyệt', `Phiếu sửa line ${request.lineCode} đang chờ duyệt.`);
          void this.router.navigate(['/session', id]);
        },
        // Lỗi từ BE (không thay đổi, đã chốt ca, đang chờ duyệt…) đã được interceptor báo bằng toast.
        error: () => undefined,
      });
  }

  private loadSession(id: number): void {
    this.loading.show();
    this.sessionService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (dto) => {
          this.staffOptions.set(staffOptionsFromDto(dto.staff));
          patchSessionFormFromDto(this.form, dto, this.fb);
          // Ngày / ca / line là khoá của phiếu: sửa phiếu không được đổi.
          this.form.get('productionDate')?.disable({ emitEvent: false });
          this.form.get('shift')?.disable({ emitEvent: false });
          this.form.get('lineCode')?.disable({ emitEvent: false });
          // Chỉ SA được đổi trưởng chuyền của phiếu.
          if (!this.auth.isSystemAdmin()) {
            this.form.get('leaderUserId')?.disable({ emitEvent: false });
          }
          this.initialSnapshot = JSON.stringify(buildCreateSessionRequest(this.form));
          this.changed.set(false);
          this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.changed.set(JSON.stringify(buildCreateSessionRequest(this.form)) !== this.initialSnapshot);
          });
          this.loaded.set(true);
        },
        error: (error: unknown) => {
          const message = error instanceof Error ? error.message : readErrorMessage(error);
          this.toast.error('Tải phiên thất bại', message);
          void this.router.navigateByUrl('/session');
        },
      });
  }
}
