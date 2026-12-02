import { Component, inject } from '@angular/core';
import {
  LucideCircleCheck,
  LucideCircleX,
  LucideTriangleExclamationPoint,
  LucideX,
} from '@lucide/angular';

import { ToastService } from './toast.service';

@Component({
  selector: 'app-global-toast',
  imports: [LucideCircleCheck, LucideCircleX, LucideTriangleExclamationPoint, LucideX],
  templateUrl: './global-toast.html',
  styleUrl: './global-toast.css',
})
export class GlobalToast {
  readonly toast = inject(ToastService);

  dismiss(id: number): void {
    this.toast.dismiss(id);
  }
}
