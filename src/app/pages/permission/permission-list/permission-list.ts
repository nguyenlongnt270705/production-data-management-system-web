import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { PermissionService } from '../../../core/services/permission.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { PermissionDto } from '../../../core/models/role.model';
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

type PermissionListRow = Record<string, unknown> & {
  id: number;
  code: string;
  name: string;
  description: string;
  createdBy: string;
  createdDate: string;
  modifiedBy: string;
  modifiedDate: string;
};

@Component({
  selector: 'app-permission-list',
  imports: [AppHeader, AppSidebar, RouterLink, DataTable, InputText, FormsModule],
  templateUrl: './permission-list.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class PermissionList implements OnInit {
  private readonly permissionService = inject(PermissionService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchCode$ = new Subject<string>();
  private readonly searchName$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'code', header: 'Mã quyền', sortable: true },
    { key: 'name', header: 'Tên quyền', sortable: true },
    { key: 'description', header: 'Mô tả' },
    { key: 'createdBy', header: 'Người tạo' },
    { key: 'createdDate', header: 'Ngày tạo', sortable: true },
    { key: 'modifiedBy', header: 'Người sửa' },
    { key: 'modifiedDate', header: 'Ngày sửa', sortable: true },
  ];

  readonly rows = signal<PermissionListRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly sortField = signal('modifiedDate');
  readonly sortOrder = signal<'ASC' | 'DESC'>('DESC');
  readonly searchCode = signal('');
  readonly searchName = signal('');
  readonly selectionReset = signal(0);

  ngOnInit(): void {
    this.searchCode$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadPermissions();
      });
    this.searchName$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadPermissions();
      });

    this.loadPermissions();
  }

  onSearchCodeChange(value: string): void {
    this.searchCode.set(value);
    this.searchCode$.next(value);
  }

  onSearchNameChange(value: string): void {
    this.searchName.set(value);
    this.searchName$.next(value);
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadPermissions();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadPermissions();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadPermissions();
  }

  onRefresh(): void {
    this.loadPermissions({ withGlobalLoading: true });
  }

  onDeleteSelected(ids: unknown[]): void {
    const permissionIds = ids
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));
    if (permissionIds.length === 0) {
      return;
    }
    if (!window.confirm(`Xóa ${permissionIds.length} quyền đã chọn?`)) {
      return;
    }
    this.permissionService.deleteMany(permissionIds).subscribe({
      next: () => {
        this.toast.success('Thành công', `Đã xóa ${permissionIds.length} quyền.`);
        this.selectionReset.update((value) => value + 1);
        this.loadPermissions();
      },
      error: (error: unknown) => {
        this.toast.error('Xóa thất bại', readErrorMessage(error));
      },
    });
  }

  onRowClick(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    void this.router.navigateByUrl(`/permission/${id}`);
  }

  onEditRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    void this.router.navigateByUrl(`/permission/${id}/edit`);
  }

  onDeleteRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    const code = String(row['code'] ?? '');
    if (!window.confirm(code ? `Xóa quyền ${code}?` : 'Xóa quyền này?')) {
      return;
    }
    this.permissionService.delete(id).subscribe({
      next: () => {
        this.toast.success('Thành công', code ? `Đã xóa quyền ${code}.` : 'Đã xóa quyền.');
        this.loadPermissions();
      },
      error: (error: unknown) => {
        this.toast.error('Xóa thất bại', readErrorMessage(error));
      },
    });
  }

  private loadPermissions(options?: { withGlobalLoading?: boolean }): void {
    const withGlobalLoading = options?.withGlobalLoading === true;
    if (withGlobalLoading) {
      this.loadingService.show();
    }

    this.permissionService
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
          code: this.searchCode().trim() || null,
          name: this.searchName().trim() || null,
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

  private toRow(item: PermissionDto): PermissionListRow {
    return {
      id: item.id,
      code: item.code,
      name: item.name,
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
