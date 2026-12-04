import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CloudUpload } from '@primeicons/angular/cloud-upload';
import { FileSelectEvent, FileUpload } from 'primeng/fileupload';

type CropBox = {
  x: number;
  y: number;
  size: number;
};

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';
type ModalMode = 'crop' | 'preview';

@Component({
  selector: 'app-file-upload',
  imports: [FileUpload, CloudUpload],
  templateUrl: './file-upload.html',
  host: {
    class: 'block w-full',
  },
})
export class AppFileUpload implements OnDestroy {
  @ViewChild('uploader') private readonly uploader?: FileUpload;
  @ViewChild('stage') private readonly stageRef?: ElementRef<HTMLDivElement>;

  readonly heading = input('Ảnh đại diện');
  readonly accept = input('image/*');
  readonly maxFileSize = input(5_000_000);
  readonly multiple = input(false);
  readonly hint = input('Ảnh JPG/PNG, tối đa 5 MB');
  readonly emptyLabel = input('Kéo thả hoặc click để chọn');
  /** URL ảnh đã có (presigned / remote) — hiển thị sẵn. */
  readonly initialUrl = input<string | null>(null);
  /** Chỉ xem, không chọn/đổi/xoá. */
  readonly readonly = input(false);
  /** Bắt buộc có ảnh — ẩn Huỷ, không cho về trạng thái trống. */
  readonly required = input(false);

  readonly fileChange = output<File | null>();

  readonly sourceFile = signal<File | null>(null);
  readonly sourcePreviewUrl = signal<string | null>(null);
  readonly confirmedFile = signal<File | null>(null);
  readonly confirmedPreviewUrl = signal<string | null>(null);
  readonly modalMode = signal<ModalMode | null>(null);
  readonly cropBox = signal<CropBox>({ x: 40, y: 40, size: 180 });

  private dragMode: DragMode | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartBox: CropBox | null = null;
  private hadConfirmedBeforeCrop = false;
  private syncedInitialUrl: string | null = null;

  constructor() {
    effect(() => {
      const url = this.initialUrl();
      if (url === this.syncedInitialUrl) {
        return;
      }
      this.syncedInitialUrl = url;
      if (!url) {
        if (!this.confirmedFile()) {
          this.clearUrl(this.confirmedPreviewUrl());
          this.confirmedPreviewUrl.set(null);
        }
        return;
      }
      if (this.confirmedFile()) {
        return;
      }
      this.clearUrl(this.confirmedPreviewUrl());
      this.confirmedPreviewUrl.set(url);
    });
  }

  onSelect(event: FileSelectEvent): void {
    const file = event.files?.[0] ?? null;
    if (!file || !file.type.startsWith('image/')) {
      this.uploader?.clear();
      return;
    }

    this.clearUrl(this.sourcePreviewUrl());
    const url = URL.createObjectURL(file);
    this.sourceFile.set(file);
    this.sourcePreviewUrl.set(url);
    this.hadConfirmedBeforeCrop = !!this.confirmedPreviewUrl();
    this.modalMode.set('crop');
    queueMicrotask(() => this.resetCropBox());
  }

  openChooser(): void {
    if (this.readonly()) {
      return;
    }
    this.uploader?.choose();
  }

  openPreview(event?: Event): void {
    event?.stopPropagation();
    if (!this.confirmedPreviewUrl()) {
      return;
    }
    this.modalMode.set('preview');
  }

  closePreview(event?: Event): void {
    event?.stopPropagation();
    this.modalMode.set(null);
  }

  /** Ảnh dùng cho crop: ưu tiên bản gốc vừa chọn, không thì ảnh đang hiển thị. */
  cropImageUrl(): string | null {
    return this.sourcePreviewUrl() ?? this.confirmedPreviewUrl();
  }

  editBoundBox(event: Event): void {
    event.stopPropagation();
    if (this.readonly() || !this.cropImageUrl()) {
      return;
    }
    this.hadConfirmedBeforeCrop = !!this.confirmedPreviewUrl();
    this.modalMode.set('crop');
    queueMicrotask(() => this.resetCropBox());
  }

