import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import {
  CreateSessionRequest,
  hourSlotsForShift,
  ProductionLine,
  ProductionSessionDto,
  ProductionStage,
  SessionDefect,
  SessionHourRow,
  Shift,
  STAFF_ROLES,
  StaffControlName,
  StaffMember,
  StageNo,
} from '../../core/models/session.model';
import { AppSelectOption } from '../../shared/components/select/select';
import { cleanDefectName, defectKey } from './defect-name.util';

export const HOUR_SLOT_COUNT = 12;
export const STAGE_NOS: readonly StageNo[] = [1, 2, 3];

/** Số nguyên ≥ 0 (để trống hợp lệ). */
export function nonNegativeIntegerValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return Number.isInteger(Number(value)) && Number(value) >= 0 ? null : { nonNegativeInteger: true };
}

/** Số nguyên ≥ 1 (để trống hợp lệ; bắt buộc thì thêm Validators.required). */
export function positiveIntegerValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return Number.isInteger(Number(value)) && Number(value) >= 1 ? null : { positiveInteger: true };
}

/** 1 lỗi: tên gõ tay + số lượng ≥ 1 (cả 2 bắt buộc). */
export function createDefectGroup(fb: FormBuilder, name = '', qty: number | null = null): FormGroup {
  return fb.group({
    name: fb.nonNullable.control(name, [Validators.required, Validators.maxLength(150)]),
    qty: fb.control<number | null>(qty, [Validators.required, positiveIntegerValidator]),
  });
}

/**
 * Một khung giờ: mỗi cột SL có KH giờ + thực tế + số lỗi (kèm danh sách tên lỗi, tùy chọn); kèm các cột ghi chú.
 * Số lỗi gõ tay, độc lập với danh sách tên lỗi; tên lỗi chỉ là phần chi tiết (tổng tên lỗi ≤ số lỗi).
 */
export function createSessionHourGroup(fb: FormBuilder): FormGroup {
  return fb.group({
    plan1: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    plan2: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    plan3: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    sl1: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    sl2: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    sl3: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    defectQty1: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    defectQty2: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    defectQty3: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    defects1: fb.array<FormGroup>([]),
    defects2: fb.array<FormGroup>([]),
    defects3: fb.array<FormGroup>([]),
    issue: fb.nonNullable.control('', [Validators.maxLength(500)]),
    downtime: fb.nonNullable.control('', [Validators.maxLength(200)]),
    cause: fb.nonNullable.control('', [Validators.maxLength(500)]),
    correctiveAction: fb.nonNullable.control('', [Validators.maxLength(500)]),
    result: fb.nonNullable.control('', [Validators.maxLength(300)]),
  });
}

/** Form phiếu sản xuất (1 kiểu duy nhất): header + công đoạn / KH ngày 3 cột SL + 12 khung giờ. */
export function createSessionForm(fb: FormBuilder): FormGroup {
  return fb.group({
    productionDate: fb.control<Date | null>(startOfToday(), [Validators.required]),
    shift: fb.nonNullable.control<Shift>('DAY', [Validators.required]),
    lineCode: fb.control<ProductionLine | null>(null, [Validators.required]),
    lineName: fb.nonNullable.control('', [Validators.required, Validators.maxLength(100)]),
    productName: fb.nonNullable.control('', [Validators.required, Validators.maxLength(150)]),
    orderCode: fb.nonNullable.control('', [Validators.required, Validators.maxLength(50)]),
    manPower: fb.control<number | null>(null, [
      Validators.required,
      positiveIntegerValidator,
      Validators.max(9999),
    ]),
    orderPlan: fb.control<number | null>(null, [Validators.required, positiveIntegerValidator]),
    stage1: fb.control<ProductionStage | null>(null),
    stage2: fb.control<ProductionStage | null>(null),
    stage3: fb.control<ProductionStage | null>(null),
    dailyPlan1: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    dailyPlan2: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    dailyPlan3: fb.control<number | null>(null, [nonNegativeIntegerValidator]),
    // Nhân sự: id user (string vì app-select làm việc với string), cả 5 vị trí bắt buộc.
    leaderUserId: fb.nonNullable.control('', [Validators.required]),
    materialUserId: fb.nonNullable.control('', [Validators.required]),
    technicianUserId: fb.nonNullable.control('', [Validators.required]),
    ipqcUserId: fb.nonNullable.control('', [Validators.required]),
    foremanUserId: fb.nonNullable.control('', [Validators.required]),
    hours: fb.array(Array.from({ length: HOUR_SLOT_COUNT }, () => createSessionHourGroup(fb))),
  });
}

