import { ProductionLine, ProductionStage, SessionHourRow, Shift, StaffMember } from './session.model';

/** Chỉ 3 trạng thái: chờ duyệt / từ chối / đã duyệt. */
export type ApprovalStatus = 'PENDING' | 'REJECTED' | 'APPROVED';

/** CREATE = tạo phiếu mới; UPDATE = sửa phiếu sessionId. */
export type ApprovalRequestType = 'CREATE' | 'UPDATE';

export const APPROVAL_REQUEST_TYPE_LABEL: Record<ApprovalRequestType, string> = {
  CREATE: 'Tạo mới',
  UPDATE: 'Sửa phiếu',
};

export interface ApprovalRequestDto {
  id: number;
  status: ApprovalStatus;
  requestType?: ApprovalRequestType;
  sessionId?: number | null;
  productionDate: string;
  shift: Shift;
  lineCode: ProductionLine;
  lineName: string;
  productName: string;
  orderCode: string;
  manPower: number;
  orderPlan: number | null;
  stage1?: ProductionStage | null;
  stage2?: ProductionStage | null;
  stage3?: ProductionStage | null;
  dailyPlan1?: number | null;
  dailyPlan2?: number | null;
  dailyPlan3?: number | null;
  hours: SessionHourRow[];
  /** Nhân sự (chi tiết). */
  staff?: StaffMember[];
  checkerUsername?: string | null;
  rejectReason?: string | null;
  previousRequestId?: number | null;
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
}

export interface SearchApprovalFilter {
  lineCode?: ProductionLine | null;
  productName?: string | null;
  status?: ApprovalStatus | null;
  productionDate?: string | null;
  /** yyyy-MM-dd, lọc khoảng ngày sản xuất (gồm cả 2 đầu). */
  fromDate?: string | null;
  toDate?: string | null;
}

export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, string> = {
  PENDING: 'Chờ duyệt',
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt',
};
