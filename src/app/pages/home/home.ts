import { Component } from '@angular/core';

import { CHART_COLORS, ChartSeriesItem } from '../../shared/charts/apex-defaults';
import { AppHeader } from '../../shared/components/app-header/app-header';
import { AppSidebar } from '../../shared/components/app-sidebar/app-sidebar';
import { BarChart } from '../../shared/components/bar-chart/bar-chart';
import { ColumnChart } from '../../shared/components/column-chart/column-chart';

@Component({
  selector: 'app-home',
  imports: [AppHeader, AppSidebar, BarChart, ColumnChart],
  templateUrl: './home.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class Home {
  /**
   * Chart mock — wiring data thật (ACTIVE theo line) làm lại khi gắn wizard Save / OCR.
   */
  readonly headerInfo = {
    model: 'TIVO',
    date: '01/12/2026',
    line: 'ASM04',
    orderCode: 'W2648A',
    manH: 32,
  };

  /** One category slot; left label hidden (titleSide). Legend explains colors. */
  readonly volumeCategories = [' '];
  readonly volumeColors = [
    CHART_COLORS.actual,
    CHART_COLORS.plan,
    CHART_COLORS.dailyPlan,
  ];

  /** Mock scale ~7000 để kiểm tra trục X khi chỉ số lớn hơn. */
  readonly asmVolume: ChartSeriesItem[] = [
    { name: 'Thực tế', data: [860] },
    { name: 'Kế hoạch', data: [1200] },
    { name: 'Kế hoạch ngày', data: [6800] },
  ];

  readonly asmVolumeXMax = 7000;

  readonly testAsmVolume: ChartSeriesItem[] = [
    { name: 'Thực tế', data: [500] },
    { name: 'Kế hoạch', data: [590] },
    { name: 'Kế hoạch ngày', data: [3400] },
  ];

  readonly pkgVolume: ChartSeriesItem[] = [
    { name: 'Thực tế', data: [400] },
    { name: 'Kế hoạch', data: [590] },
    { name: 'Kế hoạch ngày', data: [3400] },
  ];

  readonly hourCategories = [
    '8:30',
    '9:30',
    '10:30',
    '11:30',
    '12:30',
    '13:30',
    '14:30',
    '15:30',
    '16:30',
    '17:30',
    '18:30',
    '19:30',
  ];

  readonly hourColors = [CHART_COLORS.plan, CHART_COLORS.actual];

  readonly asmHourly: ChartSeriesItem[] = [
    {
      name: 'Kế hoạch',
      data: [250, 340, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    {
      name: 'Thực tế',
      data: [150, 310, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  ];

  readonly testAsmHourly: ChartSeriesItem[] = [
    {
      name: 'Kế hoạch',
      data: [250, 340, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    {
      name: 'Thực tế',
      data: [150, 310, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  ];

  readonly pkgHourly: ChartSeriesItem[] = [
    {
      name: 'Kế hoạch',
      data: [250, 340, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    {
      name: 'Thực tế',
      data: [150, 310, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  ];

  readonly errorColors = [CHART_COLORS.error];

  readonly pcbaErrorCategories = ['LỖI PCBA'];
  readonly pcbaErrorSeries: ChartSeriesItem[] = [
    { name: 'Số lỗi', data: [1] },
  ];

  readonly testAsmErrorCategories = ['Audio', 'Key', 'Ngoại quan'];
  readonly testAsmErrorSeries: ChartSeriesItem[] = [
    { name: 'Số lỗi', data: [1, 2, 10] },
  ];

  readonly pkgErrorCategories = ['Tem', 'Vỏ', 'Gói'];
  readonly pkgErrorSeries: ChartSeriesItem[] = [
    { name: 'Số lỗi', data: [3, 1, 5] },
  ];

  readonly staffCards = [
    {
      role: 'TRƯỞNG CHUYỀN',
      name: 'Nguyễn Thị Phương',
      phone: '0987 654 321',
      tone: 'bg-sky-200',
    },
    {
      role: 'VẬT TƯ',
      name: 'Đoàn Ngọc Phương',
      phone: '0912 345 678',
      tone: 'bg-amber-200',
    },
    {
      role: 'KỸ THUẬT',
      name: 'Đào Huy Sơn',
      phone: '0903 111 222',
      tone: 'bg-emerald-200',
    },
    {
      role: 'IPQC',
      name: 'Nguyễn Thị Cảnh',
      phone: '0977 888 999',
      tone: 'bg-violet-200',
    },
  ] as const;
}
