import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { ApiRuleService } from '../../../core/services/api-rule.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { ApiRuleDto } from '../../../core/models/api-rule.model';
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

type ApiRuleListRow = Record<string, unknown> & {
  id: number;
  httpMethod: string;
  pathPattern: string;
  permissionCode: string;
  locked: string;
  lockedFlag: boolean;
  description: string;
  createdBy: string;
  createdDate: string;
  modifiedBy: string;
  modifiedDate: string;
};

@Component({
  selector: 'app-api-rule-list',
  imports: [AppHeader, AppSidebar, RouterLink, DataTable, InputText, FormsModule],
  templateUrl: './api-rule-list.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class ApiRuleList implements OnInit {
  private readonly apiRuleService = inject(ApiRuleService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchPath$ = new Subject<string>();
  private readonly searchPermission$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'httpMethod', header: 'Method', sortable: true },
    { key: 'pathPattern', header: 'Path', sortable: true },
    { key: 'permissionCode', header: 'Permission' },
    { key: 'locked', header: 'Khóa' },
    { key: 'description', header: 'Mô tả' },
    { key: 'createdBy', header: 'Người tạo' },
    { key: 'createdDate', header: 'Ngày tạo', sortable: true },
    { key: 'modifiedBy', header: 'Người sửa' },
    { key: 'modifiedDate', header: 'Ngày sửa', sortable: true },
  ];

  readonly rows = signal<ApiRuleListRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly sortField = signal('modifiedDate');
  readonly sortOrder = signal<'ASC' | 'DESC'>('DESC');
  readonly searchMethod = signal('');
  readonly searchPath = signal('');
  readonly searchPermission = signal('');
  readonly lockedFilter = signal<'' | 'true' | 'false'>('');
  readonly selectionReset = signal(0);
  readonly selectedIds = signal<number[]>([]);

  ngOnInit(): void {
    this.searchPath$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadRules();
      });
    this.searchPermission$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadRules();
      });

    this.loadRules();
  }

  onSearchMethodChange(value: string): void {
    this.searchMethod.set(value);
    this.page.set(1);
    this.loadRules();
  }

  onSearchPathChange(value: string): void {
    this.searchPath.set(value);
    this.searchPath$.next(value);
  }

  onSearchPermissionChange(value: string): void {
    this.searchPermission.set(value);
    this.searchPermission$.next(value);
  }

  onLockedFilterChange(value: string): void {
    this.lockedFilter.set(value as '' | 'true' | 'false');
    this.page.set(1);
    this.loadRules();
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadRules();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadRules();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadRules();
  }

  onRefresh(): void {
    this.loadRules({ withGlobalLoading: true });
  }

  onSelectionChange(ids: unknown[]): void {
    this.selectedIds.set(
      ids.map((id) => Number(id)).filter((id) => !Number.isNaN(id)),
    );
  }

  onRowClick(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    void this.router.navigateByUrl(`/api-rule/${id}`);
  }

  onEditRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    if (row['lockedFlag'] === true) {
      this.toast.warning('Không thể sửa', 'Quy tắc đã bị khóa.');
      return;
    }
    void this.router.navigateByUrl(`/api-rule/${id}/edit`);
  }

  onDeleteRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    if (row['lockedFlag'] === true) {
      this.toast.warning('Không thể xóa', 'Quy tắc đã bị khóa.');
      return;
    }
    const path = String(row['pathPattern'] ?? '');
    if (!window.confirm(path ? `Xóa cấu hình ${path}?` : 'Xóa cấu hình này?')) {
      return;
    }
    this.apiRuleService.delete(id).subscribe({
      next: () => {
        this.toast.success('Thành công', 'Đã xóa cấu hình API.');
        this.loadRules();
      },
      error: (error: unknown) => {
        this.toast.error('Xóa thất bại', readErrorMessage(error));
      },
    });
  }

  onDeleteSelected(ids: unknown[]): void {
    const ruleIds = ids
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));
    if (ruleIds.length === 0) {
      return;
    }
    const lockedSelected = this.rows().some(
      (row) => ruleIds.includes(row.id) && row.lockedFlag,
    );
    if (lockedSelected) {
      this.toast.warning('Không thể xóa', 'Danh sách chọn có quy tắc đã khóa.');
      return;
    }
    if (!window.confirm(`Xóa ${ruleIds.length} cấu hình đã chọn?`)) {
      return;
    }
    this.apiRuleService.deleteMany(ruleIds).subscribe({
      next: () => {
        this.toast.success('Thành công', `Đã xóa ${ruleIds.length} cấu hình.`);
        this.selectionReset.update((value) => value + 1);
        this.loadRules();
      },
      error: (error: unknown) => {
        this.toast.error('Xóa thất bại', readErrorMessage(error));
      },
    });
  }

  private loadRules(options?: { withGlobalLoading?: boolean }): void {
    const withGlobalLoading = options?.withGlobalLoading === true;
    if (withGlobalLoading) {
      this.loadingService.show();
    }

    const locked = this.lockedFilter();

    this.apiRuleService
      .search({
        pagination: {
          page: this.page(),
          size: this.pageSize(),
        },
        sort: {
          field: this.sortField(),
          order: this.sortOrder(),
        },
        filter: {
          httpMethod: this.searchMethod().trim() || null,
          pathPattern: this.searchPath().trim() || null,
          permissionCode: this.searchPermission().trim() || null,
          locked: locked === '' ? null : locked === 'true',
        },
      })
      .pipe(
        finalize(() => {
          if (withGlobalLoading) {
            this.loadingService.hide();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          this.rows.set(response.data.map((item) => this.toRow(item)));
          this.total.set(response.total);
        },
        error: () => {
          this.rows.set([]);
          this.total.set(0);
        },
      });
  }

  private toRow(item: ApiRuleDto): ApiRuleListRow {
    return {
      id: item.id,
      httpMethod: item.httpMethod,
      pathPattern: item.pathPattern,
      permissionCode: item.permissionCode,
      locked: item.locked ? 'Có' : 'Không',
      lockedFlag: !!item.locked,
      description: item.description ?? '',
      createdBy: item.createdBy ?? '',
      createdDate: this.formatDateTime(item.createdDate),
      modifiedBy: item.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(item.modifiedDate),
    };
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
