import { Component, HostListener, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideCircleUserRound } from '@lucide/angular';

import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-header',
  imports: [LucideCircleUserRound, RouterLink],
  templateUrl: './app-header.html',
  host: {
    class: 'block',
  },
})
export class AppHeader implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly menuOpen = signal(false);
  readonly appsOpen = signal(false);
  readonly email = computed(() => this.auth.profile()?.email ?? null);

  ngOnInit(): void {
    this.auth.ensureProfile().subscribe({
      error: () => undefined,
    });
  }

  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.appsOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  toggleApps(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen.set(false);
    this.appsOpen.update((open) => !open);
  }

  openUser(): void {
    this.appsOpen.set(false);
    void this.router.navigateByUrl('/user');
  }

  openPermission(): void {
    this.appsOpen.set(false);
    void this.router.navigateByUrl('/role');
  }

  logout(): void {
    this.menuOpen.set(false);
    this.appsOpen.set(false);
    this.auth.logout();
  }

  @HostListener('document:click')
  closeMenus(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
    }
    if (this.appsOpen()) {
      this.appsOpen.set(false);
    }
  }
}
