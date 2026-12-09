import { Injectable, NgZone, inject, signal } from '@angular/core';
import { Observable, Subject, finalize, share } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ProductionLine, Shift } from '../models/session.model';
import { AuthService } from './auth.service';

/** Phiếu của line trong ngày + ca vừa đổi (duyệt, khóa / mở khóa…) → màn chart tải lại. */
export interface SessionChange {
  lineCode: ProductionLine;
  productionDate: string;
  shift: Shift;
}

export type RealtimeStatus = 'off' | 'connecting' | 'live';

const PING_MS = 25_000;
const MIN_RETRY_MS = 2_000;
const MAX_RETRY_MS = 30_000;

/**
 * Kết nối WebSocket /ws (BE: SessionUpdatesHandler).
 * - Mở kết nối khi có màn đang nghe, đóng khi không còn ai nghe.
 * - Gửi access token ở tin nhắn đầu; ping định kỳ để proxy không cắt kết nối rảnh.
 * - Mất kết nối / server khởi động lại → tự kết nối lại (chờ tăng dần 2s → 30s).
 *   Token hết hạn: lần gọi API kế tiếp của màn sẽ refresh token, lần kết nối lại sau dùng token mới.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly auth = inject(AuthService);
  private readonly zone = inject(NgZone);

  readonly status = signal<RealtimeStatus>('off');

  private socket: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryMs = MIN_RETRY_MS;
  private active = false;
  private readonly changes$ = new Subject<SessionChange>();

  /** Dùng chung 1 kết nối cho mọi màn đang nghe. */
  readonly sessionChanges$: Observable<SessionChange> = new Observable<SessionChange>((subscriber) => {
    const sub = this.changes$.subscribe(subscriber);
    this.start();
    return () => sub.unsubscribe();
  }).pipe(
    finalize(() => this.stop()),
    share(),
  );

  private start(): void {
    if (this.active) {
      return;
    }
    this.active = true;
    this.connect();
  }

  private stop(): void {
    this.active = false;
    this.clearTimers();
    this.socket?.close(1000);
    this.socket = null;
    this.status.set('off');
  }

  private connect(): void {
    const token = this.auth.accessToken();
    if (!this.active || !token) {
      this.scheduleRetry();
      return;
    }
    this.status.set('connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url());
    } catch {
      this.scheduleRetry();
      return;
    }
    this.socket = socket;

    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token }));
    socket.onmessage = (event) => this.onMessage(event.data);
    socket.onclose = () => {
      if (this.socket === socket) {
        this.socket = null;
        this.clearTimers();
        this.status.set(this.active ? 'connecting' : 'off');
        this.scheduleRetry();
      }
    };
  }

  private onMessage(raw: unknown): void {
    let message: { type?: string } & Partial<SessionChange>;
    try {
      message = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (message.type === 'ready') {
      this.retryMs = MIN_RETRY_MS;
      this.status.set('live');
      this.pingTimer = setInterval(() => this.socket?.send(JSON.stringify({ type: 'ping' })), PING_MS);
      return;
    }
    if (message.type === 'session-changed' && message.lineCode && message.productionDate && message.shift) {
      const change: SessionChange = {
        lineCode: message.lineCode,
        productionDate: message.productionDate,
        shift: message.shift,
      };
      // WebSocket callback có thể chạy ngoài zone → đưa về zone để signal / view cập nhật.
      this.zone.run(() => this.changes$.next(change));
    }
  }

  private scheduleRetry(): void {
    if (!this.active || this.retryTimer) {
      return;
    }
    const delay = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, MAX_RETRY_MS);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }

  private clearTimers(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  /** wsUrl '/ws' → ws(s)://<host hiện tại>/ws (đi qua proxy / reverse proxy cùng origin). */
  private url(): string {
    const configured = environment.wsUrl || '/ws';
    if (/^wss?:\/\//.test(configured)) {
      return configured;
    }
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${scheme}//${location.host}${configured}`;
  }
}
