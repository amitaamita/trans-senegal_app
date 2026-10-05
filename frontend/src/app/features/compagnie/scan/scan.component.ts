import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface ScanResult {
  statut: string;
  message: string;
  reservation?: { code: string; passager: string; trajet: string; };
}

interface ScanEntry {
  qrCode: string;
  statut: string;
  time: string;
}

@Component({
  selector: 'app-scan',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title">📷 Scanner un billet</h1>
        <p class="page-subtitle">Validez les billets des passagers</p>
      </div>

      <div class="scan-layout">
        <!-- Scan Input Card -->
        <div class="card scan-card stagger-2 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Saisie manuelle du code</h3>
          <form [formGroup]="form" (ngSubmit)="scanQr()" class="scan-form">
            <div class="form-group">
              <label>Code QR ou code billet</label>
              <input type="text" formControlName="qrCode" class="form-control" placeholder="Entrez le code QR du billet..." />
            </div>
            <button type="submit" class="btn btn-primary btn-block" [disabled]="scanning()">
              <span *ngIf="scanning()" class="mini-spinner"></span>
              <span *ngIf="!scanning()">🔍 Vérifier le billet</span>
            </button>
          </form>

          <!-- Result -->
          <div *ngIf="result()" class="result-box animate-scale-in" [ngClass]="getResultClass()">
            <div class="result-icon">{{ getResultIcon() }}</div>
            <div class="result-text">
              <h4>{{ result()!.message }}</h4>
              <p *ngIf="result()!.reservation">
                {{ result()!.reservation.code }} — {{ result()!.reservation.passager }}
              </p>
            </div>
          </div>
        </div>

        <!-- Scan History -->
        <div class="card history-card stagger-3 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Historique des scans</h3>
          <div *ngIf="scanHistory.length === 0" class="empty-history">
            <span style="font-size:32px;">📋</span>
            <p>Aucun scan effectué</p>
          </div>
          <div class="history-list">
            <div class="history-item" *ngFor="let h of scanHistory">
              <span class="history-status" [ngClass]="getStatusClass(h.statut)">{{ h.statut === 'VALID' ? '✓' : h.statut === 'DEJA_UTILISE' ? '⚠' : '✗' }}</span>
              <div class="history-info">
                <span class="history-code">{{ h.qrCode }}</span>
                <span class="history-time">{{ h.time }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 900px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 32px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .scan-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .scan-card, .history-card { padding: 28px; }
    .card-title { font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .scan-form { display: flex; flex-direction: column; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control {
      padding: 14px 18px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed);
      background: var(--bg-body, #f5f5f5); color: var(--text-primary); font-size: 15px; outline: none; transition: all 0.2s;
    }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .result-box { display: flex; align-items: center; gap: 16px; margin-top: 20px; padding: 20px; border-radius: 14px; }
    .result-box.valid { background: rgba(0,200,83,0.08); border: 1.5px solid rgba(0,200,83,0.3); }
    .result-box.invalid { background: rgba(244,67,54,0.08); border: 1.5px solid rgba(244,67,54,0.3); }
    .result-box.used { background: rgba(255,152,0,0.08); border: 1.5px solid rgba(255,152,0,0.3); }
    .result-icon { font-size: 36px; flex-shrink: 0; }
    .result-text h4 { margin: 0 0 4px 0; font-size: 15px; font-weight: 700; color: var(--text-primary); }
    .result-text p { margin: 0; font-size: 13px; color: var(--text-muted); }
    .empty-history { text-align: center; padding: 40px 20px; color: var(--text-secondary); }
    .empty-history p { margin-top: 10px; color: var(--text-secondary); font-weight: 600; }
    .history-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
    .history-item { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 10px; background: var(--bg-body, #f5f5f5); }
    .history-status { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 16px; flex-shrink: 0; }
    .history-status.s-valid { background: rgba(0,200,83,0.15); color: #00c853; }
    .history-status.s-invalid { background: rgba(244,67,54,0.15); color: #f44336; }
    .history-status.s-used { background: rgba(255,152,0,0.15); color: #ff9800; }
    .history-info { display: flex; flex-direction: column; gap: 2px; }
    .history-code { font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .history-time { font-size: 12px; color: var(--text-muted); }
    .mini-spinner { display: inline-block; width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .scan-layout { grid-template-columns: 1fr; } }
  `],
})
export class ScanComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  form = this.fb.group({ qrCode: ['', Validators.required] });
  scanning = signal(false);
  result = signal<ScanResult | null>(null);
  scanHistory: ScanEntry[] = [];

  private compagnieId = 1;

  scanQr(): void {
    const code = this.form.value.qrCode?.trim();
    if (!code) return;
    this.scanning.set(true);
    this.result.set(null);
    this.api.post<ScanResult>('/controle/scan', { qrCode: code, compagnieId: this.compagnieId }).subscribe({
      next: (data) => {
        this.scanning.set(false);
        this.result.set(data);
        this.scanHistory.unshift({ qrCode: code, statut: data.statut, time: new Date().toLocaleTimeString('fr-FR') });
        if (this.scanHistory.length > 20) this.scanHistory.pop();
      },
      error: () => { this.scanning.set(false); this.notify.error('Erreur lors du scan'); },
    });
  }

  getResultClass(): string {
    const s = this.result()?.statut;
    if (s === 'VALID') return 'valid';
    if (s === 'DEJA_UTILISE') return 'used';
    return 'invalid';
  }

  getResultIcon(): string {
    const s = this.result()?.statut;
    if (s === 'VALID') return '✅';
    if (s === 'DEJA_UTILISE') return '⚠️';
    return '❌';
  }

  getStatusClass(s: string): string {
    if (s === 'VALID') return 's-valid';
    if (s === 'DEJA_UTILISE') return 's-used';
    return 's-invalid';
  }
}