export function hoursArray(form: FormGroup): FormArray {
  return form.get('hours') as FormArray;
}

export function hourRow(form: FormGroup, index: number): FormGroup {
  return hoursArray(form).at(index) as FormGroup;
}

export function defectsArray(form: FormGroup, index: number, col: StageNo): FormArray {
  return hourRow(form, index).get(`defects${col}`) as FormArray;
}

export function hourSlotLabels(form: FormGroup): readonly string[] {
  return hourSlotsForShift(form.get('shift')?.value as Shift);
}

export function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

export function formatDateTime(value: string | null | undefined): string {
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

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Nguồn prefill phiếu (session đã duyệt hoặc snapshot yêu cầu phê duyệt). */
export type SessionFormSource = Pick<
  ProductionSessionDto,
  | 'productionDate'
  | 'shift'
  | 'lineCode'
  | 'lineName'
  | 'productName'
  | 'orderCode'
  | 'manPower'
  | 'orderPlan'
  | 'stage1'
  | 'stage2'
  | 'stage3'
  | 'dailyPlan1'
  | 'dailyPlan2'
  | 'dailyPlan3'
  | 'hours'
  | 'staff'
>;

/** Giá trị 5 ô nhân sự từ danh sách staff của DTO (id dạng string cho app-select). */
function staffFormValue(staff: StaffMember[] | undefined): Partial<Record<StaffControlName, string>> {
  const value: Partial<Record<StaffControlName, string>> = {};
  for (const item of STAFF_ROLES) {
    const member = staff?.find((m) => m.role === item.role);
    value[item.control] = member ? String(member.userId) : '';
  }
  return value;
}

/** Nhãn 1 user trong dropdown: "MÃ - Họ tên". */
export function staffOptionLabel(userCode: string, fullName: string): string {
  return `${userCode} - ${fullName}`;
}

/** Option dropdown nhân sự lấy từ chính DTO (trang chỉ xem không cần gọi API danh sách user). */
export function staffOptionsFromDto(staff: StaffMember[] | undefined): AppSelectOption[] {
  const seen = new Set<number>();
  const options: AppSelectOption[] = [];
  for (const member of staff ?? []) {
    if (!seen.has(member.userId)) {
      seen.add(member.userId);
      options.push({ value: String(member.userId), label: staffOptionLabel(member.userCode, member.fullName) });
    }
  }
  return options;
}

/** Prefill form phiếu từ DTO (chi tiết / sửa / phê duyệt). */
export function patchSessionFormFromDto(form: FormGroup, dto: SessionFormSource, fb: FormBuilder): void {
  form.patchValue(
    {
      productionDate: parseIsoDate(dto.productionDate),
      shift: dto.shift,
      lineCode: dto.lineCode,
      lineName: dto.lineName ?? '',
      productName: dto.productName,
      orderCode: dto.orderCode,
      manPower: dto.manPower ?? null,
      orderPlan: dto.orderPlan ?? null,
      stage1: dto.stage1 ?? null,
      stage2: dto.stage2 ?? null,
      stage3: dto.stage3 ?? null,
      dailyPlan1: dto.dailyPlan1 ?? null,
      dailyPlan2: dto.dailyPlan2 ?? null,
      dailyPlan3: dto.dailyPlan3 ?? null,
      ...staffFormValue(dto.staff),
    },
    { emitEvent: false },
  );

  const hours = hoursArray(form);
  const bySlot = new Map<number, SessionHourRow>();
  for (const hour of dto.hours ?? []) {
    bySlot.set(hour.hourSlot, hour);
  }
  const disabled = form.disabled;
  for (let i = 0; i < hours.length; i++) {
    const hour = bySlot.get(i);
    if (!hour) {
      continue;
    }
    hours.at(i).patchValue(
      {
        plan1: hour.plan1,
        plan2: hour.plan2,
        plan3: hour.plan3,
        sl1: hour.sl1,
        sl2: hour.sl2,
        sl3: hour.sl3,
        defectQty1: hour.defectQty1 ?? null,
        defectQty2: hour.defectQty2 ?? null,
        defectQty3: hour.defectQty3 ?? null,
        issue: hour.issue ?? '',
        downtime: hour.downtime ?? '',
        cause: hour.cause ?? '',
        correctiveAction: hour.correctiveAction ?? '',
        result: hour.result ?? '',
      },
      { emitEvent: false },
    );
    for (const col of STAGE_NOS) {
      const array = defectsArray(form, i, col);
      array.clear({ emitEvent: false });
      for (const defect of (hour.defects ?? []).filter((d) => d.stageNo === col)) {
        const group = createDefectGroup(fb, defect.name, defect.qty);
        if (disabled) {
          group.disable({ emitEvent: false });
        }
        array.push(group, { emitEvent: false });
      }
    }
  }
}

const toNumber = (value: unknown): number | null =>
  value === null || value === undefined || value === '' ? null : Number(value);
const toText = (value: unknown): string | null => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text ? text : null;
};
/** app-select để giá trị rỗng '' khi chọn "Chọn" → gửi null. */
const toStage = (value: unknown): ProductionStage | null => (value ? (value as ProductionStage) : null);

