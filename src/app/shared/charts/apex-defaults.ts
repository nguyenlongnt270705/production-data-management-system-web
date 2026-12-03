export const CHART_COLORS = {
  plan: '#4472C4',
  actual: '#ED7D31',
  dailyPlan: '#70AD47',
  error: '#C00000',
  axis: '#39465F',
  grid: '#E5E7EB',
} as const;

export type ChartSeriesItem = {
  name: string;
  data: number[];
};

export const DEFAULT_CHART_COLORS = [
  CHART_COLORS.plan,
  CHART_COLORS.actual,
  CHART_COLORS.dailyPlan,
  CHART_COLORS.error,
] as const;
