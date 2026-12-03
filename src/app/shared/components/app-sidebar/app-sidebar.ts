import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';

export type SidebarChild = {
  id: string;
  label: string;
  path: string;
};

export type SidebarItem = {
  id: string;
  label: string;
  icon: 'home' | 'grid' | 'chart';
  path?: string;
  children?: SidebarChild[];
};

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  templateUrl: './app-sidebar.html',
  host: {
    class: 'block h-full',
  },
})
export class AppSidebar {
  private readonly router = inject(Router);

  readonly collapsed = signal(false);
  readonly currentUrl = signal(this.router.url);
  readonly expandedIds = signal<Set<string>>(new Set(['user']));

  readonly title = 'Quản lý nhân sự';

  readonly items: SidebarItem[] = [
    { id: 'home', label: 'Trang chủ', icon: 'home', path: '/home' },
    {
      id: 'user',
      label: 'Quản lý nhân sự',
      icon: 'grid',
      children: [{ id: 'user-list', label: 'Danh sách nhân sự', path: '/user' }],
    },
  ];

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.currentUrl.set(event.urlAfterRedirects));
  }

  toggleCollapsed(): void {
    this.collapsed.update((value) => !value);
  }

  toggleExpanded(id: string): void {
    this.expandedIds.update((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  isActivePath(path?: string): boolean {
    if (!path) {
      return false;
    }
    const url = this.currentUrl().split('?')[0];
    return url === path || url.startsWith(`${path}/`);
  }

  isParentActive(item: SidebarItem): boolean {
    return !!item.children?.some((child) => this.isActivePath(child.path));
  }

  iconSrc(icon: SidebarItem['icon']): string {
    switch (icon) {
      case 'home':
        return 'assets/icons/home.svg';
      case 'grid':
        return 'assets/icons/grid-3x2.svg';
      case 'chart':
        return 'assets/icons/chart.svg';
    }
  }

  collapseIconSrc(): string {
    return this.collapsed() ? 'assets/icons/chevron-right.svg' : 'assets/icons/chevron-left.svg';
  }

  chevronSrc(id: string): string {
    return this.isExpanded(id) ? 'assets/icons/chevron-up.svg' : 'assets/icons/chevron-down.svg';
  }

  iconFilter(active: boolean): string {
    return active
      ? 'brightness(0) invert(1)'
      : 'brightness(0) saturate(100%) invert(26%) sepia(10%) saturate(1085%) hue-rotate(182deg) brightness(93%) contrast(88%)';
  }
}
