import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { DatePicker } from 'primeng/datepicker';

@Component({
  selector: 'app-date-picker',
  imports: [DatePicker, FormsModule],
  templateUrl: './date-picker.html',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AppDatePicker),
      multi: true,
    },
  ],
  host: {
    class: 'block w-full',
  },
})
export class AppDatePicker implements ControlValueAccessor, AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly placeholder = input('dd/mm/yyyy');
  readonly maxDate = input<Date | null>(null);
  readonly minDate = input<Date | null>(null);
  readonly showIcon = input(true);
  readonly invalid = input(false);

  readonly value = signal<Date | null>(null);
  readonly isDisabled = signal(false);

  private onChange: (value: Date | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private inputEl: HTMLInputElement | null = null;
  private readonly onNativeInput = (event: Event) => this.applySlashMask(event);

  ngAfterViewInit(): void {
    this.inputEl = this.host.nativeElement.querySelector('input');
    this.inputEl?.addEventListener('input', this.onNativeInput);
    this.inputEl?.addEventListener('blur', () => this.onTouched());
  }

  ngOnDestroy(): void {
    this.inputEl?.removeEventListener('input', this.onNativeInput);
  }

  writeValue(value: Date | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: Date | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  onModelChange(value: Date | null): void {
    this.value.set(value);
    this.onChange(value);
  }

  onCalendarIconClick(event: Event, clickCallBack: (event: Event) => void): void {
    if (this.isDisabled()) {
      return;
    }
    clickCallBack(event);
  }

  /** Nhập 2 số ngày → `/`, 2 số tháng → `/`, rồi năm. */
  private applySlashMask(event: Event): void {
    const input = event.target as HTMLInputElement;
    const selectionStart = input.selectionStart ?? 0;
    const prev = input.value;
    const digits = prev.replace(/\D/g, '').slice(0, 8);

    let formatted = digits;
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }

    // Đủ 2 hoặc 4 số thì thêm `/` để gõ tiếp (trừ khi đang xóa).
    const deleting = (event as InputEvent).inputType?.startsWith('delete') === true;
    if (!deleting && (digits.length === 2 || digits.length === 4)) {
      formatted += '/';
    }

    if (formatted === prev) {
      return;
    }

    input.value = formatted;
    const delta = formatted.length - prev.length;
    const nextPos = Math.max(0, selectionStart + delta);
    input.setSelectionRange(nextPos, nextPos);
  }
}
