import { Component, forwardRef, input, model, output, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Phím làm số không còn là số nguyên không âm (dấu thập phân, mũ, dấu). */
const BLOCKED_INT_KEYS = new Set(['.', ',', 'e', 'E', '+', '-']);

/**
 * Ô nhập số dùng chung. Dùng với reactive forms (formControlName) hoặc
 * độc lập qua [value] + (changed). Giá trị là number, ô trống → null.
 *
 * - variant `outline`: ô trắng có viền (form, header bảng, phân trang).
 * - variant `cell`: ô trong bảng nhập liệu, nền xám nhạt, không viền.
 * Chiều rộng đặt bằng class trên thẻ <app-input-number> (ô bên trong luôn w-full).
 */
@Component({
  selector: 'app-input-number',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AppInputNumber),
      multi: true,
    },
  ],
  templateUrl: './input-number.html',
  host: {
    class: 'block',
  },
})
export class AppInputNumber implements ControlValueAccessor {
  readonly variant = input<'outline' | 'cell'>('outline');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly align = input<'left' | 'center'>('center');
  /** Chỉ cho nhập số nguyên (chặn . , e + -). */
  readonly integer = input(true);
  readonly min = input<number | null>(0);
  readonly max = input<number | null>(null);
  readonly step = input(1);
  readonly placeholder = input('');
  readonly title = input('');
  readonly ariaLabel = input('');
  readonly invalid = input(false);
  readonly disabled = input(false);
  /** Class thêm cho ô input (vd. màu chữ). */
  readonly inputClass = input('');

  readonly value = model<number | null>(null);
  /** Phát khi người dùng chốt giá trị (sự kiện change: Enter / rời ô). */
  readonly changed = output<number | null>();

  readonly isDisabled = signal(false);

  private onChange: (value: number | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: number | string | null): void {
    this.value.set(toNumber(value));
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.integer() && BLOCKED_INT_KEYS.has(event.key)) {
      event.preventDefault();
    }
  }

  onInput(event: Event): void {
    const next = toNumber((event.target as HTMLInputElement).value);
    this.value.set(next);
    this.onChange(next);
  }

  onChangeEvent(): void {
    this.changed.emit(this.value());
  }

  markTouched(): void {
    this.onTouched();
  }
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