  cancelCrop(event?: Event): void {
    event?.stopPropagation();
    this.modalMode.set(null);

    if (this.hadConfirmedBeforeCrop && this.confirmedPreviewUrl()) {
      // Keep confirmed avatar; drop unfinished replacement source if different.
      return;
    }

    this.uploader?.clear();
    this.clearUrl(this.sourcePreviewUrl());
    this.sourcePreviewUrl.set(null);
    this.sourceFile.set(null);
    this.confirmedFile.set(null);
    this.clearUrl(this.confirmedPreviewUrl());
    this.confirmedPreviewUrl.set(null);
    this.fileChange.emit(null);
  }

  saveCrop(event: Event): void {
    event.stopPropagation();
    const sourceUrl = this.cropImageUrl();
    if (!sourceUrl) {
      return;
    }
    const baseName = (this.sourceFile() ?? this.confirmedFile())?.name ?? 'avatar.jpg';

    const stage = this.stageRef?.nativeElement;
    const img = stage?.querySelector('img');
    if (!(img instanceof HTMLImageElement) || !img.naturalWidth || !stage) {
      return;
    }

    const content = this.getContainedImageRect(img, stage.clientWidth, stage.clientHeight);
    if (!content) {
      return;
    }

    const box = this.cropBox();
    // box nằm trên stage; trừ letterbox của object-contain rồi scale về natural pixels.
    const sx = this.clamp((box.x - content.offsetX) / content.scale, 0, img.naturalWidth);
    const sy = this.clamp((box.y - content.offsetY) / content.scale, 0, img.naturalHeight);
    const side = Math.min(
      box.size / content.scale,
      img.naturalWidth - sx,
      img.naturalHeight - sy,
    );
    if (side < 1) {
      return;
    }

    // Avatar luôn xuất JPEG ≤ 1024px — file upload nhỏ, không phụ thuộc max multipart BE.
    const edge = Math.min(1024, Math.max(1, Math.round(side)));
    const canvas = document.createElement('canvas');
    canvas.width = edge;
    canvas.height = edge;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.drawImage(img, sx, sy, side, side, 0, 0, edge, edge);

    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size > this.maxFileSize()) {
          this.uploader?.clear();
          this.modalMode.set(null);
          return;
        }
        const name = baseName.replace(/\.\w+$/, '') + '-avatar.jpg';
        const file = new File([blob], name, { type: 'image/jpeg' });
        this.applyConfirmed(URL.createObjectURL(blob), file, true);
      },
      'image/jpeg',
      0.85,
    );
  }

  cancelConfirmed(event: Event): void {
    event.stopPropagation();
    if (this.required()) {
      return;
    }
    this.uploader?.clear();
    this.clearUrl(this.sourcePreviewUrl());
    this.clearUrl(this.confirmedPreviewUrl());
    this.sourcePreviewUrl.set(null);
    this.sourceFile.set(null);
    this.confirmedPreviewUrl.set(null);
    this.confirmedFile.set(null);
    this.modalMode.set(null);
    this.fileChange.emit(null);
  }

  changeConfirmed(event: Event): void {
    event.stopPropagation();
    this.uploader?.choose();
  }

  onImageLoaded(): void {
    this.resetCropBox();
  }

  startDrag(mode: DragMode, event: MouseEvent | TouchEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const point = this.pointFromEvent(event);
    this.dragMode = mode;
    this.dragStartX = point.x;
    this.dragStartY = point.y;
    this.dragStartBox = { ...this.cropBox() };
  }

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    if (!this.dragMode) {
      return;
    }
    this.updateDrag(event);
  }

  @HostListener('document:mouseup')
  onMouseUp(): void {
    this.dragMode = null;
    this.dragStartBox = null;
  }

  @HostListener('document:touchmove', ['$event'])
  onTouchMove(event: TouchEvent): void {
    if (!this.dragMode) {
      return;
    }
    this.updateDrag(event);
  }

  @HostListener('document:touchend')
  onTouchEnd(): void {
    this.dragMode = null;
    this.dragStartBox = null;
  }

  ngOnDestroy(): void {
    this.clearUrl(this.sourcePreviewUrl());
    this.clearUrl(this.confirmedPreviewUrl());
  }

  private applyConfirmed(url: string, file: File, revokePreviousConfirmed: boolean): void {
    const previous = this.confirmedPreviewUrl();
    if (revokePreviousConfirmed && previous && previous !== url && previous !== this.sourcePreviewUrl()) {
      this.clearUrl(previous);
    }
    this.confirmedPreviewUrl.set(url);
    this.confirmedFile.set(file);
    this.modalMode.set(null);
    this.fileChange.emit(file);
  }

  private resetCropBox(): void {
    const bounds = this.getCropBounds();
    if (!bounds) {
      this.cropBox.set({ x: 40, y: 40, size: 180 });
      return;
    }
    const size = Math.max(80, Math.floor(Math.min(bounds.width, bounds.height) * 0.55));
    this.cropBox.set({
      x: Math.floor(bounds.left + (bounds.width - size) / 2),
      y: Math.floor(bounds.top + (bounds.height - size) / 2),
      size,
    });
  }

  private updateDrag(event: MouseEvent | TouchEvent): void {
    if (!this.dragMode || !this.dragStartBox) {
      return;
    }
    const bounds = this.getCropBounds();
    if (!bounds) {
      return;
    }

    const point = this.pointFromEvent(event);
    const dx = point.x - this.dragStartX;
    const dy = point.y - this.dragStartY;
    const minSize = 64;
    const start = this.dragStartBox;
    const maxX = bounds.left + bounds.width;
    const maxY = bounds.top + bounds.height;

    if (this.dragMode === 'move') {
      this.cropBox.set({
        x: this.clamp(start.x + dx, bounds.left, maxX - start.size),
        y: this.clamp(start.y + dy, bounds.top, maxY - start.size),
        size: start.size,
      });
      return;
    }

    let x = start.x;
    let y = start.y;
    let size = start.size;

    if (this.dragMode === 'se') {
      size = this.clamp(start.size + Math.max(dx, dy), minSize, Math.min(maxX - x, maxY - y));
    } else if (this.dragMode === 'nw') {
      const nextSize = this.clamp(
        start.size - Math.max(dx, dy),
        minSize,
        Math.min(start.x + start.size - bounds.left, start.y + start.size - bounds.top),
      );
      x = start.x + start.size - nextSize;
      y = start.y + start.size - nextSize;
      size = nextSize;
    } else if (this.dragMode === 'ne') {
      const nextSize = this.clamp(
        start.size + Math.max(dx, -dy),
        minSize,
        Math.min(maxX - start.x, start.y + start.size - bounds.top),
      );
      y = start.y + start.size - nextSize;
      size = nextSize;
    } else if (this.dragMode === 'sw') {
      const nextSize = this.clamp(
        start.size + Math.max(-dx, dy),
        minSize,
        Math.min(start.x + start.size - bounds.left, maxY - start.y),
      );
      x = start.x + start.size - nextSize;
      size = nextSize;
    }

    this.cropBox.set({
      x: this.clamp(x, bounds.left, maxX - size),
      y: this.clamp(y, bounds.top, maxY - size),
      size,
    });
  }

  /** Vùng ảnh thật trên stage (object-contain), không gồm letterbox. */
  private getCropBounds(): { left: number; top: number; width: number; height: number } | null {
    const stage = this.stageRef?.nativeElement;
    const img = stage?.querySelector('img');
    if (!(img instanceof HTMLImageElement) || !stage || !img.naturalWidth) {
      return null;
    }
    const content = this.getContainedImageRect(img, stage.clientWidth, stage.clientHeight);
    if (!content) {
      return null;
    }
    return {
      left: content.offsetX,
      top: content.offsetY,
      width: content.displayW,
      height: content.displayH,
    };
  }

  private getContainedImageRect(
    img: HTMLImageElement,
    containerW: number,
    containerH: number,
  ): { offsetX: number; offsetY: number; displayW: number; displayH: number; scale: number } | null {
    if (!img.naturalWidth || !img.naturalHeight || containerW <= 0 || containerH <= 0) {
      return null;
    }
    const scale = Math.min(containerW / img.naturalWidth, containerH / img.naturalHeight);
    const displayW = img.naturalWidth * scale;
    const displayH = img.naturalHeight * scale;
    return {
      offsetX: (containerW - displayW) / 2,
      offsetY: (containerH - displayH) / 2,
      displayW,
      displayH,
      scale,
    };
  }

  private pointFromEvent(event: MouseEvent | TouchEvent): { x: number; y: number } {
    const stage = this.stageRef?.nativeElement;
    const rect = stage?.getBoundingClientRect();
    const touch = 'touches' in event ? event.touches[0] : null;
    const clientX = touch ? touch.clientX : (event as MouseEvent).clientX;
    const clientY = touch ? touch.clientY : (event as MouseEvent).clientY;
    return {
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    };
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  private clearUrl(url: string | null | undefined): void {
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
}
