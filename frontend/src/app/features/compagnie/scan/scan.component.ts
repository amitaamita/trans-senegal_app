import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface ScanResult {
  statut: string;
  message: string;
  reservation?: { code: string; passager: string; trajet: string; };
  placeNumero?: number;
}

interface ScanEntry {
  qrCode: string;
  statut: string;
  time: string;
  passager?: string;
  siege?: number;
}

@Component({
  selector: 'app-scan',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title"><span class="material-icons page-title-icon">qr_code_scanner</span>Scanner un billet</h1>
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
              <span *ngIf="!scanning()" class="btn-label"><span class="material-icons">search</span>Vérifier le billet</span>
            </button>
          </form>

          <!-- Result -->
          <div *ngIf="result()" class="result-box animate-scale-in" [ngClass]="getResultClass()">
            <span class="material-icons result-icon">{{ getResultIcon() }}</span>
            <div class="result-text">
              <h4>{{ result()!.message }}</h4>
              <p *ngIf="result()!.reservation">
                {{ result()!.reservation.code }} — {{ result()!.reservation.passager }}<ng-container *ngIf="result()!.placeNumero"> · Siège {{ result()!.placeNumero }}</ng-container>
              </p>
            </div>
          </div>
        </div>

        <!-- Scan History -->
        <div class="card history-card stagger-3 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Historique des scans</h3>
          <div *ngIf="scanHistory.length === 0" class="empty-history">
            <span class="material-icons empty-history-icon">history</span>
            <p>Aucun scan effectué</p>
          </div>
          <div class="history-list">
            <div class="history-item" *ngFor="let h of scanHistory">
              <span class="history-status" [ngClass]="getStatusClass(h.statut)"><span class="material-icons">{{ (h.statut === 'VALID' || h.statut === 'VALIDE') ? 'check' : h.statut === 'DEJA_UTILISE' ? 'priority_high' : 'close' }}</span></span>
              <div class="history-info">
                <span class="history-code">{{ h.qrCode }}</span>
                <span *ngIf="h.passager" class="history-passager">{{ h.passager }}<ng-container *ngIf="h.siege"> · Siège {{ h.siege }}</ng-container></span>
                <span class="history-time">{{ h.time }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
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
      background: var(--bg-secondary, #f5f5f5); color: var(--text-primary); font-size: 15px; outline: none; transition: all 0.2s;
    }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .result-box { display: flex; align-items: center; gap: 16px; margin-top: 20px; padding: 20px; border-radius: 14px; }
    .result-box.valid { background: rgba(0,200,83,0.12); border: 1.5px solid rgba(0,200,83,0.35); }
    .result-box.invalid { background: rgba(244,67,54,0.12); border: 1.5px solid rgba(244,67,54,0.35); }
    .result-box.used { background: rgba(255,152,0,0.12); border: 1.5px solid rgba(255,152,0,0.35); }
    .result-icon { font-size: 36px; flex-shrink: 0; }
    .result-box.valid .result-icon { color: var(--success); }
    .result-box.invalid .result-icon { color: var(--danger); }
    .result-box.used .result-icon { color: var(--warning); }
    .btn-label { display: inline-flex; align-items: center; gap: 6px; }
    .btn-label .material-icons { font-size: 20px; }
    .empty-history-icon { font-size: 36px; color: var(--text-muted); }
    .history-status .material-icons { font-size: 18px; }
    .result-text h4 { margin: 0 0 4px 0; font-size: 15px; font-weight: 700; color: var(--text-primary); }
    .result-text p { margin: 0; font-size: 13px; color: var(--text-secondary); }
    .empty-history { text-align: center; padding: 40px 20px; color: var(--text-secondary); }
    .empty-history p { margin-top: 10px; color: var(--text-secondary); font-weight: 600; }
    .history-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
    .history-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--bg-elevated, var(--bg-secondary));
      border: 1px solid var(--border);
      transition: all 0.2s;
    }
    .history-item:hover {
      border-color: var(--primary, #1a73e8);
    }
    .history-status { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 16px; flex-shrink: 0; }
    .history-status.s-valid { background: rgba(0,200,83,0.15); color: var(--success-text); }
    .history-status.s-invalid { background: rgba(244,67,54,0.15); color: var(--danger); }
    .history-status.s-used { background: rgba(255,152,0,0.15); color: var(--warning-text); }
    .history-info { display: flex; flex-direction: column; gap: 3px; }
    .history-code { font-size: 14px; font-weight: 700; color: var(--text-primary); letter-spacing: 0.3px; }
    .history-passager { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .history-time { font-size: 12px; color: var(--text-secondary); }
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

  scanQr(): void {
    const code = this.form.value.qrCode?.trim();
    if (!code) return;
    this.scanning.set(true);
    this.result.set(null);
    this.api.post<ScanResult>('/controle/scan', { qrCode: code }).subscribe({
      next: (data) => {
        this.scanning.set(false);
        this.result.set(data);
        // Un billet déjà utilisé est signalé dans le résultat, mais n'entre pas dans l'historique
        if (data.statut === 'DEJA_UTILISE') return;
        this.scanHistory.unshift({
          qrCode: code,
          statut: data.statut,
          time: new Date().toLocaleTimeString('fr-FR'),
          passager: data.reservation?.passager,
          siege: data.placeNumero,
        });
        if (this.scanHistory.length > 20) this.scanHistory.pop();
      },
      error: (err) => { 
        this.scanning.set(false); 
        const msg = err?.error?.message || 'Erreur lors du scan';
        this.notify.error(msg); 
      },
    });
  }

  getResultClass(): string {
    const s = this.result()?.statut;
    if (s === 'VALID' || s === 'VALIDE') return 'valid';
    if (s === 'DEJA_UTILISE') return 'used';
    return 'invalid';
  }

  getResultIcon(): string {
    const s = this.result()?.statut;
    if (s === 'VALID' || s === 'VALIDE') return 'check_circle';
    if (s === 'DEJA_UTILISE') return 'warning';
    return 'cancel';
  }

  getStatusClass(s: string): string {
    if (s === 'VALID' || s === 'VALIDE') return 's-valid';
    if (s === 'DEJA_UTILISE') return 's-used';
    return 's-invalid';
  }
}
