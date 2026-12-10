import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import {
  APPROVAL_STATUS_LABEL,
  ApprovalRequestDto,
  ApprovalStatus,
  APPROVAL_REQUEST_TYPE_LABEL,
} from '../../../core/models/approval.model';
import {
  SHIFT_LABEL,
  PRODUCTION_LINES,
  ProductionLine,
} from '../../../core/models/session.model';
import { ApprovalService } from '../../../core/services/approval.service';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { DataTable } from '../../../shared/components/data-table/data-table';
import {
  DataTableColumn,
  DataTablePageEvent,
  DataTableSortEvent,
} from '../../../shared/components/data-table/data-table.model';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';
import { AppSelect, AppSelectOption } from '../../../shared/components/select/select';
import { AppDatePicker } from '../../../shared/components/date-picker/date-picker';
import { formatDateTime, toIsoDate } from '../../session/session-form.util';

type ApprovalListRow = Record<string, unknown> & {
  id: number;
  lineCode: string;
  productName: string;
  orderCode: string;
  productionDate: string;
  shift: string;
  status: string;
  statusCode: ApprovalStatus;
  requestType: string;
  makerUsername: string;
  checkerUsername: string;
  createdDate: string;
  modifiedDate: string;
};

type ApprovalActionType = 'approve' | 'reject';

interface PendingApprovalAction {
  type: ApprovalActionType;
  id: number;
  label: string;
}

