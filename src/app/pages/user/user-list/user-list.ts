import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { UserService } from '../../../core/services/user.service';
import { UserDto, UserStatus } from '../../../core/models/user.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { DataTable } from '../../../shared/components/data-table/data-table';
import {
  DataTableColumn,
  DataTablePageEvent,
  DataTableSortEvent,
} from '../../../shared/components/data-table/data-table.model';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { InputText } from '../../../shared/components/input-text/input-text';

type UserListRow = Record<string, unknown> & {
  id: number;
  userCode: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  address: string;
  dateOfBirth: string;
  status: UserStatus;
  roles: string;
};

type StatusFilter = 'ALL' | UserStatus;

@Component({
  selector: 'app-user-list',
  imports: [AppHeader, AppSidebar, RouterLink, DataTable, InputText, FormsModule],
  templateUrl: './user-list.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class UserList implements OnInit {
  private readonly userService = inject(UserService);
  private readonly loadingService = inject(LoadingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchName$ = new Subject<string>();

  readonly columns: DataTableColumn[] = [
    { key: 'userCode', header: 'Mã người dùng', sortable: true },
    { key: 'fullName', header: 'Họ tên' },
    { key: 'email', header: 'Email' },
    { key: 'phoneNumber', header: 'Số điện thoại' },
    { key: 'address', header: 'Địa chỉ' },
    { key: 'dateOfBirth', header: 'Ngày sinh' },
    { key: 'status', header: 'Trạng thái', statusPill: true },
    { key: 'roles', header: 'Vai trò' },
  ];

  readonly rows = signal<UserListRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly sortField = signal('userCode');
  readonly sortOrder = signal<'ASC' | 'DESC'>('ASC');

  readonly searchName = signal('');
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly roleFilter = signal<string>('');

  readonly roleOptions: { value: string; label: string }[] = [];

  ngOnInit(): void {
    this.searchName$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.page.set(1);
        this.loadUsers();
      });

    this.loadUsers();
  }

  onSearchNameChange(value: string): void {
    this.searchName.set(value);
    this.searchName$.next(value);
  }

  onSearchSubmit(): void {
    this.page.set(1);
    this.loadUsers();
  }

  onStatusFilterChange(value: string): void {
    this.statusFilter.set(value as StatusFilter);
    this.page.set(1);
    this.loadUsers();
  }

  onRoleFilterChange(value: string): void {
    this.roleFilter.set(value);
    this.page.set(1);
    this.loadUsers();
  }

  onPageChange(event: DataTablePageEvent): void {
    this.page.set(event.page);
    this.pageSize.set(event.size);
    this.loadUsers();
  }

  onSortChange(event: DataTableSortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    this.page.set(1);
    this.loadUsers();
  }

  onRefresh(): void {
    this.loadUsers({ withGlobalLoading: true });
  }

  onDeleteSelected(_ids: unknown[]): void {
    // Delete API chưa sẵn sàng — chỉ giữ UI.
  }

  onRowClick(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    void this.router.navigateByUrl(`/user/${id}`);
  }

  onEditRow(row: Record<string, unknown>): void {
    // Edit form sẽ làm sau — tạm mở detail.
    this.onRowClick(row);
  }

  onLockRow(row: Record<string, unknown>): void {
    const id = Number(row['id']);
    if (Number.isNaN(id)) {
      return;
    }
    const nextStatus: UserStatus = String(row['status']).toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.userService.changeStatus(id, { status: nextStatus }).subscribe({
      next: () => this.loadUsers(),
    });
  }

  private loadUsers(options?: { withGlobalLoading?: boolean }): void {
    const withGlobalLoading = options?.withGlobalLoading === true;
    if (withGlobalLoading) {
      this.loadingService.show();
    }

    const status = this.statusFilter();
    const roleIdRaw = this.roleFilter();
    const roleId = roleIdRaw ? Number(roleIdRaw) : null;

    this.userService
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
          fullName: this.searchName().trim() || null,
          status: status === 'ALL' ? null : status,
          roleId: roleId != null && !Number.isNaN(roleId) ? roleId : null,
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
          this.rows.set(response.data.map((user) => this.toRow(user)));
          this.total.set(response.total);
        },
        error: () => {
          this.rows.set([]);
          this.total.set(0);
        },
      });
  }

  private toRow(user: UserDto): UserListRow {
    return {
      id: user.id,
      userCode: user.userCode,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber ?? '',
      address: user.address ?? '',
      dateOfBirth: this.formatDate(user.dateOfBirth),
      status: user.status,
      roles: (user.roles ?? []).map((role) => role.name).join(', '),
    };
  }

  private formatDate(value: string | null): string {
    if (!value) {
      return '';
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) {
      return value;
    }
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
}