function toDefects(raw: Record<string, unknown>): SessionDefect[] {
  return STAGE_NOS.flatMap((col) =>
    ((raw[`defects${col}`] as { name: string; qty: unknown }[]) ?? []).map((defect) => ({
      stageNo: col,
      name: cleanDefectName(String(defect.name ?? '')),
      qty: Number(defect.qty),
    })),
  );
}

function toHourRow(raw: Record<string, unknown>, hourSlot: number): SessionHourRow {
  const defects = toDefects(raw);
  const defectQty = (col: StageNo): number | null => toNumber(raw[`defectQty${col}`]);
  return {
    hourSlot,
    plan1: toNumber(raw['plan1']),
    plan2: toNumber(raw['plan2']),
    plan3: toNumber(raw['plan3']),
    sl1: toNumber(raw['sl1']),
    sl2: toNumber(raw['sl2']),
    sl3: toNumber(raw['sl3']),
    defectQty1: defectQty(1),
    defectQty2: defectQty(2),
    defectQty3: defectQty(3),
    issue: toText(raw['issue']),
    downtime: toText(raw['downtime']),
    cause: toText(raw['cause']),
    correctiveAction: toText(raw['correctiveAction']),
    result: toText(raw['result']),
    defects,
  };
}

/** Giờ có dữ liệu (KH giờ, thực tế, lỗi hoặc ghi chú) → gửi lên. */
function hourHasData(row: SessionHourRow): boolean {
  return (
    [row.plan1, row.plan2, row.plan3, row.sl1, row.sl2, row.sl3, row.defectQty1, row.defectQty2, row.defectQty3].some(
      (value) => value !== null,
    ) ||
    row.defects.length > 0 ||
    [row.issue, row.downtime, row.cause, row.correctiveAction, row.result].some((text) => text !== null)
  );
}

