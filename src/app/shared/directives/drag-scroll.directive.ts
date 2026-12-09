import { Directive, ElementRef, inject, signal } from '@angular/core';

/** Ô nhập liệu: nhấn chuột ở đây là để gõ / chọn, không bắt đầu kéo. */
const INTERACTIVE_SELECTOR = 'input, textarea, select, button, a, [contenteditable="true"], [data-no-drag]';
/** Kéo quá ngưỡng này (px) mới tính là kéo, dưới ngưỡng vẫn là click. */
const DRAG_THRESHOLD = 4;

/**
 * Nhấn giữ chuột trái rồi kéo để cuộn ngang vùng có overflow-x.
 * Bỏ qua khi bắt đầu trên ô nhập liệu; sau khi kéo thì chặn click kế tiếp.
 */
@Directive({
  selector: '[appDragScroll]',
  host: {
    '[class.cursor-grab]': '!dragging()',
    '[class.cursor-grabbing]': 'dragging()',
    '[class.select-none]': 'dragging()',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'onPointerUp($event)',
    '(click)': 'onClickAfterDrag($event)',
    '(mousedown)': 'onMouseDown($event)',
    '(selectstart)': 'onSelectStart($event)',
    '(dragstart)': 'onSelectStart($event)',
  },
})
export class DragScrollDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly dragging = signal(false);
  private pointerId: number | null = null;
  private startX = 0;
  private startScrollLeft = 0;
  private suppressClick = false;

  onPointerDown(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const control = target?.closest(INTERACTIVE_SELECTOR) as HTMLInputElement | null;
    // Ô đang disabled (trang chỉ xem) không nhập được → vẫn cho kéo.
    if (control && !control.disabled) {
      return;
    }
    if (this.isOnScrollbar(event)) {
      return;
    }
    this.pointerId = event.pointerId;
    this.startX = event.clientX;
    this.startScrollLeft = this.host.nativeElement.scrollLeft;
    this.suppressClick = false;
  }

  onPointerMove(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - this.startX;
    if (!this.dragging()) {
      if (Math.abs(dx) < DRAG_THRESHOLD) {
        return;
      }
      this.dragging.set(true);
      this.host.nativeElement.setPointerCapture(event.pointerId);
      window.getSelection()?.removeAllRanges();
    }
    event.preventDefault();
    this.host.nativeElement.scrollLeft = this.startScrollLeft - dx;
  }

  onPointerUp(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) {
      return;
    }
    if (this.dragging()) {
      this.suppressClick = true;
      this.host.nativeElement.releasePointerCapture(event.pointerId);
    }
    this.dragging.set(false);
    this.pointerId = null;
  }

  /**
   * Chặn bôi đen chữ khi nhấn giữ ngoài ô nhập: nếu không, trình duyệt tự cuộn
   * khung khi chuột chạm mép/thanh cuộn (auto-scroll của selection) → giật loạn.
   */
  onMouseDown(event: MouseEvent): void {
    if (this.pointerId !== null) {
      event.preventDefault();
    }
  }

  onSelectStart(event: Event): void {
    if (this.pointerId !== null) {
      event.preventDefault();
    }
  }

  /** Nhấn vào thanh cuộn gốc của khung → để trình duyệt tự xử lý, không kéo. */
  private isOnScrollbar(event: PointerEvent): boolean {
    const el = this.host.nativeElement;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left - el.clientLeft;
    const y = event.clientY - rect.top - el.clientTop;
    return x >= el.clientWidth || y >= el.clientHeight;
  }

  onClickAfterDrag(event: MouseEvent): void {
    if (this.suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      this.suppressClick = false;
    }
  }
}
