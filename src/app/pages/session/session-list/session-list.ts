import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import {
  ProductionSessionDto,
  SESSION_STATUS_LABEL,
  SessionStatus,
  SHIFT_LABEL,
  Shift,
  PRODUCTION_LINES,
  ProductionLine,
} from '../../../core/models/session.model';
import { SessionService } from '../../../core/services/session.service';
import { AuthService } from '../../../core/services/auth.service';
import { SessionExportDialog } from '../session-export-dialog/session-export-dialog';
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
import { formatDateTime, toIsoDate } from '../session-form.util';

type SessionListRow = Record<string, unknown> & {
  id: number;
  lineCode: string;
  productName: string;
  orderCode: string;
  productionDate: string;
  shift: string;
  status: string;
  statusCode: SessionStatus;
  dcStatus: string;
  createdBy: string;
  createdDate: string;
  modifiedDate: string;
};

@Component({
  selector: 'app-session-list',
  imports: [
    AppHeader,
    AppSidebar,
    RouterLink,
    DataTable,
    InputText,
    AppSelect,
    AppDatePicker,
    FormsModule,
    SessionExportDialog,
  ],
  templateUrl: './session-list.html',
  host: {
    class: 'block h-dvh overflow-hidden',
  },
})
export class SessionList implements OnInit {
  private readonly sessionService = inject(SessionService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  /** Nút Thêm mới / Xuất Excel theo quyền. */
  readonly canCreate = this.auth.hasPermission('SESSION_CREATE');
  readonly canExport = this.auth.hasPermission('SESSION_EXPORT');
  readonly exportOpen = signal(false);
  private readonly searchLine$ = new Subject<string>();
  private readonly searchProduct$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'lineCode', header: 'Line', sortable: true },
    { key: 'productName', header: 'Sản phẩm', sortable: true },
    { key: 'orderCode', header: 'Lệnh' },
    { key: 'productionDate', header: 'Ngày SX', sortable: true },
    { key: 'shift', header: 'Ca' },
    { key: 'status', header: 'Trạng thái', statusPill: true },
    { key: 'dcStatus', header: 'ĐC xác nhận' },
    { key: 'createdBy', header: 'Người tạo' },
    { key: 'createdDate', header: 'Ngày tạo', sortable: true },
    { key: 'modifiedDate', header: 'Ngày sửa', sortable: true },
  ];

  readonly rows = signal<SessionListRow[]>([]);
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
  readonly searchShift = signal<Shift | ''>('');
  readonly searchStatus = signal<SessionStatus | ''>('');
  /** Lọc khoảng ngày sản xuất. */
  readonly searchFromDate = signal<Date | null>(null);
  readonly searchToDate = signal<Date | null>(null);

  readonly shiftOptions: AppSelectOption[] = [
    { value: '', label: 'Tất cả' },
    { value: 'DAY', label: SHIFT_LABEL.DAY },
    { value: 'NIGHT', label: SHIFT_LABEL.NIGHT },
  ];

  readonly statusOptions: AppSelectOption[] = [
    { value: '', label: 'Tất cả' },
    { value: 'ACTIVE', label: SESSION_STATUS_LABEL.ACTIVE },
    { value: 'INACTIVE', label: SESSION_STATUS_LABEL.INACTIVE },
  ];

  ngOnInit(): void {
    this.searchLine$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadSessions();
      });
    this.searchProduct$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadSessions();
      });
    this.loadSessions();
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
    this.loadSessions();
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadSessions();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadSessions();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadSessions();
  }

  onRefresh(): void {
    this.loadSessions({ withGlobalLoading: true });
  }

  onRowClick(row: Record<string, unknown>): void {
    const id = row['id'];
    if (typeof id === 'number') {
      void this.router.navigate(['/session', id]);
    }
  }

  onEditRow(row: Record<string, unknown>): void {
    const id = row['id'];
    if (typeof id === 'number') {
      void this.router.navigate(['/session', id, 'edit']);
    }
  }

  private loadSessions(options?: { withGlobalLoading?: boolean }): void {
    if (options?.withGlobalLoading) {
      this.loadingService.show();
    }
    this.sessionService
      .search({
        pagination: { page: this.page(), size: this.pageSize() },
        sort: { field: this.sortField(), order: this.sortOrder() },
        filter: {
          lineCode: (this.searchLine() || null) as ProductionLine | null,
          productName: this.searchProduct().trim() || null,
          shift: this.searchShift() || null,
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
          this.rows.set(
            (response.data ?? []).map(toRow),
          );
          this.total.set(response.total ?? 0);
        },
        error: (error: unknown) => {
          this.toast.error('Tải danh sách thất bại', readErrorMessage(error));
        },
      });
  }
}

function toRow(session: ProductionSessionDto): SessionListRow {
  return {
    id: session.id,
    lineCode: session.lineCode,
    productName: session.productName,
    orderCode: session.orderCode,
    productionDate: session.productionDate,
    shift: SHIFT_LABEL[session.shift] ?? session.shift,
    status: SESSION_STATUS_LABEL[session.status] ?? session.status,
    statusCode: session.status,
    // TC chưa chốt ca thì ĐC chưa xác nhận được → để trống.
    dcStatus: session.dcConfirmedBy
      ? 'Đã xác nhận'
      : session.tcConfirmedBy
        ? 'Chờ xác nhận'
        : '—',
    // Người tạo = trưởng chuyền (maker); createdBy là checker duyệt sinh ra phiên.
    createdBy: session.makerBy ?? session.createdBy ?? '',
    createdDate: formatDateTime(session.createdDate),
    modifiedDate: formatDateTime(session.modifiedDate),
  };
}

function dateParam(date: Date | null): string | null {
  return date ? toIsoDate(date) : null;
}
