import { Component, computed, effect, input, output, signal } from '@angular/core';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideRefreshCw,
} from '@lucide/angular';

import {
  DataTableColumn,
  DataTablePageEvent,
  DataTableSortEvent,
} from './data-table.model';

@Component({
  selector: 'app-data-table',
  imports: [LucideChevronLeft, LucideChevronRight, LucideRefreshCw],
  templateUrl: './data-table.html',
  host: {
    class: 'flex min-h-0 flex-1 flex-col',
    // chặn HTML title tooltip native
    '[attr.title]': 'null',
  },
})
export class DataTable {
  /** Tránh tên `title` — trùng HTML title attribute gây tooltip native khi hover. */
  readonly tableTitle = input.required<string>();
  readonly columns = input.required<DataTableColumn[]>();
  readonly rows = input.required<Record<string, unknown>[]>();
  readonly rowIdKey = input<string>('id');
  readonly statusKey = input<string>('status');
  readonly total = input<number>(0);
  readonly page = input<number>(1);
  readonly pageSize = input<number>(10);
  readonly pageSizeOptions = input<number[]>([10, 20, 50, 100]);
  readonly showActionColumn = input<boolean>(true);
  /** `lock` = Sửa + Khóa/Mở khóa (user); `delete` = Sửa + Xóa (role). */
  readonly rowActions = input<'lock' | 'delete'>('lock');
  readonly sortField = input<string | null>(null);
  readonly sortOrder = input<'ASC' | 'DESC'>('ASC');
  /** Tăng giá trị để xóa selection (sau xóa hàng loạt). */
  readonly selectionReset = input(0);

  readonly selectionChange = output<unknown[]>();
  readonly pageChange = output<DataTablePageEvent>();
  readonly sortChange = output<DataTableSortEvent>();
  readonly deleteSelected = output<unknown[]>();
  readonly rowClick = output<Record<string, unknown>>();
  readonly editRow = output<Record<string, unknown>>();
  readonly lockRow = output<Record<string, unknown>>();
  readonly resetPasswordRow = output<Record<string, unknown>>();
  readonly deleteRow = output<Record<string, unknown>>();
  readonly refresh = output<void>();

  readonly selectedIds = signal<Set<unknown>>(new Set());
  readonly columnVisibility = signal<Record<string, boolean>>({});
  readonly columnPickerOpen = signal(false);
  readonly openActionRowId = signal<unknown | null>(null);
  readonly gotoPageInput = signal('1');

  readonly visibleColumns = computed(() =>
    this.columns().filter((column) => this.columnVisibility()[column.key] !== false),
  );

  readonly selectedCount = computed(() => this.selectedIds().size);

  readonly totalPages = computed(() => {
    const size = Math.max(this.pageSize(), 1);
    return Math.max(1, Math.ceil(this.total() / size));
  });

  readonly rangeLabel = computed(() => {
    const total = this.total();
    if (total === 0) {
      return 'Hiển thị 0 - 0 / 0';
    }
    const size = this.pageSize();
    const page = this.page();
    const start = (page - 1) * size + 1;
    const end = Math.min(page * size, total);
    return `Hiển thị ${start} - ${end} / ${total}`;
  });

  readonly allVisibleSelected = computed(() => {
    const rows = this.rows();
    if (rows.length === 0) {
      return false;
    }
    const key = this.rowIdKey();
    const selected = this.selectedIds();
    return rows.every((row) => selected.has(row[key]));
  });

  constructor() {
    effect(() => {
      const next: Record<string, boolean> = {};
      for (const column of this.columns()) {
        next[column.key] = column.visible ?? true;
      }
      this.columnVisibility.set(next);
    });

    effect(() => {
      this.gotoPageInput.set(String(this.page()));
    });

    effect(() => {
      this.selectionReset();
      this.selectedIds.set(new Set());
    });
  }

  cellValue(row: Record<string, unknown>, key: string): string {
    const value = row[key];
    if (value == null || value === '') {
      return '—';
    }
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    return String(value);
  }

  isActiveStatus(row: Record<string, unknown>): boolean {
    return String(row[this.statusKey()] ?? '').toUpperCase() === 'ACTIVE';
  }

  rowId(row: Record<string, unknown>): unknown {
    return row[this.rowIdKey()];
  }

