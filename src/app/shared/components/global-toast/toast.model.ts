export type ToastType = 'success' | 'error' | 'warning';

export interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  message: string;
  duration: number;
  createdAt: number;
}
