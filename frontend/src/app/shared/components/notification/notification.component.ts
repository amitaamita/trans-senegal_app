import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService, Toast } from '../../../core/services/notification.service';

@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-container">
      @for (toast of toasts; track toast.id) {
        <div class="toast toast-{{toast.type}}">
          <span class="material-icons toast-icon">{{getIcon(toast.type)}}</span>
          <span class="toast-message">{{toast.message}}</span>
          <span class="material-icons toast-close" (click)="dismiss(toast.id)">close</span>
        </div>
      }
    </div>
  `,
  styles: [
    `.toast-icon { font-size: 22px; flex-shrink: 0; }
    .toast-success .toast-icon { color: var(--success); }
    .toast-error .toast-icon { color: var(--danger); }
    .toast-warning .toast-icon { color: var(--warning); }
    .toast-info .toast-icon { color: var(--info); }
    .toast-message { flex: 1; font-size: 0.875rem; color: var(--text-primary); }
    .toast-close { cursor: pointer; font-size: 18px; color: var(--text-muted); transition: var(--transition-fast); }
    .toast-close:hover { color: var(--text-primary); }`
  ]
})
export class NotificationComponent implements OnInit {
  toasts: Toast[] = [];

  constructor(private ns: NotificationService) {}

  ngOnInit(): void {
    this.ns.toasts$.subscribe(t => this.toasts = t);
  }

  getIcon(type: string): string {
    const map: Record<string, string> = { success: 'check_circle', error: 'error', warning: 'warning', info: 'info' };
    return map[type] || 'info';
  }

  dismiss(id: number): void {
    this.ns.toasts$.subscribe(t => this.toasts = t);
  }
}

