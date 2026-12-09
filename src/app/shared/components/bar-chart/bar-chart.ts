import { Component, computed, input } from '@angular/core';
import {
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexGrid,
  ApexLegend,
  ApexPlotOptions,
  ApexStates,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
  ChartComponent,
} from 'ng-apexcharts';

import { ChartSeriesItem, DEFAULT_CHART_COLORS, escapeHtml } from '../../charts/apex-defaults';

@Component({
  selector: 'app-bar-chart',
  imports: [ChartComponent],
  templateUrl: './bar-chart.html',
  host: {
    class: 'flex h-full min-h-0 w-full flex-col',
    // chặn HTML title tooltip native
    '[attr.title]': 'null',
  },
})
export class BarChart {
  /** Tránh tên `title` — trùng HTML title attribute gây tooltip native khi hover. */
  readonly chartTitle = input('');
  readonly categories = input<string[]>([]);
  readonly series = input<ChartSeriesItem[]>([]);
  readonly colors = input<string[]>([...DEFAULT_CHART_COLORS]);
  readonly height = input<number | string>('100%');
  readonly showLegend = input(false);
  readonly xMax = input<number | undefined>(undefined);
  readonly distributed = input(false);
  /** Value scale along the bottom (0, 1000, …) for horizontal bars. */
  readonly showXAxisLabels = input(true);
  /** Category labels on the left. */
  readonly showYAxisLabels = input(true);
  readonly titleSide = input(false);
  /** Độ rộng tối đa nhãn bên trái (px); tên lỗi dài cần rộng hơn mặc định. */
  readonly yLabelMaxWidth = input(72);

  readonly chart = computed<ApexChart>(() => ({
    type: 'bar',
    height: this.height(),
    width: '100%',
    // Đồng bộ với column-chart để trục X hai cột thẳng hàng
    parentHeightOffset: this.showXAxisLabels() ? 16 : 0,
    toolbar: { show: false },
    animations: { enabled: false },
    fontFamily: 'Inter, Segoe UI, sans-serif',
    redrawOnParentResize: true,
    redrawOnWindowResize: true,
    selection: { enabled: false },
    zoom: { enabled: false },
    accessibility: {
      enabled: true,
      keyboard: {
        enabled: false,
        navigation: { enabled: false },
      },
    },
    events: {
      mounted: (chart) => {
        const root = (chart as { el?: HTMLElement }).el;
        if (!root) return;
        root.setAttribute('tabindex', '-1');
        root.querySelectorAll<HTMLElement>('[tabindex]').forEach((node) => {
          node.setAttribute('tabindex', '-1');
        });
        const clearDomFocus = () => {
          const active = document.activeElement;
          if (active instanceof HTMLElement && root.contains(active)) {
            active.blur();
          }
        };
        window.addEventListener('blur', clearDomFocus);
        document.addEventListener('visibilitychange', clearDomFocus);
      },
      dataPointSelection: (_e, chart) => {
        const ctx = chart as { w?: { globals?: { selectedDataPoints?: unknown[] } } };
        if (ctx.w?.globals) {
          ctx.w.globals.selectedDataPoints = [];
        }
      },
      click: (e) => {
        (e.target as HTMLElement | null)?.blur?.();
      },
    },
  }));

  readonly states: ApexStates = {
    hover: { filter: { type: 'lighten', value: 0.08 } },
    active: {
      allowMultipleDataPointsSelection: false,
      filter: { type: 'none', value: 0 },
    },
  };

  readonly plotOptions = computed<ApexPlotOptions>(() => ({
    bar: {
      horizontal: true,
      barHeight: this.distributed() ? '55%' : '65%',
      borderRadius: 2,
      distributed: this.distributed(),
    },
  }));

  readonly dataLabels: ApexDataLabels = { enabled: false };

  readonly legend = computed<ApexLegend>(() => ({
    show: this.showLegend(),
    position: 'bottom',
    fontSize: '10px',
  }));

