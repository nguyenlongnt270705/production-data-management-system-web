/**
 * Phiếu theo dõi sản lượng của 1 line trong 1 ngày + 1 ca: header + 12 hàng giờ.
 * 3 cột SL, mỗi cột gắn 1 công đoạn và có: KH ngày, KH giờ, SL thực tế, danh sách lỗi (tên + số lượng).
 * Persist DB sau khi checker duyệt → ACTIVE.
 */
export type Shift = 'DAY' | 'NIGHT';
export type SessionStatus = 'ACTIVE' | 'INACTIVE';

/** 3 line sản xuất của nhà máy. */
export const PRODUCTION_LINES = ['ASM', 'SMT', 'PCBA'] as const;
export type ProductionLine = (typeof PRODUCTION_LINES)[number];

/** Cột SL 1..3 của phiếu. */
export type StageNo = 1 | 2 | 3;

/** 1 lỗi của cột SL stageNo trong 1 giờ. */
export interface SessionDefect {
  stageNo: StageNo;
  name: string;
  qty: number;
}

export interface SessionHourRow {
  hourSlot: number;
  /** Kế hoạch giờ của cột SL 1..3. */
  plan1: number | null;
  plan2: number | null;
  plan3: number | null;
  sl1: number | null;
  sl2: number | null;
  sl3: number | null;
  /** Tổng lỗi của giờ ở cột SL 1..3; có ghi tên lỗi thì = tổng số lượng các tên lỗi. */
  defectQty1: number | null;
  defectQty2: number | null;
  defectQty3: number | null;
  issue: string | null;
  downtime: string | null;
  cause: string | null;
  correctiveAction: string | null;
  result: string | null;
  defects: SessionDefect[];
}

/** 5 vị trí nhân sự của phiên (chọn khi tạo, hiện ở khối ảnh màn chart). */
export type StaffRole = 'LEADER' | 'MATERIAL' | 'TECHNICIAN' | 'IPQC' | 'FOREMAN';

export const STAFF_ROLES: readonly { role: StaffRole; label: string; control: StaffControlName }[] = [
  { role: 'LEADER', label: 'Trưởng chuyền', control: 'leaderUserId' },
  { role: 'MATERIAL', label: 'Vật tư', control: 'materialUserId' },
  { role: 'TECHNICIAN', label: 'Kỹ thuật', control: 'technicianUserId' },
  { role: 'IPQC', label: 'IPQC', control: 'ipqcUserId' },
  { role: 'FOREMAN', label: 'Đốc công', control: 'foremanUserId' },
];

export type StaffControlName =
  | 'leaderUserId'
  | 'materialUserId'
  | 'technicianUserId'
  | 'ipqcUserId'
  | 'foremanUserId';

/** Nhân sự của phiên: thông tin user hiện tại (tên, SĐT, ảnh). */
export interface StaffMember {
  role: StaffRole;
  roleLabel: string;
  userId: number;
  userCode: string;
  fullName: string;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
}

/** Phiếu để chọn khi xuất file tiến độ; pendingApproval = đang có yêu cầu sửa chờ duyệt. */
export interface ExportCandidate {
  id: number;
  lineCode: ProductionLine;
  lineName: string;
  productName: string;
  orderCode: string;
  status: SessionStatus;
  pendingApproval: boolean;
}

/** 1 dòng trong dropdown chọn nhân sự. */
export interface StaffOption {
  id: number;
  userCode: string;
  fullName: string;
}

export interface ProductionSessionDto {
  id: number;
  lineCode: ProductionLine;
  productionDate: string;
  shift: Shift;
  lineName: string;
  productName: string;
  orderCode: string;
  /** Số công nhân trên chuyền (nhập đầu ca). */
  manPower: number;
  /** Kế hoạch tổng lệnh (phiếu cũ có thể null). */
  orderPlan: number | null;
  stage1?: ProductionStage | null;
  stage2?: ProductionStage | null;
  stage3?: ProductionStage | null;
  /** Kế hoạch ngày của cột SL 1..3. */
  dailyPlan1?: number | null;
  dailyPlan2?: number | null;
  dailyPlan3?: number | null;
  status: SessionStatus;
  /** Trưởng chuyền tạo phiếu. */
  makerBy?: string | null;
  /** Chốt ca (TC xác nhận): userCode, họ tên, email, thời điểm; null = chưa chốt. */
  tcConfirmedBy?: string | null;
  tcConfirmedName?: string | null;
  tcConfirmedEmail?: string | null;
  tcConfirmedDate?: string | null;
  /** ĐC xác nhận (đốc công được gán, sau chốt ca). */
  dcConfirmedBy?: string | null;
  dcConfirmedName?: string | null;
  dcConfirmedEmail?: string | null;
  dcConfirmedDate?: string | null;
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
  hours: SessionHourRow[];
  /** Nhân sự (chi tiết / chart; danh sách trả rỗng). */
  staff?: StaffMember[];
}

/** Body tạo phiên sản xuất (gửi yêu cầu phê duyệt). Ô trống = null; chỉ gửi giờ có dữ liệu. */
export interface CreateSessionRequest {
  productionDate: string;
  shift: Shift;
  lineCode: ProductionLine;
  lineName: string;
  productName: string;
  orderCode: string;
  manPower: number;
  orderPlan: number;
  stage1: ProductionStage | null;
  stage2: ProductionStage | null;
  stage3: ProductionStage | null;
  dailyPlan1: number | null;
  dailyPlan2: number | null;
  dailyPlan3: number | null;
  leaderUserId: number;
  materialUserId: number;
  technicianUserId: number;
  ipqcUserId: number;
  foremanUserId: number;
  hours: SessionHourRow[];
}

export interface SearchSessionFilter {
  lineCode?: ProductionLine | null;
  productName?: string | null;
  shift?: Shift | null;
  status?: SessionStatus | null;
  productionDate?: string | null;
  /** yyyy-MM-dd, lọc khoảng ngày sản xuất (gồm cả 2 đầu). */
  fromDate?: string | null;
  toDate?: string | null;
}

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  ACTIVE: 'Chưa chốt ca',
  INACTIVE: 'Đã chốt ca',
};

export const SHIFT_LABEL: Record<Shift, string> = {
  DAY: 'Ca ngày',
  NIGHT: 'Ca đêm',
};

/** 7 công đoạn chọn cho 3 cột SL của phiếu. */
export const PRODUCTION_STAGES = ['BOT', 'TOP', 'DIP', 'PCBA', 'ASM', 'PKG', 'TEST'] as const;
export type ProductionStage = (typeof PRODUCTION_STAGES)[number];

export const DAY_HOUR_SLOTS = [
  '07:30–08:30',
  '08:30–09:30',
  '09:30–10:30',
  '10:30–11:30',
  '11:30–12:30',
  '12:30–13:30',
  '13:30–14:30',
  '14:30–15:30',
  '15:30–16:30',
  '16:30–17:30',
  '17:30–18:30',
  '18:30–19:30',
] as const;

export const NIGHT_HOUR_SLOTS = [
  '19:30–20:30',
  '20:30–21:30',
  '21:30–22:30',
  '22:30–23:30',
  '23:30–00:30',
  '00:30–01:30',
  '01:30–02:30',
  '02:30–03:30',
  '03:30–04:30',
  '04:30–05:30',
  '05:30–06:30',
  '06:30–07:30',
] as const;

export function hourSlotsForShift(shift: Shift | null | undefined): readonly string[] {
  return shift === 'NIGHT' ? NIGHT_HOUR_SLOTS : DAY_HOUR_SLOTS;
}
