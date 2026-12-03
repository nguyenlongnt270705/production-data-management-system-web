import { ApplicationRef, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly appRef = inject(ApplicationRef);
  private pending = 0;

  readonly visible = signal(false);

  show(): void {
    this.pending += 1;
    if (!this.visible()) {
      this.visible.set(true);
      this.appRef.tick();
    }
  }

  hide(): void {
    this.pending = Math.max(0, this.pending - 1);
    if (this.pending === 0 && this.visible()) {
      this.visible.set(false);
      this.appRef.tick();
    }
  }

  reset(): void {
    this.pending = 0;
    if (this.visible()) {
      this.visible.set(false);
      this.appRef.tick();
    }
  }
}
