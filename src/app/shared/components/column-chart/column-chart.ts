import { Component, computed, input } from '@angular/core';
import {
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexGrid,
  ApexLegend,
  ApexPlotOptions,
  ApexStates,
  ApexStroke,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
  ChartComponent,
} from 'ng-apexcharts';

import { ChartSeriesItem, DEFAULT_CHART_COLORS, escapeHtml } from '../../charts/apex-defaults';

@Component({
  selector: 'app-column-chart',
  imports: [ChartComponent],
  templateUrl: './column-chart.html',
  host: {
    class: 'flex h-full min-h-0 w-full flex-col',
    // chặn HTML title tooltip native
    '[attr.title]': 'null',
  },
})
export class ColumnChart {
  /** Tránh tên `title` — trùng HTML title attribute gây tooltip native khi hover. */
  readonly chartTitle = input('');
  readonly categories = input<string[]>([]);
  readonly series = input<ChartSeriesItem[]>([]);
  readonly colors = input<string[]>([...DEFAULT_CHART_COLORS]);
  readonly height = input<number | string>('100%');
  readonly showLegend = input(false);
  readonly yMax = input<number | undefined>(undefined);
  readonly showXAxisLabels = input(true);
  readonly showYAxisLabels = input(true);
  readonly titleSide = input(false);

  readonly chart = computed<ApexChart>(() => ({
    type: 'bar',
    height: this.height(),
    width: '100%',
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

  /** Tắt highlight khi click cột; hover vẫn dùng cho tooltip. */
  readonly states: ApexStates = {
    hover: { filter: { type: 'lighten', value: 0.08 } },
    active: {
      allowMultipleDataPointsSelection: false,
      filter: { type: 'none', value: 0 },
    },
  };

  readonly plotOptions = computed<ApexPlotOptions>(() => ({
    bar: {
      horizontal: false,
      columnWidth: '55%',
      borderRadius: 2,
    },
  }));

  readonly dataLabels: ApexDataLabels = { enabled: false };

  readonly stroke: ApexStroke = {
    show: true,
    width: 1,
    colors: ['transparent'],
  };

  readonly legend = computed<ApexLegend>(() => ({
    show: this.showLegend(),
    position: 'top',
    horizontalAlign: 'right',
    fontSize: '10px',
  }));

  readonly grid = computed<ApexGrid>(() => ({
    borderColor: '#E5E7EB',
    strokeDashArray: 3,
    padding: {
      top: 2,
      right: 6,
      bottom: this.showXAxisLabels() ? 16 : 0,
      left: 2,
    },
  }));

  readonly xaxis = computed<ApexXAxis>(() => ({
    categories: this.categories(),
    labels: {
      show: this.showXAxisLabels(),
      rotate: 0,
      hideOverlappingLabels: true,
      trim: false,
      maxHeight: 28,
      style: {
        colors: '#39465F',
        fontSize: '9px',
      },
    },
    axisBorder: { show: false },
    axisTicks: { show: false },
    tooltip: { enabled: false },
    crosshairs: { show: false },
  }));

  readonly yaxis = computed<ApexYAxis>(() => ({
    min: 0,
    max: this.yMax(),
    tickAmount: 4,
    labels: {
      show: this.showYAxisLabels(),
      maxWidth: 28,
      style: {
        colors: '#39465F',
        fontSize: '10px',
      },
    },
    crosshairs: { show: false },
  }));

  /** intersect=true bắt buộc shared=false. followCursor để popup cạnh điểm đang hover. */
  readonly tooltip = computed<ApexTooltip>(() => ({
    enabled: true,
    shared: false,
    intersect: true,
    followCursor: true,
    fillSeriesColor: false,
    theme: 'light',
    style: { fontSize: '12px' },
    marker: { show: true },
    fixed: { enabled: false },
    custom: ({ series, dataPointIndex, w }) => {
      const values = (series as number[][]).map((s) => s[dataPointIndex] ?? 0);
      if (values.every((v) => v === 0)) {
        return '<div class="apexcharts-tooltip-hidden"></div>';
      }

      const category =
        w.globals.categoryLabels?.[dataPointIndex]
        ?? w.globals.labels?.[dataPointIndex]
        ?? '';
      const names = w.globals.seriesNames as string[];
      const colors = w.globals.colors as string[];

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
          <div style="font-weight:600;margin-bottom:2px;">${escapeHtml(category)}</div>
          ${body}
        </div>`;
    },
  }));

  readonly chartSeries = computed<ApexAxisChartSeries>(() => this.series());
}
