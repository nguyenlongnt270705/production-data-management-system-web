import { Component, HostListener, inject, OnInit, signal } from '@angular/core';
import { LucideCircleUserRound } from '@lucide/angular';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-header',
  imports: [LucideCircleUserRound],
  templateUrl: './app-header.html',
  host: {
    class: 'block',
  },
})
export class AppHeader implements OnInit {
  private readonly auth = inject(AuthService);

  readonly menuOpen = signal(false);
  readonly email = signal<string | null>(null);

  ngOnInit(): void {
    this.auth.profile().subscribe({
      next: (profile) => this.email.set(profile.email),
      error: () => undefined,
    });
  }

  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen.update((open) => !open);
  }

  logout(): void {
    this.menuOpen.set(false);
    this.auth.logout();
  }

  @HostListener('document:click')
  closeMenu(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
    }
  }
}
