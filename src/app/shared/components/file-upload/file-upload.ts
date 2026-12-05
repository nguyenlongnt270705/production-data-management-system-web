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

/** square = avatar; rect = phiếu OCR (tỷ lệ tự do trong vùng ảnh thật). */
export type FileUploadCropMode = 'square' | 'rect';

type CropBox = {
  x: number;
  y: number;
  width: number;
  height: number;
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
  readonly modalTitle = input('Chỉnh ảnh');
  readonly previewTitle = input('Xem ảnh');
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
  /**
   * square: crop vuông (avatar).
   * rect: crop chữ nhật tự do trong vùng ảnh (phiếu) — không bị kẹt tỷ lệ 1:1.
   */
  readonly cropMode = input<FileUploadCropMode>('square');
  /** Hiện nút dùng nguyên file (không crop) — phù hợp phiếu OCR. */
  readonly allowFullImage = input(false);
  /** Cạnh dài tối đa khi xuất JPEG crop (avatar 1024; phiếu cao hơn). */
  readonly cropMaxEdge = input(1024);

  readonly fileChange = output<File | null>();
  /** Xoay ảnh đã xác nhận (preview) — parent có thể re-upload im lặng, không spam toast. */
  readonly fileRotated = output<File>();

  readonly sourceFile = signal<File | null>(null);
  readonly sourcePreviewUrl = signal<string | null>(null);
  readonly confirmedFile = signal<File | null>(null);
  readonly confirmedPreviewUrl = signal<string | null>(null);
  readonly modalMode = signal<ModalMode | null>(null);
  readonly cropBox = signal<CropBox>({ x: 40, y: 40, width: 180, height: 180 });
  readonly rotating = signal(false);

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
        // Staging clear tạm khi re-upload — giữ preview local nếu đang có file.
        if (!this.confirmedFile()) {
          this.clearUrl(this.confirmedPreviewUrl());
          this.confirmedPreviewUrl.set(null);
        }
        return;
      }
      // Đã có file local (crop xong) → giữ blob, không đổi sang MinIO (URL public có thể không load được).
      if (this.confirmedFile()) {
        return;
      }
      this.clearUrl(this.confirmedPreviewUrl());
      this.confirmedPreviewUrl.set(url);
    });
  }

  isSquareCrop(): boolean {
    return this.cropMode() === 'square';
  }

  /** Preview hiển thị: blob local sau crop, hoặc URL staging (MinIO). */
  displayPreviewUrl(): string | null {
    return this.confirmedPreviewUrl() ?? this.initialUrl();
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
    if (!this.displayPreviewUrl()) {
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
    return this.sourcePreviewUrl() ?? this.confirmedPreviewUrl() ?? this.initialUrl();
  }

  editBoundBox(event: Event): void {
    event.stopPropagation();
    if (this.readonly() || !this.cropImageUrl() || this.rotating()) {
      return;
    }
    this.hadConfirmedBeforeCrop = !!this.confirmedPreviewUrl();
    this.modalMode.set('crop');
    queueMicrotask(() => this.resetCropBox());
  }

  /** Xoay ngược chiều kim đồng hồ 90° (phải → trái). */
  rotateCcW(event: Event): void {
    event.stopPropagation();
    if (this.readonly() || this.rotating()) {
      return;
    }
    const mode = this.modalMode();
    const sourceUrl =
      mode === 'crop' ? this.cropImageUrl() : mode === 'preview' ? this.displayPreviewUrl() : null;
    if (!sourceUrl) {
      return;
    }

    this.rotating.set(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalHeight;
      canvas.height = img.naturalWidth;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        this.rotating.set(false);
        return;
      }
      // CCW 90°
      ctx.translate(0, canvas.height);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(img, 0, 0);

      canvas.toBlob(
        (blob) => {
          this.rotating.set(false);
          if (!blob || blob.size > this.maxFileSize()) {
            return;
          }
          const baseName =
            (this.sourceFile() ?? this.confirmedFile())?.name ?? 'image.jpg';
          const name = baseName.replace(/\.\w+$/, '') + '-rotate.jpg';
          const file = new File([blob], name, { type: 'image/jpeg' });
          const nextUrl = URL.createObjectURL(blob);
          this.applyRotated(mode, nextUrl, file);
        },
        'image/jpeg',
        0.92,
      );
    };
    img.onerror = () => {
      this.rotating.set(false);
    };
    img.src = sourceUrl;
  }

  private applyRotated(mode: ModalMode | null, nextUrl: string, file: File): void {
    if (mode === 'crop') {
      const prevSource = this.sourcePreviewUrl();
      this.sourcePreviewUrl.set(nextUrl);
      this.sourceFile.set(file);
      if (prevSource && prevSource !== nextUrl) {
        this.clearUrl(prevSource);
      }
      queueMicrotask(() => this.resetCropBox());
      return;
    }

    if (mode === 'preview') {
      const previous = this.confirmedPreviewUrl();
      this.confirmedPreviewUrl.set(nextUrl);
      this.confirmedFile.set(file);
      if (previous && previous !== nextUrl) {
        this.clearUrl(previous);
      }
      queueMicrotask(() => this.uploader?.clear());
      this.fileRotated.emit(file);
    }
  }

  cancelCrop(event?: Event): void {
    event?.stopPropagation();
    this.modalMode.set(null);

    if (this.hadConfirmedBeforeCrop && this.confirmedPreviewUrl()) {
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

  /** Dùng nguyên file đã chọn — không crop (phiếu OCR). */
  useFullImage(event: Event): void {
    event.stopPropagation();
    const file = this.sourceFile();
    if (!file) {
      return;
    }
    if (file.size > this.maxFileSize()) {
      this.uploader?.clear();
      this.modalMode.set(null);
      return;
    }
    // URL riêng cho confirmed — không share blob với source (tránh revoke làm mất preview).
    const confirmedUrl = URL.createObjectURL(file);
    const sourceUrl = this.sourcePreviewUrl();
    this.sourcePreviewUrl.set(null);
    this.sourceFile.set(null);
    if (sourceUrl && sourceUrl !== confirmedUrl) {
      this.clearUrl(sourceUrl);
    }
    this.applyConfirmed(confirmedUrl, file, true);
  }

  saveCrop(event: Event): void {
    event.stopPropagation();
    const sourceUrl = this.cropImageUrl();
    if (!sourceUrl) {
      return;
    }
    const baseName = (this.sourceFile() ?? this.confirmedFile())?.name ?? 'image.jpg';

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
    const sx = this.clamp((box.x - content.offsetX) / content.scale, 0, img.naturalWidth);
    const sy = this.clamp((box.y - content.offsetY) / content.scale, 0, img.naturalHeight);

    let sw: number;
    let sh: number;
    if (this.isSquareCrop()) {
      const side = Math.min(
        box.width / content.scale,
        img.naturalWidth - sx,
        img.naturalHeight - sy,
      );
      if (side < 1) {
        return;
      }
      sw = side;
      sh = side;
    } else {
      sw = Math.min(box.width / content.scale, img.naturalWidth - sx);
      sh = Math.min(box.height / content.scale, img.naturalHeight - sy);
      if (sw < 1 || sh < 1) {
        return;
      }
    }

    const maxEdge = Math.max(256, this.cropMaxEdge());
    const scaleOut = Math.min(1, maxEdge / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scaleOut));
    const outH = Math.max(1, Math.round(sh * scaleOut));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size > this.maxFileSize()) {
          this.uploader?.clear();
          this.modalMode.set(null);
          return;
        }
        const name = baseName.replace(/\.\w+$/, '') + '-crop.jpg';
        const file = new File([blob], name, { type: 'image/jpeg' });
        const confirmedUrl = URL.createObjectURL(blob);
        const sourceUrl = this.sourcePreviewUrl();
        this.sourcePreviewUrl.set(null);
        this.sourceFile.set(null);
        if (sourceUrl) {
          this.clearUrl(sourceUrl);
        }
        this.applyConfirmed(confirmedUrl, file, true);
      },
      'image/jpeg',
      0.9,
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
    // Xóa queue file của PrimeNG để không chiếm #content / UI trống.
    queueMicrotask(() => this.uploader?.clear());
    this.fileChange.emit(file);
  }

  private resetCropBox(): void {
    const bounds = this.getCropBounds();
    if (!bounds) {
      this.cropBox.set({ x: 40, y: 40, width: 180, height: 180 });
      return;
    }

    if (this.isSquareCrop()) {
      const size = Math.max(80, Math.floor(Math.min(bounds.width, bounds.height) * 0.55));
      this.cropBox.set({
        x: Math.floor(bounds.left + (bounds.width - size) / 2),
        y: Math.floor(bounds.top + (bounds.height - size) / 2),
        width: size,
        height: size,
      });
      return;
    }

    // Phiếu: mặc định full vùng ảnh thật (không gồm letterbox đen).
    this.cropBox.set({
      x: Math.floor(bounds.left),
      y: Math.floor(bounds.top),
      width: Math.max(64, Math.floor(bounds.width)),
      height: Math.max(64, Math.floor(bounds.height)),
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
    const minSize = 48;
    const start = this.dragStartBox;
    const maxX = bounds.left + bounds.width;
    const maxY = bounds.top + bounds.height;
    const square = this.isSquareCrop();

    if (this.dragMode === 'move') {
      this.cropBox.set({
        x: this.clamp(start.x + dx, bounds.left, maxX - start.width),
        y: this.clamp(start.y + dy, bounds.top, maxY - start.height),
        width: start.width,
        height: start.height,
      });
      return;
    }

    let x = start.x;
    let y = start.y;
    let width = start.width;
    let height = start.height;

    if (square) {
      if (this.dragMode === 'se') {
        const size = this.clamp(
          start.width + Math.max(dx, dy),
          minSize,
          Math.min(maxX - x, maxY - y),
        );
        width = size;
        height = size;
      } else if (this.dragMode === 'nw') {
        const nextSize = this.clamp(
          start.width - Math.max(dx, dy),
          minSize,
          Math.min(start.x + start.width - bounds.left, start.y + start.height - bounds.top),
        );
        x = start.x + start.width - nextSize;
        y = start.y + start.height - nextSize;
        width = nextSize;
        height = nextSize;
      } else if (this.dragMode === 'ne') {
        const nextSize = this.clamp(
          start.width + Math.max(dx, -dy),
          minSize,
          Math.min(maxX - start.x, start.y + start.height - bounds.top),
        );
        y = start.y + start.height - nextSize;
        width = nextSize;
        height = nextSize;
      } else if (this.dragMode === 'sw') {
        const nextSize = this.clamp(
          start.width + Math.max(-dx, dy),
          minSize,
          Math.min(start.x + start.width - bounds.left, maxY - start.y),
        );
        x = start.x + start.width - nextSize;
        width = nextSize;
        height = nextSize;
      }
    } else if (this.dragMode === 'se') {
      width = this.clamp(start.width + dx, minSize, maxX - x);
      height = this.clamp(start.height + dy, minSize, maxY - y);
    } else if (this.dragMode === 'nw') {
      const nextW = this.clamp(start.width - dx, minSize, start.x + start.width - bounds.left);
      const nextH = this.clamp(start.height - dy, minSize, start.y + start.height - bounds.top);
      x = start.x + start.width - nextW;
      y = start.y + start.height - nextH;
      width = nextW;
      height = nextH;
    } else if (this.dragMode === 'ne') {
      width = this.clamp(start.width + dx, minSize, maxX - start.x);
      const nextH = this.clamp(start.height - dy, minSize, start.y + start.height - bounds.top);
      y = start.y + start.height - nextH;
      height = nextH;
    } else if (this.dragMode === 'sw') {
      const nextW = this.clamp(start.width - dx, minSize, start.x + start.width - bounds.left);
      x = start.x + start.width - nextW;
      width = nextW;
      height = this.clamp(start.height + dy, minSize, maxY - start.y);
    }

    this.cropBox.set({
      x: this.clamp(x, bounds.left, maxX - width),
      y: this.clamp(y, bounds.top, maxY - height),
      width,
      height,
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
