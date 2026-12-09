import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, catchError, interval, of, switchMap } from 'rxjs';

import {
  PRODUCTION_LINES,
  ProductionLine,
  ProductionSessionDto,
  SHIFT_LABEL,
  Shift,
} from '../../core/models/session.model';
import { AppStaffCarousel, StaffCard } from '../../shared/components/staff-carousel/staff-carousel';
import { RealtimeService } from '../../core/services/realtime.service';
import { SessionService } from '../../core/services/session.service';
import { CHART_COLORS, ChartSeriesItem } from '../../shared/charts/apex-defaults';
import { AppHeader } from '../../shared/components/app-header/app-header';
import { AppSidebar } from '../../shared/components/app-sidebar/app-sidebar';
import { BarChart } from '../../shared/components/bar-chart/bar-chart';
import { ColumnChart } from '../../shared/components/column-chart/column-chart';
import { AppDatePicker } from '../../shared/components/date-picker/date-picker';
import { AppSelect, AppSelectOption } from '../../shared/components/select/select';
import { toIsoDate } from '../session/session-form.util';
import { buildStageCharts, hourAxisLabels, niceAxisMax, StageChartData } from './session-chart.util';

/**
 * Dự phòng khi WebSocket mất kết nối: vẫn tự tải lại định kỳ.
 * Lần gọi API này cũng giữ access token luôn mới cho lần kết nối lại WebSocket.
 */
const REFRESH_MS = 60_000;

/** Ca ngày 07:30–19:30; ca đêm 19:30–07:30 (sau 0h vẫn thuộc ca đêm của ngày hôm trước). */
function currentShiftAndDate(now = new Date()): { shift: Shift; date: Date } {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  if (minutes >= 7 * 60 + 30 && minutes < 19 * 60 + 30) {
    return { shift: 'DAY', date };
  }
  if (minutes < 7 * 60 + 30) {
    date.setDate(date.getDate() - 1);
  }
  return { shift: 'NIGHT', date };
}

interface StageChartView extends StageChartData {
  volume: ChartSeriesItem[];
  volumeMax: number;
  hourly: ChartSeriesItem[];
  hourlyMax: number;
  defectCategories: string[];
  defectSeries: ChartSeriesItem[];
  defectMax: number;
}

