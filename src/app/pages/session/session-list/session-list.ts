import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import {
  ProductionType,
  SESSION_STATUS_LABEL,
  SessionStatus,
  SHIFT_LABEL,
} from '../../../core/models/session.model';
import { SessionService } from '../../../core/services/session.service';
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
import { formatDateTime } from '../session-form.util';

type SessionListRow = Record<string, unknown> & {
  id: number;
  lineCode: string;
  productName: string;
  productionType: string;
  productionDate: string;
  shift: string;
  status: string;
  statusCode: SessionStatus;
  createdBy: string;
  createdDate: string;
  modifiedDate: string;
};

@Component({
  selector: 'app-session-list',
  imports: [AppHeader, AppSidebar, RouterLink, DataTable, InputText, FormsModule],
  templateUrl: './session-list.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class SessionList implements OnInit {
  private readonly sessionService = inject(SessionService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchLine$ = new Subject<string>();
  private readonly searchProduct$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'lineCode', header: 'Line', sortable: true },
    { key: 'productName', header: 'Sản phẩm', sortable: true },
    { key: 'productionType', header: 'Loại SX' },
    { key: 'productionDate', header: 'Ngày SX', sortable: true },
    { key: 'shift', header: 'Ca' },
    { key: 'status', header: 'Trạng thái' },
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
  readonly searchProduct = signal('');
  readonly searchType = signal<ProductionType | ''>('');
  readonly searchStatus = signal<SessionStatus | ''>('');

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

  onRowClick(_row: Record<string, unknown>): void {
    // Chi tiết session tạm tắt (chỉ còn API search).
  }

  onEditRow(_row: Record<string, unknown>): void {
    this.toast.warning('Chưa hỗ trợ', 'Sửa phiên sẽ làm lại khi gắn wizard Save.');
  }

  onDeleteRow(_row: Record<string, unknown>): void {
    this.toast.warning('Chưa hỗ trợ', 'Xóa phiên sản xuất sẽ làm ở giai đoạn sau.');
  }

  onDeleteSelected(_ids: unknown[]): void {
    this.toast.warning('Chưa hỗ trợ', 'Xóa phiên sản xuất sẽ làm ở giai đoạn sau.');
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
          lineCode: this.searchLine().trim() || null,
          productName: this.searchProduct().trim() || null,
          productionType: this.searchType() || null,
          status: this.searchStatus() || null,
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
            (response.data ?? []).map((session) => ({
              id: session.id,
              lineCode: session.lineCode,
              productName: session.productName,
              productionType: session.productionType,
              productionDate: session.productionDate,
              shift: SHIFT_LABEL[session.shift] ?? session.shift,
              status: SESSION_STATUS_LABEL[session.status] ?? session.status,
              statusCode: session.status,
              createdBy: session.createdBy ?? '',
              createdDate: formatDateTime(session.createdDate),
              modifiedDate: formatDateTime(session.modifiedDate),
            })),
          );
          this.total.set(response.total ?? 0);
        },
        error: (error: unknown) => {
          this.toast.error('Tải danh sách thất bại', readErrorMessage(error));
        },
      });
  }
}
