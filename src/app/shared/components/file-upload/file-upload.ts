import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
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

  editBoundBox(event: Event): void {
    event.stopPropagation();
    if (!this.sourcePreviewUrl()) {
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
    const sourceUrl = this.sourcePreviewUrl();
    const sourceFile = this.sourceFile();
    if (!sourceUrl || !sourceFile) {
      return;
    }

    const stage = this.stageRef?.nativeElement;
    const img = stage?.querySelector('img');
    if (!(img instanceof HTMLImageElement) || !img.naturalWidth || !stage) {
      this.applyConfirmed(sourceUrl, sourceFile, false);
      return;
    }

    const box = this.cropBox();
    const stageRect = stage.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    const scaleX = img.naturalWidth / imgRect.width;
    const scaleY = img.naturalHeight / imgRect.height;

    const sx = Math.max(0, (box.x - (imgRect.left - stageRect.left)) * scaleX);
    const sy = Math.max(0, (box.y - (imgRect.top - stageRect.top)) * scaleY);
    const sw = Math.min(img.naturalWidth - sx, box.size * scaleX);
    const sh = Math.min(img.naturalHeight - sy, box.size * scaleY);

    const canvas = document.createElement('canvas');
    const outSize = Math.max(1, Math.round(Math.min(sw, sh)));
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.applyConfirmed(sourceUrl, sourceFile, false);
      return;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outSize, outSize);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          this.applyConfirmed(sourceUrl, sourceFile, false);
          return;
        }
        const cropped = new File([blob], sourceFile.name.replace(/\.\w+$/, '') + '-avatar.png', {
          type: 'image/png',
        });
        const croppedUrl = URL.createObjectURL(blob);
        this.applyConfirmed(croppedUrl, cropped, true);
      },
      'image/png',
      0.92,
    );
  }

  cancelConfirmed(event: Event): void {
    event.stopPropagation();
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
    const stage = this.stageRef?.nativeElement;
    if (!stage) {
      this.cropBox.set({ x: 40, y: 40, size: 180 });
      return;
    }
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const size = Math.max(80, Math.floor(Math.min(width, height) * 0.55));
    this.cropBox.set({
      x: Math.floor((width - size) / 2),
      y: Math.floor((height - size) / 2),
      size,
    });
  }

  private updateDrag(event: MouseEvent | TouchEvent): void {
    if (!this.dragMode || !this.dragStartBox) {
      return;
    }
    const stage = this.stageRef?.nativeElement;
    if (!stage) {
      return;
    }

    const point = this.pointFromEvent(event);
    const dx = point.x - this.dragStartX;
    const dy = point.y - this.dragStartY;
    const maxW = stage.clientWidth;
    const maxH = stage.clientHeight;
    const minSize = 64;
    const start = this.dragStartBox;

    if (this.dragMode === 'move') {
      this.cropBox.set({
        x: this.clamp(start.x + dx, 0, maxW - start.size),
        y: this.clamp(start.y + dy, 0, maxH - start.size),
        size: start.size,
      });
      return;
    }

    let x = start.x;
    let y = start.y;
    let size = start.size;

    if (this.dragMode === 'se') {
      size = this.clamp(start.size + Math.max(dx, dy), minSize, Math.min(maxW - x, maxH - y));
    } else if (this.dragMode === 'nw') {
      const nextSize = this.clamp(
        start.size - Math.max(dx, dy),
        minSize,
        Math.min(start.x + start.size, start.y + start.size),
      );
      x = start.x + start.size - nextSize;
      y = start.y + start.size - nextSize;
      size = nextSize;
    } else if (this.dragMode === 'ne') {
      const nextSize = this.clamp(
        start.size + Math.max(dx, -dy),
        minSize,
        Math.min(maxW - start.x, start.y + start.size),
      );
      y = start.y + start.size - nextSize;
      size = nextSize;
    } else if (this.dragMode === 'sw') {
      const nextSize = this.clamp(
        start.size + Math.max(-dx, dy),
        minSize,
        Math.min(start.x + start.size, maxH - start.y),
      );
      x = start.x + start.size - nextSize;
      size = nextSize;
    }

    this.cropBox.set({
      x: this.clamp(x, 0, maxW - size),
      y: this.clamp(y, 0, maxH - size),
      size,
    });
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
    if (url) {
      URL.revokeObjectURL(url);
    }
  }
}
