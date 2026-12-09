import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type AppSelectOption = { value: string; label: string; disabled?: boolean };

/** Vị trí panel khi dùng `panelFixed`. */
type PanelPosition = {
  top: number | null;
  bottom: number | null;
  left: number;
  width: number;
  maxHeight: number;
};

/** Chiều cao 1 option (py-2 + text-sm) và padding/viền panel — để panel fixed hiện đủ option. */
const OPTION_HEIGHT = 36;
const PANEL_CHROME = 10;
/** Ô tìm kiếm đầu panel (searchable). */
const SEARCH_HEIGHT = 44;
const SEARCHABLE_MIN_WIDTH = 260;
const SEARCHABLE_MAX_HEIGHT = 320;

/** Bỏ dấu + chữ thường để tìm "nguyen" ra "Nguyễn". */
function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

@Component({
  selector: 'app-select',
  templateUrl: './select.html',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AppSelect),
      multi: true,
    },
  ],
  host: { class: 'block w-full min-w-0' },
})
export class AppSelect implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly options = input<AppSelectOption[]>([]);
  readonly placeholder = input('Chọn...');
  /** true = chiều cao 40px (filter bar). */
  readonly compact = input(false);
  /** true = viền đỏ báo lỗi (form cha tự quyết định khi nào: touched / dirty). */
  readonly invalid = input(false);
  /**
   * true = panel `position: fixed` theo vị trí nút, để không bị cắt khi select nằm trong
   * vùng có overflow (vd bảng cuộn ngang). Panel tự đóng khi trang/bảng cuộn.
   */
  readonly panelFixed = input(false);
  /** true = ô tìm kiếm ở đầu panel, lọc theo nhãn (không phân biệt hoa thường / dấu). */
  readonly searchable = input(false);
  readonly searchPlaceholder = input('Tìm...');

  readonly open = signal(false);
  readonly panelPosition = signal<PanelPosition | null>(null);
  readonly value = signal<string>('');
  readonly disabled = signal(false);
  readonly query = signal('');

  readonly filteredOptions = computed(() => {
    const options = this.options();
    const query = normalize(this.query());
    if (!this.searchable() || !query) {
      return options;
    }
    return options.filter((item) => normalize(item.label).includes(query));
  });

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  get selectedLabel(): string {
    const current = this.value();
    const match = this.options().find((item) => item.value === current);
    return match?.label ?? (current || this.placeholder());
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  toggle(): void {
    if (this.disabled()) {
      return;
    }
    if (!this.open() && this.panelFixed()) {
      this.panelPosition.set(this.computePanelPosition());
    }
    this.query.set('');
    this.open.update((open) => !open);
    this.onTouched();
    if (this.open() && this.searchable()) {
      // Chờ panel render rồi đặt con trỏ vào ô tìm kiếm.
      setTimeout(() => (this.host.nativeElement.querySelector('input[type=search]') as HTMLInputElement | null)?.focus());
    }
  }

  select(option: AppSelectOption): void {
    if (option.disabled) {
      return;
    }
    this.value.set(option.value);
    this.onChange(option.value);
    this.open.set(false);
    this.onTouched();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.open()) {
      return;
    }
    const target = event.target as Node | null;
    if (target && !this.host.nativeElement.contains(target)) {
      this.open.set(false);
    }
  }

  constructor() {
    // scroll không nổi bọt → nghe ở pha capture để bắt cả cuộn của các khung bên trong trang.
    const listener = (event: Event) => this.onAnyScroll(event);
    document.addEventListener('scroll', listener, true);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('scroll', listener, true));
  }

  /** Panel fixed không đi theo khi cuộn → đóng lại (cuộn bên trong panel thì giữ). */
  private onAnyScroll(event: Event): void {
    if (!this.open() || !this.panelFixed()) {
      return;
    }
    const target = event.target as Node | null;
    if (target && this.host.nativeElement.contains(target)) {
      return;
    }
    this.open.set(false);
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.open() && this.panelFixed()) {
      this.open.set(false);
    }
  }

  private computePanelPosition(): PanelPosition {
    const button = this.host.nativeElement.querySelector('button') as HTMLElement;
    const rect = button.getBoundingClientRect();
    const gap = 4;
    const margin = 8;
    const needed = this.options().length * OPTION_HEIGHT + PANEL_CHROME + (this.searchable() ? SEARCH_HEIGHT : 0);
    const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openUp = spaceBelow < needed && spaceAbove > spaceBelow;
    // Có ô tìm (danh sách dài, vd user): panel rộng tối thiểu 260px, cao tối đa 320px rồi cuộn.
    const width = this.searchable() ? Math.max(rect.width, SEARCHABLE_MIN_WIDTH) : rect.width;
    const space = Math.max(OPTION_HEIGHT * 3, openUp ? spaceAbove : spaceBelow);
    return {
      top: openUp ? null : rect.bottom + gap,
      bottom: openUp ? window.innerHeight - rect.top + gap : null,
      // Panel rộng hơn nút mà sát mép phải → dịch sang trái cho khỏi tràn màn hình.
      left: Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)),
      width,
      // Đủ chỗ thì hiện hết option; chỉ khi màn hình quá thấp mới giới hạn + cuộn.
      maxHeight: this.searchable() ? Math.min(space, SEARCHABLE_MAX_HEIGHT) : space,
    };
  }
}
