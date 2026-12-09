import {
  hourSlotsForShift,
  ProductionSessionDto,
  ProductionStage,
  SessionHourRow,
  StageNo,
} from '../../core/models/session.model';
import { defectKey } from '../session/defect-name.util';

export const HOUR_COUNT = 12;
export const TOP_DEFECT_LIMIT = 5;

/** 1 lỗi trong Top 5 của 1 công đoạn. */
export interface TopDefect {
  name: string;
  qty: number;
}

/** Số liệu chart của 1 cột SL (1 công đoạn) trên phiếu. */
export interface StageChartData {
  stageNo: StageNo;
  stage: ProductionStage;
  /** Chart theo giờ: 12 giá trị mỗi dãy. */
  hourlyPlan: number[];
  hourlyActual: number[];
  /** Chart tổng: thực tế lũy kế, KH lũy kế (các giờ đã nhập thực tế), KH ngày. */
  totalActual: number;
  totalPlanToDate: number;
  dailyPlan: number;
  topDefects: TopDefect[];
}

/**
 * Tính số liệu chart cho từng cột SL đã chọn công đoạn — cùng công thức với file Excel "DATA <line>":
 * <ul>
 *   <li>Thực tế giờ = SL giờ đó; giờ chưa nhập = 0.</li>
 *   <li>Kế hoạch giờ trên chart = KH giờ, nhưng chỉ tính những giờ đã nhập thực tế
 *       (Excel: IF(thực tế &gt; 0, KH, 0)) → giờ chưa tới không bị tính là "thiếu".</li>
 *   <li>Tổng: Thực tế = tổng thực tế; Kế hoạch = tổng KH của các giờ trên; KH ngày = KH ngày của cột.</li>
 *   <li>Top 5 lỗi: gộp tên lỗi không phân biệt hoa thường / dấu, cộng số lượng cả ca, lấy 5 lỗi nhiều nhất.</li>
 * </ul>
 * Khác Excel 1 chỗ: giờ nhập thực tế = 0 (máy dừng cả giờ) vẫn tính KH giờ đó,
 * vì giờ đó đã qua mà không làm ra hàng — Excel không phân biệt được ô trống với 0.
 */
export function buildStageCharts(session: ProductionSessionDto): StageChartData[] {
  const bySlot = new Map<number, SessionHourRow>();
  for (const hour of session.hours ?? []) {
    bySlot.set(hour.hourSlot, hour);
  }
  const stages = [session.stage1, session.stage2, session.stage3];
  const dailyPlans = [session.dailyPlan1, session.dailyPlan2, session.dailyPlan3];

  const result: StageChartData[] = [];
  for (const stageNo of [1, 2, 3] as const) {
    const stage = stages[stageNo - 1];
    if (!stage) {
      continue;
    }
    const hourlyPlan: number[] = [];
    const hourlyActual: number[] = [];
    for (let slot = 0; slot < HOUR_COUNT; slot++) {
      const hour = bySlot.get(slot);
      const actual = hour?.[`sl${stageNo}`] ?? null;
      const plan = hour?.[`plan${stageNo}`] ?? null;
      hourlyActual.push(actual ?? 0);
      hourlyPlan.push(actual !== null ? (plan ?? 0) : 0);
    }
    result.push({
      stageNo,
      stage,
      hourlyPlan,
      hourlyActual,
      totalActual: sum(hourlyActual),
      totalPlanToDate: sum(hourlyPlan),
      dailyPlan: dailyPlans[stageNo - 1] ?? 0,
      topDefects: topDefects(session.hours ?? [], stageNo),
    });
  }
  return result;
}

/** Top lỗi của 1 cột SL; nhãn = cách viết có tổng số lượng lớn nhất trong nhóm. */
export function topDefects(hours: SessionHourRow[], stageNo: StageNo, limit = TOP_DEFECT_LIMIT): TopDefect[] {
  const groups = new Map<string, { qty: number; spellings: Map<string, number> }>();
  for (const hour of hours) {
    for (const defect of hour.defects ?? []) {
      if (defect.stageNo !== stageNo || !defect.qty) {
        continue;
      }
      const key = defectKey(defect.name);
      if (!key) {
        continue;
      }
      const group = groups.get(key) ?? { qty: 0, spellings: new Map<string, number>() };
      group.qty += defect.qty;
      const spelling = defect.name.trim();
      group.spellings.set(spelling, (group.spellings.get(spelling) ?? 0) + defect.qty);
      groups.set(key, group);
    }
  }
  return [...groups.values()]
    .map((group) => ({ name: mostUsed(group.spellings), qty: group.qty }))
    .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'vi'))
    .slice(0, limit);
}

/** Nhãn trục giờ = giờ kết thúc của khung (giống mockup / Excel: 8:30, 9:30, …). */
export function hourAxisLabels(shift: ProductionSessionDto['shift']): string[] {
  return hourSlotsForShift(shift).map((label) => {
    const end = label.split('–')[1] ?? label;
    return end.replace(/^0(\d)/, '$1');
  });
}

/**
 * Trục số tròn cho tickAmount = 4: max chia hết cho 4 bước "đẹp" (1, 2, 5 × 10^n) để nhãn là số nguyên.
 * 0 → 4 (trục 0..4 khi chưa có dữ liệu).
 */
export function niceAxisMax(value: number, ticks = 4): number {
  if (!Number.isFinite(value) || value <= 0) {
    return ticks;
  }
  const rawStep = value / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((candidate) => candidate >= rawStep) ?? rawStep;
  return Math.max(ticks, Math.ceil(step) * ticks);
}

function sum(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}

function mostUsed(spellings: Map<string, number>): string {
  let best = '';
  let bestQty = -1;
  for (const [spelling, qty] of spellings) {
    if (qty > bestQty) {
      best = spelling;
      bestQty = qty;
    }
  }
  return best;
}
