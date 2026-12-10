import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import {
  ExportCandidate,
  PRODUCTION_LINES,
  ProductionLine,
  SESSION_STATUS_LABEL,
  SHIFT_LABEL,
  Shift,
} from '../../../core/models/session.model';
import { SessionService } from '../../../core/services/session.service';
import { AppDatePicker } from '../../../shared/components/date-picker/date-picker';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { AppSelect, AppSelectOption } from '../../../shared/components/select/select';
import { startOfToday, toIsoDate } from '../session-form.util';

/** 1 dòng trong popup: 1 line của ngày + ca đã chọn. */
interface LineChoice {
  line: ProductionLine;
  candidate: ExportCandidate | null;
  /** Lý do không chọn được (chưa có phiếu / đang chờ duyệt sửa); null = chọn được. */
  blocked: string | null;
}

/**
 * Popup xuất file "Theo dõi tiến độ SX": chọn ngày + ca, rồi bắt buộc tick đủ 3 phiếu của 3 line.
 * Phiếu đang có yêu cầu sửa chờ duyệt thì chưa chọn được (data entry duyệt xong mới xuất).
 */
@Component({
  selector: 'app-session-export-dialog',
  imports: [FormsModule, AppDatePicker, AppSelect],
  templateUrl: './session-export-dialog.html',
})
export class SessionExportDialog {
  private readonly sessionService = inject(SessionService);
  private readonly toast = inject(ToastService);

  readonly closed = output<void>();

  readonly shiftOptions: AppSelectOption[] = [
    { value: 'DAY', label: SHIFT_LABEL.DAY },
    { value: 'NIGHT', label: SHIFT_LABEL.NIGHT },
  ];
  readonly statusLabel = SESSION_STATUS_LABEL;

  date: Date | null = startOfToday();
  shift: Shift = 'DAY';

  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly choices = signal<LineChoice[]>([]);
  readonly selected = signal<ReadonlySet<number>>(new Set());

  readonly canExport = computed(
    () => !this.exporting() && this.choices().length > 0 && this.choices().every((c) => c.candidate && this.selected().has(c.candidate.id) && !c.blocked),
  );

  constructor() {
    this.load();
  }

  load(): void {
    if (!this.date) {
      this.choices.set([]);
      return;
    }
    this.loading.set(true);
    this.selected.set(new Set());
    this.sessionService
      .exportCandidates(toIsoDate(this.date), this.shift)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (items) => {
          this.choices.set(
            PRODUCTION_LINES.map((line) => {
              const candidate = items.find((item) => item.lineCode === line) ?? null;
              const blocked = !candidate
                ? 'Chưa có phiếu'
                : candidate.pendingApproval
                  ? 'Đang chờ duyệt sửa'
                  : null;
              return { line, candidate, blocked };
            }),
          );
        },
        error: () => this.choices.set([]),
      });
  }

  toggle(choice: LineChoice): void {
    if (!choice.candidate || choice.blocked) {
      return;
    }
    const id = choice.candidate.id;
    const next = new Set(this.selected());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.selected.set(next);
  }

  close(): void {
    if (!this.exporting()) {
      this.closed.emit();
    }
  }

  export(): void {
    if (!this.canExport()) {
      return;
    }
    this.exporting.set(true);
    this.sessionService
      .exportProgress([...this.selected()])
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (response) => {
          const name = fileNameFrom(response.headers.get('Content-Disposition')) ?? 'Theo dõi tiến độ SX.xlsx';
          download(response.body, name);
          this.toast.success('Đã xuất file', name);
          this.closed.emit();
        },
        error: (error: unknown) => void this.showError(error),
      });
  }

  /** Lỗi của request blob: body cũng là blob → đọc ra JSON để lấy message. */
  private async showError(error: unknown): Promise<void> {
    let message = readErrorMessage(error);
    if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
      try {
        const body = JSON.parse(await error.error.text()) as { message?: string };
        message = body.message || message;
      } catch {
        // giữ message mặc định
      }
    }
    this.toast.error('Xuất file thất bại', message);
    this.load();
  }
}

function fileNameFrom(header: string | null): string | null {
  if (!header) {
    return null;
  }
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) {
    return decodeURIComponent(encoded[1]);
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : null;
}

function download(blob: Blob | null, name: string): void {
  if (!blob) {
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
