import { Component, computed, input, output } from '@angular/core';

import { ProductionSessionDto } from '../../../core/models/session.model';
import { formatDateTime } from '../session-form.util';

/**
 * Phần "3. Xác nhận cuối ca" dùng chung (tạo / sửa / chi tiết / phê duyệt).
 * TC: nút "Chốt ca" → sau khi chốt hiện họ tên, email, thời điểm chốt.
 * ĐC: chưa làm (sẽ là nút "ĐC xác nhận" tương tự).
 * session = null khi phiếu chưa thành phiên (đang tạo / chờ duyệt) → chưa chốt được.
 */
@Component({
  selector: 'app-session-sign-off',
  templateUrl: './session-sign-off.html',
})
export class SessionSignOff {
  readonly session = input<ProductionSessionDto | null>(null);
  /** Người xem có quyền SESSION_CLOSE và phiên đang ACTIVE. */
  readonly canClose = input(false);
  /** Người xem là đốc công được gán, có quyền SESSION_FOREMAN_CONFIRM, phiên đã chốt, ĐC chưa xác nhận. */
  readonly canForemanConfirm = input(false);
  readonly busy = input(false);

  readonly closeShift = output<void>();
  readonly foremanConfirm = output<void>();

  readonly tc = computed(() => {
    const s = this.session();
    if (!s?.tcConfirmedBy) {
      return null;
    }
    return {
      name: s.tcConfirmedName || s.tcConfirmedBy,
      email: s.tcConfirmedEmail ?? '',
      date: formatDateTime(s.tcConfirmedDate),
    };
  });

  readonly dc = computed(() => {
    const s = this.session();
    if (!s?.dcConfirmedBy) {
      return null;
    }
    return {
      name: s.dcConfirmedName || s.dcConfirmedBy,
      email: s.dcConfirmedEmail ?? '',
      date: formatDateTime(s.dcConfirmedDate),
    };
  });

  /** Đốc công được gán (từ danh sách nhân sự) để ghi chú ai sẽ xác nhận. */
  readonly foremanName = computed(
    () => this.session()?.staff?.find((member) => member.role === 'FOREMAN')?.fullName ?? null,
  );
}
