import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { GlobalToast } from './shared/components/global-toast/global-toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, GlobalToast],
  templateUrl: './app.html',
})
export class App {}