  isSelected(row: Record<string, unknown>): boolean {
    return this.selectedIds().has(this.rowId(row));
  }

  toggleRow(row: Record<string, unknown>, checked: boolean): void {
    const id = this.rowId(row);
    this.selectedIds.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
    this.emitSelection();
  }

  toggleAllVisible(checked: boolean): void {
    const key = this.rowIdKey();
    this.selectedIds.update((current) => {
      const next = new Set(current);
      for (const row of this.rows()) {
        const id = row[key];
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
    this.emitSelection();
  }

  toggleColumnPicker(event: MouseEvent): void {
    event.stopPropagation();
    this.openActionRowId.set(null);
    this.columnPickerOpen.update((open) => !open);
  }

  toggleActionMenu(event: MouseEvent, row: Record<string, unknown>): void {
    event.stopPropagation();
    this.columnPickerOpen.set(false);
    const id = this.rowId(row);
    this.openActionRowId.update((current) => (current === id ? null : id));
  }

  closeMenus(): void {
    this.columnPickerOpen.set(false);
    this.openActionRowId.set(null);
  }

  setColumnVisible(key: string, visible: boolean): void {
    const column = this.columns().find((item) => item.key === key);
    if (column?.hideable === false) {
      return;
    }
    this.columnVisibility.update((current) => ({ ...current, [key]: visible }));
  }

  onDeleteSelected(): void {
    this.deleteSelected.emit([...this.selectedIds()]);
  }

  onRowClick(row: Record<string, unknown>): void {
    this.closeMenus();
    this.rowClick.emit(row);
  }

  onEditRow(row: Record<string, unknown>): void {
    this.openActionRowId.set(null);
    this.editRow.emit(row);
  }

  onLockRow(row: Record<string, unknown>): void {
    this.openActionRowId.set(null);
    this.lockRow.emit(row);
  }

  onResetPasswordRow(row: Record<string, unknown>): void {
    this.openActionRowId.set(null);
    this.resetPasswordRow.emit(row);
  }

  onDeleteRow(row: Record<string, unknown>): void {
    this.openActionRowId.set(null);
    this.deleteRow.emit(row);
  }

  onRefresh(): void {
    this.refresh.emit();
  }

  onSort(column: DataTableColumn): void {
    if (!column.sortable) {
      return;
    }
    const field = column.sortField ?? column.key;
    const currentField = this.sortField();
    const nextOrder: 'ASC' | 'DESC' =
      currentField === field && this.sortOrder() === 'ASC' ? 'DESC' : 'ASC';
    this.sortChange.emit({ field, order: nextOrder });
  }

  onSortStt(): void {
    const field = 'id';
    const nextOrder: 'ASC' | 'DESC' =
      this.sortField() === field && this.sortOrder() === 'ASC' ? 'DESC' : 'ASC';
    this.sortChange.emit({ field, order: nextOrder });
  }

  sortIcon(field: string): string {
    if (this.sortField() !== field) {
      return 'assets/icons/chevron-down.svg';
    }
    return this.sortOrder() === 'ASC'
      ? 'assets/icons/chevron-up.svg'
      : 'assets/icons/chevron-down.svg';
  }

  isSorted(field: string): boolean {
    return this.sortField() === field;
  }

  prevPage(): void {
    if (this.page() <= 1) {
      return;
    }
    this.emitPage(this.page() - 1, this.pageSize());
  }

  nextPage(): void {
    if (this.page() >= this.totalPages()) {
      return;
    }
    this.emitPage(this.page() + 1, this.pageSize());
  }

  onGotoPage(raw: string): void {
    this.gotoPageInput.set(raw);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      return;
    }
    const page = Math.min(Math.max(parsed, 1), this.totalPages());
    this.emitPage(page, this.pageSize());
  }

  onPageSizeChange(raw: string): void {
    const size = Number.parseInt(raw, 10);
    if (Number.isNaN(size) || size <= 0) {
      return;
    }
    this.emitPage(1, size);
  }

  stt(index: number): number {
    return (this.page() - 1) * this.pageSize() + index + 1;
  }

  private emitPage(page: number, size: number): void {
    this.pageChange.emit({ page, size });
  }

  private emitSelection(): void {
    this.selectionChange.emit([...this.selectedIds()]);
  }
}