/** Body gửi BE: chỉ các giờ có dữ liệu, ô trống = null. */
export function buildCreateSessionRequest(form: FormGroup): CreateSessionRequest {
  const raw = form.getRawValue();
  const hours = (raw.hours as Record<string, unknown>[])
    .map((hour, index) => toHourRow(hour, index))
    .filter(hourHasData);
  return {
    productionDate: toIsoDate(raw.productionDate as Date),
    shift: raw.shift as Shift,
    lineCode: raw.lineCode as ProductionLine,
    lineName: String(raw.lineName).trim(),
    productName: String(raw.productName).trim(),
    orderCode: String(raw.orderCode).trim(),
    manPower: Number(raw.manPower),
    orderPlan: Number(raw.orderPlan),
    stage1: toStage(raw.stage1),
    stage2: toStage(raw.stage2),
    stage3: toStage(raw.stage3),
    dailyPlan1: toNumber(raw.dailyPlan1),
    dailyPlan2: toNumber(raw.dailyPlan2),
    dailyPlan3: toNumber(raw.dailyPlan3),
    leaderUserId: Number(raw.leaderUserId),
    materialUserId: Number(raw.materialUserId),
    technicianUserId: Number(raw.technicianUserId),
    ipqcUserId: Number(raw.ipqcUserId),
    foremanUserId: Number(raw.foremanUserId),
    hours,
  };
}

/**
 * Kiểm tra nghiệp vụ trước khi gửi (BE kiểm tra lại y hệt).
 * Trả về thông báo lỗi đầu tiên, hoặc null nếu hợp lệ.
 */
export function sheetError(request: CreateSessionRequest): string | null {
  if (!request.hours.some(hourHasData)) {
    return 'Cần nhập dữ liệu cho ít nhất 1 khung giờ.';
  }
  const stages = [request.stage1, request.stage2, request.stage3];
  const dailyPlans = [request.dailyPlan1, request.dailyPlan2, request.dailyPlan3];
  const hasActual = (col: StageNo) => request.hours.some((hour) => hour[`sl${col}`] !== null);
  const hasOther = (col: StageNo) =>
    dailyPlans[col - 1] !== null ||
    request.hours.some(
      (hour) =>
        hour[`plan${col}`] !== null ||
        hour[`defectQty${col}`] !== null ||
        hour.defects.some((d) => d.stageNo === col),
    );

  const missingStage = STAGE_NOS.filter((col) => !stages[col - 1] && (hasActual(col) || hasOther(col)));
  if (missingStage.length > 0) {
    return `Cột SL ${missingStage.join(', ')} đã có số liệu (KH / SL / lỗi) nhưng chưa chọn công đoạn.`;
  }
  const noActual = STAGE_NOS.filter((col) => stages[col - 1] && !hasActual(col)).map((col) => stages[col - 1]);
  if (noActual.length > 0) {
    return `Cột SL ${noActual.join(', ')} đã chọn công đoạn nhưng chưa nhập số thực tế nào.`;
  }
  const noPlan = STAGE_NOS.filter((col) => stages[col - 1] && dailyPlans[col - 1] === null).map(
    (col) => stages[col - 1],
  );
  if (noPlan.length > 0) {
    return `Cột SL ${noPlan.join(', ')} chưa nhập kế hoạch ngày.`;
  }
  for (const hour of request.hours) {
    for (const col of STAGE_NOS) {
      const named = hour.defects.filter((d) => d.stageNo === col);
      if (named.length === 0) {
        continue;
      }
      const namedTotal = named.reduce((acc, d) => acc + d.qty, 0);
      const total = hour[`defectQty${col}`];
      if (total === null || namedTotal > total) {
        return `Khung giờ ${hourSlotsForShift(request.shift)[hour.hourSlot]}, cột SL ${stages[col - 1] ?? col}: tổng số lượng các tên lỗi (${namedTotal}) lớn hơn số lỗi của giờ (${total ?? 'trống'}).`;
      }
    }
    const seen = new Set<string>();
    for (const defect of hour.defects) {
      const key = `${defect.stageNo}:${defectKey(defect.name)}`;
      if (seen.has(key)) {
        return `Khung giờ ${hourSlotsForShift(request.shift)[hour.hourSlot]}, cột SL ${stages[defect.stageNo - 1] ?? defect.stageNo}: lỗi "${defect.name}" bị nhập trùng.`;
      }
      seen.add(key);
    }
  }
  return null;
}
