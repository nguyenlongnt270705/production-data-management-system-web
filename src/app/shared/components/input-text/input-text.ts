import { Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-input-text',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => InputText),
      multi: true,
    },
  ],
  templateUrl: './input-text.html',
  host: {
    class: 'block w-full',
  },
})
export class InputText implements ControlValueAccessor {
  readonly type = input<'text' | 'password' | 'email'>('text');
  readonly placeholder = input('');
  readonly autocomplete = input('');
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly errorMessage = input('');

  readonly value = signal('');
  readonly isDisabled = signal(false);
  readonly showPassword = signal(false);

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  onInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.value.set(next);
    this.onChange(next);
  }

  markTouched(): void {
    this.onTouched();
  }

  togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }
}
