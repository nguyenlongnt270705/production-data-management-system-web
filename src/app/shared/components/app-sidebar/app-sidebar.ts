import { Component, signal } from '@angular/core';

export type SidebarChild = {
  id: string;
  label: string;
};

export type SidebarItem = {
  id: string;
  label: string;
  icon: 'home' | 'grid' | 'chart';
  children?: SidebarChild[];
};

@Component({
  selector: 'app-sidebar',
  templateUrl: './app-sidebar.html',
  host: {
    class: 'block h-full',
  },
})
export class AppSidebar {
  readonly collapsed = signal(false);
  readonly activeChildId = signal('equipment-list');
  readonly expandedIds = signal<Set<string>>(new Set(['equipment', 'reports']));

  readonly title = 'Quản lý máy móc thiết bị';

  readonly items: SidebarItem[] = [
    { id: 'home', label: 'Trang chủ', icon: 'home' },
    {
      id: 'equipment',
      label: 'Quản lý máy móc thiết bị',
      icon: 'grid',
      children: [
        { id: 'equipment-list', label: 'Danh sách thiết bị' },
        { id: 'machine-type', label: 'Quản lý kiểu máy' },
        { id: 'maintenance', label: 'Quản lý bảo trì bảo dưỡng' },
        { id: 'issue', label: 'Quản lý Sự cố' },
        { id: 'part', label: 'Quản lý phụ tùng' },
        { id: 'consumption', label: 'Quản lý vật tư tiêu hao' },
      ],
    },
    {
      id: 'reports',
      label: 'Báo cáo',
      icon: 'chart',
      children: [
        { id: 'usage-input', label: 'Nhập liệu Kết quả sử dụng' },
        { id: 'usage-efficiency', label: 'Hiệu quả sử dụng' },
        { id: 'tool-report', label: 'Báo cáo sử dụng công cụ' },
      ],
    },
  ];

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

  selectChild(id: string): void {
    this.activeChildId.set(id);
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

  isParentActive(item: SidebarItem): boolean {
    return !!item.children?.some((child) => child.id === this.activeChildId());
  }

  iconFilter(active: boolean): string {
    return active
      ? 'brightness(0) invert(1)'
      : 'brightness(0) saturate(100%) invert(26%) sepia(10%) saturate(1085%) hue-rotate(182deg) brightness(93%) contrast(88%)';
  }
}