  readonly grid = computed<ApexGrid>(() => ({
    borderColor: '#E5E7EB',
    strokeDashArray: 3,
    xaxis: { lines: { show: true } },
    yaxis: { lines: { show: false } },
    padding: {
      top: 0,
      right: 8,
      bottom: this.showXAxisLabels() ? 16 : 0,
      left: this.showYAxisLabels() ? 0 : 4,
    },
  }));

  /**
   * Horizontal bar: xaxis still owns the numeric scale (0..max) drawn at the bottom.
   * categories sit on the left via y-axis conversion.
   */
  readonly xaxis = computed<ApexXAxis>(() => ({
    categories: this.categories(),
    min: 0,
    max: this.xMax(),
    tickAmount: 4,
    labels: {
      show: this.showXAxisLabels(),
      hideOverlappingLabels: false,
      showDuplicates: true,
      trim: false,
      maxHeight: 40,
      offsetY: 0,
      style: {
        colors: '#39465F',
        fontSize: '10px',
        fontWeight: 500,
      },
      formatter: (val: string) => {
        const n = Number(val);
        return Number.isFinite(n) ? String(Math.round(n)) : val;
      },
    },
    axisBorder: { show: this.showXAxisLabels() },
    axisTicks: { show: this.showXAxisLabels() },
    tooltip: { enabled: false },
    crosshairs: { show: false },
  }));

  readonly yaxis = computed<ApexYAxis>(() => ({
    labels: {
      show: this.showYAxisLabels(),
      maxWidth: this.yLabelMaxWidth(),
      style: {
        colors: '#39465F',
        fontSize: '10px',
      },
    },
    crosshairs: { show: false },
  }));

  readonly tooltip = computed<ApexTooltip>(() => ({
    enabled: true,
    shared: false,
    intersect: true,
    followCursor: true,
    arrow: false,
    fillSeriesColor: false,
    theme: 'light',
    style: { fontSize: '12px' },
    marker: { show: true },
    fixed: { enabled: false },
    custom: ({ series, seriesIndex, dataPointIndex, w }) => {
      const names = w.globals.seriesNames as string[];
      const colors = w.globals.colors as string[];

      if (this.distributed()) {
        const val = (series as number[][])[seriesIndex]?.[dataPointIndex] ?? 0;
        if (!val) {
          return '<div class="apexcharts-tooltip-hidden"></div>';
        }
        const label =
          w.globals.labels?.[dataPointIndex]
          ?? w.globals.categoryLabels?.[dataPointIndex]
          ?? names[seriesIndex]
          ?? '';
        return `
          <div style="padding:8px 10px;background:#fff;border:1px solid #e5e7eb;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.12);color:#111827;font-size:12px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="width:8px;height:8px;border-radius:50%;background:${colors[dataPointIndex] ?? colors[0]};flex-shrink:0;"></span>
              <span>${escapeHtml(label)}: <strong>${Math.round(val)}</strong></span>
            </div>
          </div>`;
      }

      const values = (series as number[][]).map((s) => s[dataPointIndex] ?? 0);
      if (values.every((v) => v === 0)) {
        return '<div class="apexcharts-tooltip-hidden"></div>';
      }

      const category =
        w.globals.labels?.[dataPointIndex]
        ?? w.globals.categoryLabels?.[dataPointIndex]
        ?? '';

      const rows = values
        .map((val, i) => ({
          name: names[i] ?? '',
          val,
          color: colors[i] ?? '#999',
        }))
        .filter((row) => row.val !== 0);

      const body = rows
        .map(
          (row) => `
            <div style="display:flex;align-items:center;gap:6px;margin-top:4px;">
              <span style="width:8px;height:8px;border-radius:50%;background:${row.color};flex-shrink:0;"></span>
              <span>${escapeHtml(row.name)}: <strong>${Math.round(row.val)}</strong></span>
            </div>`
        )
        .join('');

      return `
        <div style="padding:8px 10px;background:#fff;border:1px solid #e5e7eb;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.12);color:#111827;font-size:12px;line-height:1.35;">
          ${category ? `<div style="font-weight:600;margin-bottom:2px;">${escapeHtml(category)}</div>` : ''}
          ${body}
        </div>`;
    },
  }));

  readonly chartSeries = computed<ApexAxisChartSeries>(() => this.series());
}
