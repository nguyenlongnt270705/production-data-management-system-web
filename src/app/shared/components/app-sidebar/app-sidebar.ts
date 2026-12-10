import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';

import {
  API_RULE_PAGE_PERMISSIONS,
  APPROVAL_PAGE_PERMISSIONS,
  PERMISSION_PAGE_PERMISSIONS,
  ROLE_PAGE_PERMISSIONS,
  SESSION_PAGE_PERMISSIONS,
  USER_PAGE_PERMISSIONS,
} from '../../../core/auth/page-permissions';
import { AuthService } from '../../../core/services/auth.service';
import { LayoutService } from './layout.service';

export type SidebarChild = {
  id: string;
  label: string;
  path: string;
  permissions: readonly string[];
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
    // Màn nhỏ: ẩn, khi mở thì đè lên trang (fixed) kèm nền mờ; từ lg trở lên nằm cố định bên trái.
    class: 'block h-full max-lg:fixed max-lg:inset-0 max-lg:z-[60] max-lg:data-[open=false]:hidden!',
    '[attr.data-open]': 'layout.mobileNavOpen()',
  },
})
export class AppSidebar implements OnInit {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  readonly layout = inject(LayoutService);

  /** Thu gọn (chỉ hiện icon) — chỉ áp dụng khi sidebar nằm cố định; menu trượt trên màn nhỏ luôn mở rộng. */
  private readonly collapsedPref = signal(false);
  readonly collapsed = computed(() => this.collapsedPref() && !this.layout.mobileNavOpen());
  readonly currentUrl = signal(this.router.url);
  readonly expandedIds = signal<Set<string>>(new Set(['user', 'access', 'production']));

  readonly title = 'Quản lý hệ thống';

  private readonly allItems: SidebarItem[] = [
    { id: 'home', label: 'Trang chủ', icon: 'home', path: '/home' },
    {
      id: 'user',
      label: 'Quản lý nhân sự',
      icon: 'grid',
      children: [
        {
          id: 'user-list',
          label: 'Danh sách nhân sự',
          path: '/user',
          permissions: USER_PAGE_PERMISSIONS,
        },
      ],
    },
    {
      id: 'production',
      label: 'Sản xuất',
      icon: 'grid',
      children: [
        {
          id: 'session-list',
          label: 'Phiên sản xuất',
          path: '/session',
          permissions: SESSION_PAGE_PERMISSIONS,
        },
        {
          id: 'approval-list',
          label: 'Yêu cầu phê duyệt',
          path: '/approval',
          permissions: APPROVAL_PAGE_PERMISSIONS,
        },
      ],
    },
    {
      id: 'access',
      label: 'Phân quyền',
      icon: 'chart',
      children: [
        {
          id: 'role-list',
          label: 'Danh sách vai trò',
          path: '/role',
          permissions: ROLE_PAGE_PERMISSIONS,
        },
        {
          id: 'permission-list',
          label: 'Danh sách quyền',
          path: '/permission',
          permissions: PERMISSION_PAGE_PERMISSIONS,
        },
        {
          id: 'api-rule-list',
          label: 'Cấu hình API',
          path: '/api-rule',
          permissions: API_RULE_PAGE_PERMISSIONS,
        },
      ],
    },
  ];

  /** Chỉ hiện mục mà user có ít nhất một quyền liên quan. */
  readonly items = computed(() => {
    // Đọc profile để recomputed khi ensureProfile xong.
    this.auth.profile();
    return this.allItems
      .map((item) => {
        if (!item.children) {
          return item;
        }
        const children = item.children.filter((child) =>
          this.auth.hasAnyPermission(child.permissions),
        );
        return { ...item, children };
      })
      .filter((item) => !item.children || item.children.length > 0);
  });

  ngOnInit(): void {
    this.auth.ensureProfile().subscribe({ error: () => undefined });
  }

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.layout.closeMobileNav();
      });
  }

  toggleCollapsed(): void {
    if (this.layout.mobileNavOpen()) {
      this.layout.closeMobileNav();
      return;
    }
    this.collapsedPref.update((value) => !value);
  }

  @HostListener('document:keydown.escape')
  closeMobileNav(): void {
    this.layout.closeMobileNav();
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
