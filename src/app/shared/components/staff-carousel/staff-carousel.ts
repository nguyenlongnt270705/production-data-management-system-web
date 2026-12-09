import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';

/** 1 thẻ nhân sự trên màn chart. */
export interface StaffCard {
  /** Vai trò, vd TRƯỞNG CHUYỀN / VẬT TƯ / KỸ THUẬT / IPQC. */
  role: string;
  name: string;
  phone?: string | null;
  /** Ảnh; chưa có thì hiện ô màu + chữ "Ảnh". */
  photoUrl?: string | null;
}

/** Màu nền ô ảnh khi chưa có ảnh, xoay vòng theo thứ tự thẻ. */
const PLACEHOLDER_TONES = ['bg-sky-200', 'bg-amber-200', 'bg-emerald-200', 'bg-violet-200', 'bg-rose-200', 'bg-teal-200'];

/** Khoảng cách giữa các thẻ (px) — khớp gap-1.5 trong template. */
const GAP_PX = 6;

/**
 * Khối nhân sự dạng lưới 2 hàng × 2 cột (tối đa 4 thẻ cùng lúc).
 * Nhiều hơn 4 thẻ: cứ `intervalMs` lại trượt sang phải 1 cột (2 thẻ); tới cột cuối thì trượt về đầu.
 * Nút ← / → để xem tay (vòng tròn: đầu ↔ cuối). Di chuột vào khối thì tạm dừng tự trượt.
 */
@Component({
  selector: 'app-staff-carousel',
  templateUrl: './staff-carousel.html',
  host: {
    class: 'relative block min-h-0 overflow-hidden',
    '(mouseenter)': 'paused.set(true)',
    '(mouseleave)': 'paused.set(false)',
  },
})
export class AppStaffCarousel {
  readonly items = input<readonly StaffCard[]>([]);
  readonly intervalMs = input(3000);

  /** Số hàng / số cột nhìn thấy cùng lúc. */
  readonly rows = 2;
  readonly visibleCols = 2;
  readonly gapPx = GAP_PX;

  readonly step = signal(0);
  readonly paused = signal(false);

  private readonly columnCount = computed(() => Math.ceil(this.items().length / this.rows));
  /** Cột đầu tiên lớn nhất còn hiện đủ visibleCols cột. */
  private readonly maxStep = computed(() => Math.max(this.columnCount() - this.visibleCols, 0));
  /** Có nhiều hơn 4 thẻ → mới trượt / hiện nút mũi tên. */
  readonly canSlide = computed(() => this.maxStep() > 0);

  /** Mỗi cột rộng (100% - gap) / 2; trượt 1 bước = 1 cột + 1 gap. */
  readonly columnWidth = `calc((100% - ${GAP_PX}px) / 2)`;
  readonly transform = computed(
    () => `translateX(calc(-${this.step()} * ((100% - ${GAP_PX}px) / 2 + ${GAP_PX}px)))`,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };

    effect(() => {
      const max = this.maxStep();
      const interval = this.intervalMs();
      const paused = this.paused();
      stop();
      // Danh sách ngắn lại (vd đổi line) → đừng đứng ở cột không còn tồn tại.
      if (untracked(this.step) > max) {
        this.step.set(0);
      }
      if (max === 0 || paused) {
        return;
      }
      timer = setInterval(() => this.next(), interval);
    });

    destroyRef.onDestroy(stop);
  }

  next(): void {
    const max = this.maxStep();
    this.step.update((s) => (s >= max ? 0 : s + 1));
  }

  prev(): void {
    const max = this.maxStep();
    this.step.update((s) => (s <= 0 ? max : s - 1));
  }

  tone(index: number): string {
    return PLACEHOLDER_TONES[index % PLACEHOLDER_TONES.length];
  }
}
