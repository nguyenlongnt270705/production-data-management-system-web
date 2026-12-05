import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { ApiRuleService } from '../../../core/services/api-rule.service';
import { readErrorMessage } from '../../../core/interceptors/interceptor.util';
import { ApiRuleDto } from '../../../core/models/api-rule.model';
import { AppHeader } from '../../../shared/components/app-header/app-header';
import { AppSidebar } from '../../../shared/components/app-sidebar/app-sidebar';
import { LoadingService } from '../../../shared/components/global-loading-indicator/loading.service';
import { ToastService } from '../../../shared/components/global-toast/toast.service';
import { InputText } from '../../../shared/components/input-text/input-text';

@Component({
  selector: 'app-api-rule-detail',
  imports: [AppHeader, AppSidebar, RouterLink, ReactiveFormsModule, InputText],
  templateUrl: './api-rule-detail.html',
  host: {
    class: 'block h-screen overflow-hidden',
  },
})
export class ApiRuleDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiRuleService = inject(ApiRuleService);
  private readonly loading = inject(LoadingService);
  private readonly toast = inject(ToastService);

  readonly ruleId = signal<number | null>(null);
  readonly locked = signal(false);

  readonly form = this.fb.group({
    httpMethod: this.fb.nonNullable.control({ value: '', disabled: true }),
    pathPattern: this.fb.nonNullable.control({ value: '', disabled: true }),
    permissionCode: this.fb.nonNullable.control({ value: '', disabled: true }),
    lockedLabel: this.fb.nonNullable.control({ value: '', disabled: true }),
    description: this.fb.nonNullable.control({ value: '', disabled: true }),
    createdBy: this.fb.nonNullable.control({ value: '', disabled: true }),
    createdDate: this.fb.nonNullable.control({ value: '', disabled: true }),
    modifiedBy: this.fb.nonNullable.control({ value: '', disabled: true }),
    modifiedDate: this.fb.nonNullable.control({ value: '', disabled: true }),
  });

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);
    if (!rawId || Number.isNaN(id)) {
      this.toast.error('Không hợp lệ', 'Không tìm thấy cấu hình API.');
      void this.router.navigateByUrl('/api-rule');
      return;
    }
    this.ruleId.set(id);
    this.loadDetail(id);
  }

  close(): void {
    void this.router.navigateByUrl('/api-rule');
  }

  openEdit(): void {
    const id = this.ruleId();
    if (id == null) {
      return;
    }
    if (this.locked()) {
      this.toast.warning('Không thể sửa', 'Quy tắc đã bị khóa.');
      return;
    }
    void this.router.navigateByUrl(`/api-rule/${id}/edit`);
  }

  private loadDetail(id: number): void {
    this.loading.show();
    this.apiRuleService
      .getById(id)
      .pipe(finalize(() => this.loading.hide()))
      .subscribe({
        next: (rule) => this.applyRule(rule),
        error: (error: unknown) => {
          this.toast.error('Tải thất bại', readErrorMessage(error));
          void this.router.navigateByUrl('/api-rule');
        },
      });
  }

  private applyRule(rule: ApiRuleDto): void {
    this.locked.set(!!rule.locked);
    this.form.patchValue({
      httpMethod: rule.httpMethod ?? '',
      pathPattern: rule.pathPattern ?? '',
      permissionCode: rule.permissionCode ?? '',
      lockedLabel: rule.locked ? 'Có' : 'Không',
      description: rule.description ?? '',
      createdBy: rule.createdBy ?? '',
      createdDate: this.formatDateTime(rule.createdDate),
      modifiedBy: rule.modifiedBy ?? '',
      modifiedDate: this.formatDateTime(rule.modifiedDate),
    });
  }

  private formatDateTime(value: string | null | undefined): string {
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
}