@Component({
  selector: 'app-home',
  imports: [AppHeader, AppSidebar, BarChart, ColumnChart, AppSelect, AppDatePicker, FormsModule, AppStaffCarousel],
  templateUrl: './home.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class Home implements OnInit {
  private readonly sessionService = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly realtime = inject(RealtimeService);

  readonly lineOptions: AppSelectOption[] = PRODUCTION_LINES.map((line) => ({ value: line, label: line }));
  readonly shiftOptions: AppSelectOption[] = [
    { value: 'DAY', label: SHIFT_LABEL.DAY },
    { value: 'NIGHT', label: SHIFT_LABEL.NIGHT },
  ];

  readonly line = signal<ProductionLine>('ASM');
  readonly date = signal<Date>(currentShiftAndDate().date);
  readonly shift = signal<Shift>(currentShiftAndDate().shift);

  readonly session = signal<ProductionSessionDto | null>(null);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  /** Mỗi lần đổi line / ngày / ca hoặc tự tải lại; switchMap bỏ kết quả cũ nếu chọn đổi nhanh. */
  private readonly reload$ = new Subject<void>();

  readonly volumeCategories = [' '];
  readonly volumeColors = [CHART_COLORS.actual, CHART_COLORS.plan, CHART_COLORS.dailyPlan];
  readonly hourColors = [CHART_COLORS.plan, CHART_COLORS.actual];
  readonly errorColors = [CHART_COLORS.error];

  readonly hourCategories = computed(() => hourAxisLabels(this.shift()));

  readonly dateLabel = computed(() => {
    const d = this.date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  });

  readonly stageCharts = computed<StageChartView[]>(() => {
    const session = this.session();
    if (!session) {
      return [];
    }
    return buildStageCharts(session).map((data) => ({
      ...data,
      volume: [
        { name: 'Thực tế', data: [data.totalActual] },
        { name: 'Kế hoạch', data: [data.totalPlanToDate] },
        { name: 'Kế hoạch ngày', data: [data.dailyPlan] },
      ],
      volumeMax: niceAxisMax(Math.max(data.totalActual, data.totalPlanToDate, data.dailyPlan)),
      hourly: [
        { name: 'Kế hoạch', data: data.hourlyPlan },
        { name: 'Thực tế', data: data.hourlyActual },
      ],
      hourlyMax: niceAxisMax(Math.max(...data.hourlyPlan, ...data.hourlyActual)),
      defectCategories: data.topDefects.map((defect) => defect.name),
      defectSeries: [{ name: 'Số lỗi', data: data.topDefects.map((defect) => defect.qty) }],
      defectMax: niceAxisMax(Math.max(0, ...data.topDefects.map((defect) => defect.qty))),
    }));
  });

  /** Số hàng chart = số cột SL đã chọn công đoạn (1..3). */
  readonly rowTemplate = computed(() => `repeat(${Math.max(this.stageCharts().length, 1)}, minmax(0, 1fr))`);

  /** Nhân sự của phiếu (chọn khi tạo phiên). Nhiều hơn 4 người thì khối tự trượt. */
  readonly staffCards = computed<StaffCard[]>(() =>
    (this.session()?.staff ?? []).map((member) => ({
      role: member.roleLabel,
      name: member.fullName,
      phone: member.phoneNumber ?? null,
      photoUrl: member.avatarUrl ?? null,
    })),
  );

  ngOnInit(): void {
    // Màn đầu line mở /home?line=SMT → luôn hiện đúng line đó.
    const line = this.route.snapshot.queryParamMap.get('line')?.toUpperCase();
    if (line && (PRODUCTION_LINES as readonly string[]).includes(line)) {
      this.line.set(line as ProductionLine);
    }
    this.reload$
      .pipe(
        // Lỗi (đã được interceptor báo) → undefined: giữ số liệu đang hiện, stream không bị đứt.
        switchMap(() =>
          this.sessionService
            .dashboard(this.line(), toIsoDate(this.date()), this.shift())
            .pipe(catchError(() => of(undefined))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((session) => {
        if (session !== undefined) {
          this.session.set(session);
        }
        this.loading.set(false);
        this.loaded.set(true);
      });
    this.load();
    // Phiếu đang xem vừa đổi (duyệt, khóa / mở khóa…) → tải lại ngay, không chờ chu kỳ.
    this.realtime.sessionChanges$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((change) => {
      if (
        change.lineCode === this.line() &&
        change.shift === this.shift() &&
        change.productionDate === toIsoDate(this.date())
      ) {
        this.load(true);
      }
    });
    interval(REFRESH_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load(true));
  }

  onLineChange(value: string): void {
    if (!value || value === this.line()) {
      return;
    }
    this.line.set(value as ProductionLine);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { line: value },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.load();
  }

  onShiftChange(value: string): void {
    if (!value || value === this.shift()) {
      return;
    }
    this.shift.set(value as Shift);
    this.load();
  }

  onDateChange(value: Date | null): void {
    // Bấm "Xoá" trên lịch: màn chart luôn cần 1 ngày → quay về ngày của ca hiện tại
    // (Date mới để ô nhập được ghi lại, kể cả khi trùng ngày đang xem).
    this.date.set(value ?? currentShiftAndDate().date);
    this.load();
  }

  /** silent: lần tự tải lại → không nháy trạng thái "đang tải". */
  load(silent = false): void {
    if (!silent) {
      // Đổi line / ngày / ca: xóa số liệu cũ để không hiện nhầm phiếu của lựa chọn trước.
      this.session.set(null);
      this.loading.set(true);
    }
    this.reload$.next();
  }
}
