export type DataTableColumn = {
  key: string;
  header: string;
  /** When false, column cannot be hidden via column picker. Default true. */
  hideable?: boolean;
  /** Initial visibility. Default true. */
  visible?: boolean;
  align?: 'left' | 'center' | 'right';
  widthClass?: string;
  sortable?: boolean;
  /** Backend / sort field when different from key (e.g. STT -> id). */
  sortField?: string;
  /** Render as status pill. */
  statusPill?: boolean;
};

export type DataTablePageEvent = {
  page: number;
  size: number;
};

export type DataTableSortEvent = {
  field: string;
  order: 'ASC' | 'DESC';
};
