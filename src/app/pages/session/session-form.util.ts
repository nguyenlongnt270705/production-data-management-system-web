import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Subscription } from 'rxjs';

import { SessionProcessPlan } from '../../core/models/session.model';

export function emptyHourlyPlans(): number[] {
  return Array.from({ length: 12 }, () => 0);
}

/** Tổng 12 ô kế hoạch giờ → Kế hoạch (dailyPlan). */
export function sumHourlyPlans(hourly: FormArray): number {
  return hourly.controls.reduce((sum, control) => sum + (Number(control.value) || 0), 0);
}

export function syncDailyPlanFromHourly(processGroup: FormGroup): void {
  const hourly = hourlyArray(processGroup);
  processGroup.get('dailyPlan')?.setValue(sumHourlyPlans(hourly), { emitEvent: false });
}

/**
 * Kế hoạch = tổng kế hoạch giờ; không nhập tay.
 * Gọi khi tạo process group mới / patch form.
 */
export function bindDailyPlanToHourly(processGroup: FormGroup): Subscription {
  const hourly = hourlyArray(processGroup);
  syncDailyPlanFromHourly(processGroup);
  return hourly.valueChanges.subscribe(() => syncDailyPlanFromHourly(processGroup));
}

export function createProcessGroup(fb: FormBuilder, seed?: Partial<SessionProcessPlan>): FormGroup {
  const hourly = seed?.hourlyPlans?.length === 12 ? [...seed.hourlyPlans] : emptyHourlyPlans();
  const initialDaily =
    seed?.hourlyPlans?.length === 12
      ? hourly.reduce((sum, value) => sum + (Number(value) || 0), 0)
      : Number(seed?.dailyPlan ?? 0);
  return fb.group({
    processName: fb.nonNullable.control(seed?.processName ?? '', [
      Validators.required,
      Validators.maxLength(50),
    ]),
    dailyPlan: fb.nonNullable.control(
      { value: initialDaily, disabled: true },
      { validators: [Validators.required, Validators.min(0)] },
    ),
    hourlyPlans: fb.array(
      hourly.map(
        (value) =>
          new FormControl(value, {
            nonNullable: true,
            validators: [Validators.required, Validators.min(0)],
          }),
      ),
    ),
  });
}

/** Kế hoạch tổng lệnh = tổng Kế hoạch (tổng giờ) của mọi công đoạn. */
export function orderPlanMatchesProcessDailyPlansValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const orderTotal = Number(control.get('orderPlanTotal')?.value) || 0;
    const processes = control.get('processes');
    if (!(processes instanceof FormArray)) {
      return null;
    }
    const processSum = processes.controls.reduce((sum, process) => {
      return sum + (Number(process.get('dailyPlan')?.value) || 0);
    }, 0);
    if (orderTotal === processSum) {
      return null;
    }
    return { orderPlanMismatch: { orderTotal, processSum } };
  };
}

export function sumProcessDailyPlans(form: FormGroup): number {
  return processesArray(form).controls.reduce((sum, process) => {
    return sum + (Number(process.get('dailyPlan')?.value) || 0);
  }, 0);
}

export function createSessionForm(fb: FormBuilder): FormGroup {
  const today = startOfToday();
  return fb.group(
    {
      productionType: fb.nonNullable.control('SMT', [Validators.required]),
      lineCode: fb.nonNullable.control('', [Validators.required, Validators.maxLength(20)]),
      productionDate: fb.control<Date | null>(today, [Validators.required]),
      shift: fb.nonNullable.control('DAY', [Validators.required]),
      productName: fb.nonNullable.control('', [Validators.required, Validators.maxLength(150)]),
      orderCodeShort: fb.nonNullable.control('', [Validators.required, Validators.maxLength(50)]),
      orderCodeFull: fb.nonNullable.control('', [Validators.required, Validators.maxLength(50)]),
      orderStartDate: fb.control<Date | null>(today, [Validators.required]),
      orderPlanTotal: fb.nonNullable.control(0, [Validators.required, Validators.min(0)]),
      templateType: fb.nonNullable.control('FIXED', [Validators.required]),
      processes: fb.array([createProcessGroup(fb)]),
    },
    { validators: [orderPlanMatchesProcessDailyPlansValidator()] },
  );
}

export function processesArray(form: FormGroup): FormArray {
  return form.get('processes') as FormArray;
}

export function hourlyArray(processGroup: FormGroup): FormArray {
  return processGroup.get('hourlyPlans') as FormArray;
}

export function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
