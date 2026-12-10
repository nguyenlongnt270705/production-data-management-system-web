import { Component, input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

import { PRODUCTION_LINES, SHIFT_LABEL, STAFF_ROLES } from '../../../core/models/session.model';
import { AppDatePicker } from '../../../shared/components/date-picker/date-picker';
import { AppSelect, AppSelectOption } from '../../../shared/components/select/select';
import { AppInputNumber } from '../../../shared/components/input-number/input-number';

/**
 * Phần "1. Thông tin phiếu" dùng chung (tạo / sửa / chi tiết / phê duyệt):
 * Ngày, Ca, Line, Số lượng nhân sự, Sản phẩm, Lệnh, KH tổng lệnh, 5 vị trí nhân sự. Form disabled thì chỉ xem.
 */
@Component({
  selector: 'app-session-info-fields',
  imports: [ReactiveFormsModule, AppSelect, AppDatePicker, AppInputNumber],
  templateUrl: './session-info-fields.html',
})
export class SessionInfoFields {
  readonly form = input.required<FormGroup>();
  /** Option dropdown nhân sự ('id' → 'MÃ - Họ tên'): trang tạo lấy từ API, trang xem lấy từ DTO. */
  readonly staffOptions = input<AppSelectOption[]>([]);

  readonly staffRoles = STAFF_ROLES;

  readonly shiftOptions: AppSelectOption[] = [
    { value: 'DAY', label: SHIFT_LABEL.DAY },
    { value: 'NIGHT', label: SHIFT_LABEL.NIGHT },
  ];

  readonly lineOptions: AppSelectOption[] = PRODUCTION_LINES.map((line) => ({ value: line, label: line }));

  isInvalid(name: string): boolean {
    const control = this.form().get(name);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  /** Trống → requiredText; quá dài → báo giới hạn ký tự. */
  errorText(name: string, requiredText: string): string {
    const errors = this.form().get(name)?.errors;
    if (errors?.['maxlength']) {
      return `Tối đa ${errors['maxlength'].requiredLength} ký tự`;
    }
    return requiredText;
  }

}
