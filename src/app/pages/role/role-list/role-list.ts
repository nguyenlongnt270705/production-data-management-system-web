import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { RoleService } from '../../../core/services/role.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { RoleDto } from '../../../core/models/role.model';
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

type RoleListRow = Record<string, unknown> & {
  id: number;
  name: string;
  description: string;
  systemAdmin: string;
  systemAdminCode: boolean;
  createdBy: string;
  createdDate: string;
  modifiedBy: string;
  modifiedDate: string;
};

@Component({
  selector: 'app-role-list',
  imports: [AppHeader, AppSidebar, RouterLink, DataTable, InputText, FormsModule],
  templateUrl: './role-list.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class RoleList implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly loadingService = inject(LoadingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchName$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'name', header: 'Tên vai trò', sortable: true },
    { key: 'description', header: 'Mô tả' },
    { key: 'createdBy', header: 'Người tạo' },
    { key: 'createdDate', header: 'Ngày tạo', sortable: true },
    { key: 'modifiedBy', header: 'Người sửa' },
    { key: 'modifiedDate', header: 'Ngày sửa', sortable: true },
  ];

  readonly rows = signal<RoleListRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly sortField = signal('modifiedDate');
  readonly sortOrder = signal<'ASC' | 'DESC'>('DESC');
  readonly searchName = signal('');
  readonly selectionReset = signal(0);

  ngOnInit(): void {
    this.searchName$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadRoles();
      });

    this.loadRoles();
  }

  onSearchNameChange(value: string): void {
    this.searchName.set(value);
    this.searchName$.next(value);
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadRoles();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadRoles();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadRoles();
  }

  onRefresh(): void {
    this.loadRoles({ withGlobalLoading: true });
  }

  onDeleteSelected(ids: unknown[]): void {
    const roleIds = ids
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));
    if (roleIds.length === 0) {
      return;
    }
    if (!window.confirm(`Xóa ${roleIds.length} vai trò đã chọn?`)) {
      return;
    }
    this.roleService.deleteMany(roleIds).subscribe({
      next: () => {
        this.toast.success('Thành công', `Đã xóa ${roleIds.length} vai trò.`);
        this.selectionReset.update((value) => value + 1);
        this.loadRoles();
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
    void this.router.navigateByUrl(`/role/${id}`);
  }

  onEditRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    if (row['systemAdminCode'] === true || row['systemAdmin'] === 'Hệ thống') {
      this.toast.warning('Không thể sửa', 'Không thể chỉnh sửa vai trò quản trị hệ thống.');
      return;
    }
    void this.router.navigateByUrl(`/role/${id}/edit`);
  }

  onDeleteRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    const name = String(row['name'] ?? '');
    this.roleService.delete(id).subscribe({
      next: () => {
        this.toast.success('Thành công', name ? `Đã xóa vai trò ${name}.` : 'Đã xóa vai trò.');
        this.loadRoles();
      },
      error: (error: unknown) => {
        this.toast.error('Xóa thất bại', readErrorMessage(error));
      },
    });
  }

  private loadRoles(options?: { withGlobalLoading?: boolean }): void {
    const withGlobalLoading = options?.withGlobalLoading === true;
    if (withGlobalLoading) {
      this.loadingService.show();
    }

    this.roleService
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
          this.rows.set(response.data.map((role) => this.toRow(role)));
          this.total.set(response.total);
        },
        error: () => {
          this.rows.set([]);
          this.total.set(0);
        },
      });
  }

  private toRow(role: RoleDto): RoleListRow {
    return {
      id: role.id,
      name: role.name,
      description: role.description ?? '',
      systemAdmin: role.systemAdmin ? 'Hệ thống' : 'Tùy chỉnh',
      systemAdminCode: role.systemAdmin,
      createdBy: role.createdBy ?? '',
      createdDate: this.formatDateTime(role.createdDate),
      modifiedBy: role.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(role.modifiedDate),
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
