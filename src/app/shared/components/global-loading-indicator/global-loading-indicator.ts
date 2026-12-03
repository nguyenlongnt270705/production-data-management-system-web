import { Component, inject } from '@angular/core';

import { LoadingService } from './loading.service';

@Component({
  selector: 'app-global-loading-indicator',
  templateUrl: './global-loading-indicator.html',
  host: {
    class: 'contents',
  },
})
export class GlobalLoadingIndicator {
  readonly loading = inject(LoadingService);
}
