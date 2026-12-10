import { Injectable, signal } from '@angular/core';

/**
 * Trạng thái khung trang dùng chung giữa header và sidebar.
 * Màn nhỏ (< lg = 1024px): sidebar ẩn, nút ☰ trên header mở sidebar dạng menu trượt đè lên trang.
 */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  readonly mobileNavOpen = signal(false);

  openMobileNav(): void {
    this.mobileNavOpen.set(true);
  }

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }
}
