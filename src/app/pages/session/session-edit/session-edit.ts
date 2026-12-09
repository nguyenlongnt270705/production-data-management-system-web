import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { SHIFT_LABEL } from '../../../core/models/session.model';
import { SessionService } from '../../../core/services/session.service';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { createSessionForm, patchSessionFormFromDto, staffOptionsFromDto } from '../session-form.util';
import { AppSelectOption } from '../../../shared/components/select/select';
import { SessionHoursTable } from '../session-hours-table/session-hours-table';
import { SessionInfoFields } from '../session-info-fields/session-info-fields';

import { SessionSignOff } from '../session-sign-off/session-sign-off';

@Component({
  selector: 'app-session-edit',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, SessionHoursTable, SessionInfoFields, SessionSignOff],
  templateUrl: './session-edit.html',
  host: { class: 'block h-screen overflow-hidden' },
})
export class SessionEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sessionService = inject(SessionService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly form = createSessionForm(this.fb);
  readonly submitting = signal(false);
  readonly loaded = signal(false);
  readonly staffOptions = signal<AppSelectOption[]>([]);
  private sessionId: number | null = null;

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

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.warning('Thiếu thông tin', 'Vui lòng điền Line, SP, Lệnh trước khi lưu.');
      return;
    }
    this.submitting.set(true);
    // FE-first mock — nối API update ở phase BE.
    window.setTimeout(() => {
      this.submitting.set(false);
      this.toast.success('Đã lưu (mock)', 'Chưa nối API cập nhật phiên sản xuất.');
      void this.router.navigateByUrl('/session');
    }, 300);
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
