import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import {
  APPROVAL_STATUS_LABEL,
  ApprovalStatus,
  APPROVAL_REQUEST_TYPE_LABEL,
} from '../../../core/models/approval.model';
import { SHIFT_LABEL } from '../../../core/models/session.model';
import { ApprovalService } from '../../../core/services/approval.service';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import {
  createSessionForm,
  formatDateTime,
  patchSessionFormFromDto,
  staffOptionsFromDto,
} from '../../session/session-form.util';
import { SessionHoursTable } from '../../session/session-hours-table/session-hours-table';
import { SessionInfoFields } from '../../session/session-info-fields/session-info-fields';

import { SessionSignOff } from '../../session/session-sign-off/session-sign-off';

import { AppSelectOption } from '../../../shared/components/select/select';

@Component({
  selector: 'app-approval-detail',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, SessionHoursTable, SessionInfoFields, SessionSignOff],
  templateUrl: './approval-detail.html',
  host: { class: 'block h-screen overflow-hidden' },
})
export class ApprovalDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly approvalService = inject(ApprovalService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly form = this.createDetailForm();
  readonly status = signal<ApprovalStatus | null>(null);
  readonly rejectReason = signal('');
  readonly makerUsername = signal('');
  readonly checkerUsername = signal('');
  readonly loaded = signal(false);
  readonly requestTypeLabel = signal('');
  readonly staffOptions = signal<AppSelectOption[]>([]);
  readonly acting = signal(false);
  /** Popup xác nhận Duyệt / Từ chối. */
  readonly pendingAction = signal<'approve' | 'reject' | null>(null);
  readonly rejectReasonInput = signal('');
  readonly rejectReasonTouched = signal(false);
  private approvalId: number | null = null;

  get statusLabel(): string {
    const value = this.status();
    return value ? (APPROVAL_STATUS_LABEL[value] ?? value) : '';
  }

  get isPending(): boolean {
    return this.status() === 'PENDING';
  }

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy yêu cầu phê duyệt.');
      void this.router.navigateByUrl('/approval');
      return;
    }
    this.approvalId = id;
    this.loadDetail(id);
  }

  close(): void {
    void this.router.navigateByUrl('/approval');
  }

  approve(): void {
    this.openAction('approve');
  }

  reject(): void {
    this.openAction('reject');
  }

  closeAction(): void {
    if (this.acting()) {
      return;
    }
    this.pendingAction.set(null);
  }

  confirmAction(): void {
    const type = this.pendingAction();
    const id = this.approvalId;
    if (!type || id === null || this.acting()) {
      return;
    }
    const reason = this.rejectReasonInput().trim();
    if (type === 'reject' && !reason) {
      this.rejectReasonTouched.set(true);
      return;
    }

    this.acting.set(true);
    const request$ =
      type === 'approve'
        ? this.approvalService.approve(id)
        : this.approvalService.reject(id, reason);
    request$.pipe(finalize(() => this.acting.set(false))).subscribe({
      next: () => {
        this.pendingAction.set(null);
        if (type === 'approve') {
          this.toast.success('Đã duyệt', 'Phiếu đã được tạo thành phiên sản xuất.');
        } else {
          this.toast.success('Đã từ chối', 'Yêu cầu đã được từ chối.');
        }
        void this.router.navigateByUrl('/approval');
      },
      error: (error: unknown) => {
        this.toast.error(
          type === 'approve' ? 'Duyệt thất bại' : 'Từ chối thất bại',
          readErrorMessage(error),
        );
      },
    });
  }

  private openAction(type: 'approve' | 'reject'): void {
    if (!this.isPending || !this.loaded() || this.acting()) {
      return;
    }
    this.rejectReasonInput.set('');
    this.rejectReasonTouched.set(false);
    this.pendingAction.set(type);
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
    this.approvalService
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
          this.requestTypeLabel.set(APPROVAL_REQUEST_TYPE_LABEL[dto.requestType ?? 'CREATE']);
          this.rejectReason.set(dto.rejectReason ?? '');
          this.makerUsername.set(dto.createdBy ?? '');
          this.checkerUsername.set(dto.checkerUsername ?? '');
          this.loaded.set(true);
        },
        error: (error: unknown) => {
          const message = error instanceof Error ? error.message : readErrorMessage(error);
          this.toast.error('Tải chi tiết thất bại', message);
          void this.router.navigateByUrl('/approval');
        },
      });
  }
}
