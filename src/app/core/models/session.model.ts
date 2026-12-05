/**
 * Mùi.xlsx:
 * - Tab DATA (vd. DATA SMT6) = nguồn field kế hoạch / thực tế.
 * - Tab Liên kết = chart show (= home); không lấy field form từ đây.
 *
 * Persist DB chỉ khi Save cuối wizard → ACTIVE; bản ACTIVE cũ cùng line → INACTIVE.
 */
export type ProductionType = 'SMT' | 'PCBA' | 'ASM';
export type Shift = 'DAY' | 'NIGHT';
export type TemplateType = 'FIXED' | 'FREE';
export type SessionStatus = 'ACTIVE' | 'INACTIVE';

/** Map tab DATA Mùi: dailyPlan = “Kế hoạch”; hourlyPlans = “Kế hoạch giờ” × 12. */
export interface SessionProcessPlan {
  processName: string;
  dailyPlan: number;
  plannedHours: number;
  hourlyPlans: number[];
}

export interface ProductionSessionDto {
  id: number;
  productionType: ProductionType;
  lineCode: string;
  productionDate: string;
  shift: Shift;
  productName: string;
  orderCodeShort: string;
  orderCodeFull: string;
  orderStartDate: string;
  orderPlanTotal: number;
  templateType: TemplateType;
  status: SessionStatus;
  createdBy?: string | null;
  createdDate?: string | null;
  modifiedBy?: string | null;
  modifiedDate?: string | null;
  processes: SessionProcessPlan[];
}

export interface SearchSessionFilter {
  lineCode?: string | null;
  productName?: string | null;
  productionType?: ProductionType | null;
  status?: SessionStatus | null;
  productionDate?: string | null;
}

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Cũ',
};

export const SHIFT_LABEL: Record<Shift, string> = {
  DAY: 'Ca ngày',
  NIGHT: 'Ca đêm',
};

export const TEMPLATE_TYPE_LABEL: Record<TemplateType, string> = {
  FIXED: 'Cố định (in sẵn)',
  FREE: 'Tự do (cột trống)',
};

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

/** Các bước wizard tạo session (chưa ghi DB đến bước Save). */
export const SESSION_WIZARD_STEPS = [
  { key: 'plan', label: 'Thông tin & kế hoạch' },
  { key: 'ocr', label: 'Ảnh phiếu & OCR' },
  { key: 'check', label: 'Đối chiếu (maker check)' },
  { key: 'staff', label: 'Nhân sự' },
  { key: 'preview', label: 'Preview chart & Lưu' },
] as const;

export type SessionWizardStepKey = (typeof SESSION_WIZARD_STEPS)[number]['key'];
