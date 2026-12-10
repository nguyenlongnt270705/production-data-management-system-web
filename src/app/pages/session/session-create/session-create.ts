import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { ProductionLine } from '../../../core/models/session.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { SessionService } from '../../../core/services/session.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  buildCreateSessionRequest,
  createSessionForm,
  sheetError,
  staffOptionLabel,
} from '../session-form.util';
import { AppSelectOption } from '../../../shared/components/select/select';
import { SessionHoursTable } from '../session-hours-table/session-hours-table';
import { SessionInfoFields } from '../session-info-fields/session-info-fields';

import { SessionSignOff } from '../session-sign-off/session-sign-off';

@Component({
  selector: 'app-session-create',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, SessionHoursTable, SessionInfoFields, SessionSignOff],
  templateUrl: './session-create.html',
  host: { class: 'block h-dvh overflow-hidden' },
})
export class SessionCreate {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly sessionService = inject(SessionService);
  private readonly auth = inject(AuthService);

  private readonly destroyRef = inject(DestroyRef);

  readonly submitting = signal(false);
  readonly form = createSessionForm(this.fb);
  /** Tên lỗi line đã từng nhập → gợi ý khi gõ lỗi. */
  readonly defectSuggestions = signal<string[]>([]);
  /** User đang hoạt động để chọn 5 vị trí nhân sự. */
  readonly staffOptions = signal<AppSelectOption[]>([]);

  constructor() {
    // Người tạo phiếu là trưởng chuyền; chỉ SA được chọn trưởng chuyền khác.
    this.auth.ensureProfile().subscribe({
      next: (profile) => {
        const leader = this.form.get('leaderUserId')!;
        leader.setValue(String(profile.id), { emitEvent: false });
        if (!this.auth.isSystemAdmin()) {
          leader.disable({ emitEvent: false });
        }
      },
      error: () => undefined,
    });
    this.sessionService.staffOptions().subscribe({
      next: (users) =>
        this.staffOptions.set(
          (users ?? []).map((user) => ({ value: String(user.id), label: staffOptionLabel(user.userCode, user.fullName) })),
        ),
      error: () => this.toast.error('Không tải được danh sách nhân sự', 'Vui lòng tải lại trang.'),
    });
    this.form
      .get('lineCode')!
      .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((line: ProductionLine | '' | null) => this.loadDefectSuggestions(line || null));
  }

  private loadDefectSuggestions(line: ProductionLine | null): void {
    if (!line) {
      this.defectSuggestions.set([]);
      return;
    }
    // Gợi ý chỉ là tiện ích: lỗi mạng thì bỏ qua, vẫn gõ tay được.
    this.sessionService.defectNames(line).subscribe({
      next: (names) => this.defectSuggestions.set(names ?? []),
      error: () => this.defectSuggestions.set([]),
    });
  }

  close(): void {
    void this.router.navigateByUrl('/session');
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning(
        'Thiếu thông tin',
        'Vui lòng điền Ngày, Line, Số công nhân, SP, Lệnh; các ô KH / SL là số nguyên ≥ 0; mỗi lỗi phải có tên và số lượng ≥ 1.',
      );
      return;
    }
    if (this.submitting()) {
      return;
    }
    const request = buildCreateSessionRequest(this.form);
    const error = sheetError(request);
    if (error) {
      this.toast.warning('Chưa thể gửi', error);
      return;
    }

    this.submitting.set(true);
    this.sessionService.create(request).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toast.success('Đã gửi yêu cầu phê duyệt', `Phiếu line ${request.lineCode} - lệnh ${request.orderCode} đang chờ duyệt.`);
        void this.router.navigateByUrl('/session');
      },
      // Lỗi từ BE (trùng line/ngày/ca, thiếu công đoạn…) đã được interceptor báo bằng toast.
      error: () => this.submitting.set(false),
    });
  }
}
