import { Injectable, signal } from '@angular/core';

import { ToastItem, ToastType } from './toast.model';

const DEFAULT_DURATION = 4000;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = signal<ToastItem[]>([]);

  success(title: string, message: string, duration = DEFAULT_DURATION): void {
    this.show('success', title, message, duration);
  }

  error(title: string, message: string, duration = DEFAULT_DURATION): void {
    this.show('error', title, message, duration);
  }

  warning(title: string, message: string, duration = DEFAULT_DURATION): void {
    this.show('warning', title, message, duration);
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.toasts.update((items) => items.filter((item) => item.id !== id));
  }

  clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.toasts.set([]);
  }

  private show(type: ToastType, title: string, message: string, duration: number): void {
    const id = this.nextId++;
    const toast: ToastItem = {
      id,
      type,
      title,
      message,
      duration,
      createdAt: Date.now(),
    };

    this.toasts.update((items) => [toast, ...items].slice(0, 5));

    if (duration > 0) {
      const timer = setTimeout(() => this.dismiss(id), duration);
      this.timers.set(id, timer);
    }
  }
}
