import { Component, inject, input, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';

import { PRODUCTION_STAGES, ProductionStage, StageNo } from '../../../core/models/session.model';
import { AppInputNumber } from '../../../shared/components/input-number/input-number';
import { AppSelect, AppSelectOption } from '../../../shared/components/select/select';
import { DragScrollDirective } from '../../../shared/directives/drag-scroll.directive';
import {
  createDefectGroup,
  defectsArray,
  hourRow,
  hourSlotLabels,
  hoursArray,
  STAGE_NOS,
} from '../session-form.util';

/** Lũy kế tổng của 1 cột số trong bảng giờ. */
interface TotalCell {
  label: string;
  value: number;
  tone: 'actual' | 'defect';
}

/** Bề rộng ô tên lỗi: mặc định = ô giờ phía trên (KH + Thực tế + Lỗi + nút +), tối đa khi kéo dãn. */
const DEFECT_WIDTH_DEFAULT = 252;
const DEFECT_WIDTH_MAX = 720;

let nextTableId = 0;

/**
 * Phần "2. Sản lượng theo giờ" của phiếu: thanh lũy kế tổng + bảng 12 khung giờ.
 * Mỗi cột SL: công đoạn + KH ngày (tiêu đề); mỗi giờ: KH giờ, thực tế, số lỗi (gõ tay hoặc = tổng các tên lỗi).
 * KH ngày và KH giờ đều nhập tay, không tự chia.
 * Nhận form tạo từ {@link createSessionForm}; form disabled thì chỉ xem.
 */
@Component({
  selector: 'app-session-hours-table',
  imports: [ReactiveFormsModule, DragScrollDirective, AppSelect, AppInputNumber],
  templateUrl: './session-hours-table.html',
})
export class SessionHoursTable {
  private readonly fb = inject(FormBuilder);

  readonly form = input.required<FormGroup>();
  /** Tên lỗi line đã từng nhập → gợi ý khi gõ, để cùng 1 lỗi được viết giống nhau. */
  readonly defectSuggestions = input<string[]>([]);

  readonly slColIndexes = STAGE_NOS;
  readonly stages = PRODUCTION_STAGES;
  readonly datalistId = `defect-names-${nextTableId++}`;

  get hours(): FormArray {
    return hoursArray(this.form());
  }

  get readonly(): boolean {
    return this.form().disabled;
  }

  slotLabel(index: number): string {
    return hourSlotLabels(this.form())[index] ?? '';
  }

  stageName(col: StageNo): string {
    return `stage${col}`;
  }

  dailyPlanName(col: StageNo): string {
    return `dailyPlan${col}`;
  }

  planName(col: StageNo): string {
    return `plan${col}`;
  }

  slValueName(col: StageNo): string {
    return `sl${col}`;
  }

  defectQtyName(col: StageNo): string {
    return `defectQty${col}`;
  }

  defectsName(col: StageNo): string {
    return `defects${col}`;
  }

  stageOf(col: StageNo): ProductionStage | null {
    // app-select trả '' khi chọn "Chọn" → coi như chưa chọn.
    return (this.form().get(this.stageName(col))?.value as ProductionStage | '' | null) || null;
  }

  /** Công đoạn đã chọn ở cột SL khác → không cho chọn trùng. */
  isStageTaken(stage: ProductionStage, col: StageNo): boolean {
    return this.slColIndexes.some((other) => other !== col && this.stageOf(other) === stage);
  }

  /** Danh sách công đoạn cho cột SL; công đoạn đã chọn ở cột khác bị khóa. */
  stageOptions(col: StageNo): AppSelectOption[] {
    return [
      { value: '', label: 'Chọn' },
      ...this.stages.map((stage) => ({
        value: stage,
        label: stage,
        disabled: this.isStageTaken(stage, col),
      })),
    ];
  }

  defects(index: number, col: StageNo): FormArray {
    return defectsArray(this.form(), index, col);
  }

  /** Giờ này, cột này đã ghi tên lỗi (để tô nút mở danh sách). */
  hasNamedDefects(index: number, col: StageNo): boolean {
    return this.defects(index, col).length > 0;
  }

  namedDefectCount(index: number): number {
    return this.slColIndexes.reduce((acc, col) => acc + this.defects(index, col).length, 0);
  }

  hasDefects(index: number): boolean {
    return this.slColIndexes.some((col) => this.defects(index, col).length > 0);
  }

  /** Dòng lỗi đỏ hiện khi giờ đó có ít nhất 1 tên lỗi. */
  isExpanded(index: number): boolean {
    return this.hasDefects(index);
  }

  /** Nút + cạnh ô Lỗi: thêm 1 dòng tên lỗi (cần chọn công đoạn trước). */
  addDefect(index: number, col: StageNo): void {
    if (this.readonly || !this.stageOf(col)) {
      return;
    }
    this.defects(index, col).push(createDefectGroup(this.fb));
  }

  removeDefect(index: number, col: StageNo, defectIndex: number): void {
    this.defects(index, col).removeAt(defectIndex);
  }

  /** Lũy kế tổng: thực tế và lỗi của từng cột SL (tính lại mỗi lần nhập). */
  get totals(): TotalCell[] {
    const rows = this.hours.getRawValue() as Record<string, unknown>[];
    const sum = (values: unknown[]) =>
      values.reduce<number>((acc, value) => {
        const n = value === null || value === '' ? NaN : Number(value);
        return Number.isFinite(n) ? acc + n : acc;
      }, 0);
    return this.slColIndexes.flatMap((col) => {
      const name = this.stageOf(col) ?? String(col);
      return [
        {
          label: `SL ${name}`,
          value: sum(rows.map((row) => row[this.slValueName(col)])),
          tone: 'actual' as const,
        },
        {
          label: `Lỗi ${name}`,
          value: sum(rows.map((row) => row[this.defectQtyName(col)])),
          tone: 'defect' as const,
        },
      ];
    });
  }

  isCellInvalid(index: number, controlName: string): boolean {
    const control = hourRow(this.form(), index).get(controlName);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  isHeaderInvalid(controlName: string): boolean {
    const control = this.form().get(controlName);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  isDefectInvalid(index: number, col: StageNo, defectIndex: number, field: 'name' | 'qty'): boolean {
    const control = this.defects(index, col).at(defectIndex).get(field);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  /** Bề rộng ô tên lỗi theo từng cột SL (kéo mép phải ở hàng lỗi để nới, áp cho cả cột). */
  private readonly defectWidths = signal<Partial<Record<StageNo, number>>>({});
  private resize: { pointerId: number; startX: number; startWidth: number } | null = null;

  defectWidth(col: StageNo): number {
    return this.defectWidths()[col] ?? DEFECT_WIDTH_DEFAULT;
  }

  onDefectResizeStart(event: PointerEvent, col: StageNo): void {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.resize = { pointerId: event.pointerId, startX: event.clientX, startWidth: this.defectWidth(col) };
  }

  onDefectResizeMove(event: PointerEvent, col: StageNo): void {
    if (this.resize?.pointerId !== event.pointerId) {
      return;
    }
    const next = this.resize.startWidth + event.clientX - this.resize.startX;
    const width = Math.round(Math.min(Math.max(next, DEFECT_WIDTH_DEFAULT), DEFECT_WIDTH_MAX));
    this.defectWidths.update((widths) => ({ ...widths, [col]: width }));
  }

  onDefectResizeEnd(event: PointerEvent): void {
    if (this.resize?.pointerId === event.pointerId) {
      this.resize = null;
    }
  }

  resetDefectWidth(col: StageNo): void {
    this.defectWidths.update((widths) => ({ ...widths, [col]: DEFECT_WIDTH_DEFAULT }));
  }
}
