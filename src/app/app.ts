import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { GlobalLoadingIndicator } from './shared/components/global-loading-indicator/global-loading-indicator';
import { GlobalToast } from './shared/components/global-toast/global-toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, GlobalToast, GlobalLoadingIndicator],
  templateUrl: './app.html',
})
export class App {}