@Component({
  selector: 'app-approval-list',
  imports: [AppHeader, AppSidebar, RouterLink, DataTable, InputText, AppSelect, AppDatePicker, FormsModule],
  templateUrl: './approval-list.html',
  host: {
    class: 'block h-dvh overflow-hidden',
  },
})
export class ApprovalList implements OnInit {
  private readonly approvalService = inject(ApprovalService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchLine$ = new Subject<string>();
  private readonly searchProduct$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'requestType', header: 'Loại' },
    { key: 'lineCode', header: 'Line', sortable: true },
    { key: 'productName', header: 'Sản phẩm', sortable: true },
    { key: 'orderCode', header: 'Lệnh' },
    { key: 'productionDate', header: 'Ngày SX', sortable: true },
    { key: 'shift', header: 'Ca' },
    { key: 'status', header: 'Trạng thái', statusPill: true },
    { key: 'makerUsername', header: 'Người gửi' },
    { key: 'checkerUsername', header: 'Người duyệt' },
    { key: 'createdDate', header: 'Ngày gửi', sortable: true },
    { key: 'modifiedDate', header: 'Cập nhật', sortable: true },
  ];

  readonly rows = signal<ApprovalListRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly sortField = signal('modifiedDate');
  readonly sortOrder = signal<'ASC' | 'DESC'>('DESC');
  readonly searchLine = signal('');

  readonly lineOptions: AppSelectOption[] = [
    { value: '', label: 'Tất cả' },
    ...PRODUCTION_LINES.map((line) => ({ value: line, label: line })),
  ];
  readonly searchProduct = signal('');
  readonly searchStatus = signal<ApprovalStatus | ''>('PENDING');
  /** Lọc khoảng ngày sản xuất. */
  readonly searchFromDate = signal<Date | null>(null);
  readonly searchToDate = signal<Date | null>(null);
  readonly pendingAction = signal<PendingApprovalAction | null>(null);
  readonly rejectReason = signal('');
  readonly rejectReasonTouched = signal(false);
  readonly acting = signal(false);

  readonly statusOptions: AppSelectOption[] = [
    { value: '', label: 'Tất cả' },
    { value: 'PENDING', label: APPROVAL_STATUS_LABEL.PENDING },
    { value: 'REJECTED', label: APPROVAL_STATUS_LABEL.REJECTED },
    { value: 'APPROVED', label: APPROVAL_STATUS_LABEL.APPROVED },
  ];

  ngOnInit(): void {
    this.searchLine$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadApprovals();
      });
    this.searchProduct$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadApprovals();
      });
    this.loadApprovals();
  }

  onSearchLineChange(value: string): void {
    this.searchLine.set(value);
    this.searchLine$.next(value);
  }

  onSearchProductChange(value: string): void {
    this.searchProduct.set(value);
    this.searchProduct$.next(value);
  }

  onFilterChange(): void {
    this.page.set(1);
    this.loadApprovals();
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadApprovals();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadApprovals();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadApprovals();
  }

  onRefresh(): void {
    this.loadApprovals({ withGlobalLoading: true });
  }

  onRowClick(row: Record<string, unknown>): void {
    const id = row['id'];
    if (typeof id === 'number') {
      void this.router.navigate(['/approval', id]);
    }
  }

  onDeleteSelected(_ids: unknown[]): void {
    this.toast.warning('Chưa hỗ trợ', 'Xóa yêu cầu phê duyệt sẽ làm ở giai đoạn sau.');
  }

  openAction(type: ApprovalActionType, row: Record<string, unknown>): void {
    const id = row['id'];
    if (typeof id !== 'number' || row['statusCode'] !== 'PENDING') {
      return;
    }
    this.rejectReason.set('');
    this.rejectReasonTouched.set(false);
    this.pendingAction.set({
      type,
      id,
      label: `${row['lineCode']} · ${row['productName']} · ${row['productionDate']} · ${row['shift']}`,
    });
  }

  closeAction(): void {
    if (this.acting()) {
      return;
    }
    this.pendingAction.set(null);
  }

  confirmAction(): void {
    const action = this.pendingAction();
    if (!action || this.acting()) {
      return;
    }
    const reason = this.rejectReason().trim();
    if (action.type === 'reject' && !reason) {
      this.rejectReasonTouched.set(true);
      return;
    }

    this.acting.set(true);
    const request$ =
      action.type === 'approve'
        ? this.approvalService.approve(action.id)
        : this.approvalService.reject(action.id, reason);
    request$.pipe(finalize(() => this.acting.set(false))).subscribe({
      next: (updated) => {
        this.pendingAction.set(null);
        if (action.type === 'approve') {
          this.toast.success('Đã duyệt', 'Phiếu đã được tạo thành phiên sản xuất.');
        } else {
          this.toast.success('Đã từ chối', 'Yêu cầu đã được từ chối.');
        }
        this.applyUpdatedRow(updated);
      },
      error: (error: unknown) => {
        this.toast.error(
          action.type === 'approve' ? 'Duyệt thất bại' : 'Từ chối thất bại',
          readErrorMessage(error),
        );
      },
    });
  }

  private loadApprovals(options?: { withGlobalLoading?: boolean }): void {
    if (options?.withGlobalLoading) {
      this.loadingService.show();
    }
    this.approvalService
      .search({
        pagination: { page: this.page(), size: this.pageSize() },
        sort: { field: this.sortField(), order: this.sortOrder() },
        filter: {
          lineCode: (this.searchLine() || null) as ProductionLine | null,
          productName: this.searchProduct().trim() || null,
          status: this.searchStatus() || null,
          fromDate: dateParam(this.searchFromDate()),
          toDate: dateParam(this.searchToDate()),
        },
      })
      .pipe(
        finalize(() => {
          if (options?.withGlobalLoading) {
            this.loadingService.hide();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          this.rows.set((response.data ?? []).map((item) => toRow(item)));
          this.total.set(response.total ?? 0);
        },
        error: (error: unknown) => {
          this.toast.error('Tải danh sách thất bại', readErrorMessage(error));
        },
      });
  }

  /**
   * Cập nhật dòng ngay từ kết quả approve/reject, không gọi lại search.
   * Dòng không còn khớp bộ lọc trạng thái (vd đang lọc "Chờ duyệt") thì bỏ khỏi bảng.
   */
  private applyUpdatedRow(updated: ApprovalRequestDto): void {
    const filterStatus = this.searchStatus();
    if (filterStatus && updated.status !== filterStatus) {
      const remaining = this.rows().filter((row) => row.id !== updated.id);
      this.total.update((total) => Math.max(total - 1, 0));
      // Trang hiện tại trống mà còn trang trước → lùi 1 trang (lúc này mới cần search lại).
      if (remaining.length === 0 && this.page() > 1) {
        this.page.update((page) => page - 1);
        this.loadApprovals();
        return;
      }
      this.rows.set(remaining);
      return;
    }
    this.rows.update((rows) => rows.map((row) => (row.id === updated.id ? toRow(updated) : row)));
  }
}

function toRow(item: ApprovalRequestDto): ApprovalListRow {
  return {
    id: item.id,
    lineCode: item.lineCode,
    productName: item.productName,
    orderCode: item.orderCode,
    productionDate: item.productionDate,
    shift: SHIFT_LABEL[item.shift] ?? item.shift,
    status: APPROVAL_STATUS_LABEL[item.status] ?? item.status,
    statusCode: item.status,
    requestType: APPROVAL_REQUEST_TYPE_LABEL[item.requestType ?? 'CREATE'],
    makerUsername: item.createdBy ?? '',
    checkerUsername: item.checkerUsername ?? '',
    createdDate: formatDateTime(item.createdDate),
    modifiedDate: formatDateTime(item.modifiedDate),
  };
}

function dateParam(date: Date | null): string | null {
  return date ? toIsoDate(date) : null;
}
