import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { hourSlotsForShift, SESSION_WIZARD_STEPS, Shift } from '../../../core/models/session.model';
import { AppDatePicker } from '../../../shared/components/date-picker/date-picker';
import { AppFileUpload } from '../../../shared/components/file-upload/file-upload';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import {
  bindDailyPlanToHourly,
  createProcessGroup,
  createSessionForm,
  hourlyArray,
  processesArray,
  sumProcessDailyPlans,
} from '../session-form.util';

/** Chỉ bước 1 (index 0). Bước 2–5 tạm disable đến khi gắn PaddleOCR. */
const MAX_ENABLED_STEP_INDEX = 0;

@Component({
  selector: 'app-session-create',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, AppDatePicker, AppFileUpload],
  templateUrl: './session-create.html',
  host: { class: 'block h-screen overflow-hidden' },
})
export class SessionCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly processDailySubs = new Map<FormGroup, Subscription>();

  readonly steps = SESSION_WIZARD_STEPS;
  readonly stepIndex = signal(0);
  readonly submitting = signal(false);
  /** Ảnh phiếu local (chưa gọi BE). */
  readonly slipFile = signal<File | null>(null);
  readonly form = createSessionForm(this.fb);

  readonly isFirstStep = computed(() => this.stepIndex() === 0);
  readonly isLastStep = computed(() => this.stepIndex() === this.steps.length - 1);
  readonly canGoNext = computed(() => {
    if (this.submitting()) {
      return false;
    }
    return this.stepIndex() < MAX_ENABLED_STEP_INDEX;
  });

  ngOnInit(): void {
    for (const control of this.processes.controls) {
      this.attachDailyPlanSync(control as FormGroup);
    }
    this.destroyRef.onDestroy(() => {
      for (const group of [...this.processDailySubs.keys()]) {
        this.detachDailyPlanSync(group);
      }
    });
  }

  isStepDisabled(index: number): boolean {
    return index > MAX_ENABLED_STEP_INDEX;
  }

  hourSlotLabels(): readonly string[] {
    return hourSlotsForShift(this.form.get('shift')?.value as Shift);
  }

  productionDateInvalid(): boolean {
    const control = this.form.controls['productionDate'];
    return !!control && control.invalid && control.touched;
  }

  orderStartDateInvalid(): boolean {
    const control = this.form.controls['orderStartDate'];
    return !!control && control.invalid && control.touched;
  }

  get processes(): FormArray {
    return processesArray(this.form);
  }

  processGroup(index: number): FormGroup {
    return this.processes.at(index) as FormGroup;
  }

  hoursOf(index: number): FormArray {
    return hourlyArray(this.processGroup(index));
  }

  addProcess(): void {
    const group = createProcessGroup(this.fb);
    this.processes.push(group);
    this.attachDailyPlanSync(group);
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  removeProcess(index: number): void {
    if (this.processes.length <= 1) {
      return;
    }
    const group = this.processes.at(index) as FormGroup;
    this.detachDailyPlanSync(group);
    this.processes.removeAt(index);
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  close(): void {
    void this.router.navigateByUrl('/session');
  }

  prevStep(): void {
    if (this.isFirstStep() || this.submitting()) {
      return;
    }
    this.stepIndex.update((i) => Math.max(0, i - 1));
  }

  nextStep(): void {
    if (!this.canGoNext()) {
      return;
    }
    if (this.stepIndex() === 0) {
      this.form.markAllAsTouched();
      this.form.updateValueAndValidity({ emitEvent: false });
      if (this.form.hasError('orderPlanMismatch')) {
        const sum = sumProcessDailyPlans(this.form);
        const orderTotal = Number(this.form.get('orderPlanTotal')?.value) || 0;
        this.toast.warning(
          'Kế hoạch không khớp',
          `Kế hoạch tổng lệnh (${orderTotal}) phải bằng tổng kế hoạch các công đoạn (${sum}).`,
        );
        return;
      }
      if (this.form.invalid) {
        this.toast.warning('Thiếu thông tin', 'Vui lòng hoàn tất thông tin & kế hoạch trước khi tiếp tục.');
        return;
      }
    }
    const next = this.stepIndex() + 1;
    if (next > MAX_ENABLED_STEP_INDEX) {
      return;
    }
    this.stepIndex.set(next);
  }

  onSlipFileChange(file: File | null): void {
    this.slipFile.set(file);
  }

  onSlipFileRotated(file: File): void {
    this.slipFile.set(file);
  }

  save(): void {
    // Bước 5 đang disable — không lưu.
  }

  private attachDailyPlanSync(group: FormGroup): void {
    this.detachDailyPlanSync(group);
    const sub = bindDailyPlanToHourly(group);
    sub.add(
      hourlyArray(group).valueChanges.subscribe(() => {
        this.form.updateValueAndValidity({ emitEvent: false });
      }),
    );
    this.processDailySubs.set(group, sub);
  }

  private detachDailyPlanSync(group: FormGroup): void {
    const sub = this.processDailySubs.get(group);
    if (sub) {
      sub.unsubscribe();
      this.processDailySubs.delete(group);
    }
  }
}
