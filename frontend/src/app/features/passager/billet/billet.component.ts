import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface BilletData {
  id: number;
  montant: number;
  code: string;
  qrCode: string;
  statut: string;
  dateEmission: string;
  dateValidation: string;
  reservation: {
    code: string;
    montantTotal: number;
    dateReservation: string;
  };
  passager: {
    nom: string;
    prenom: string;
    email: string;
  };
  trajet: {
    id: number; 
    code: string;
    gareDepart: string;
    gareArrivee: string;
    dateDepart: string;
    heureDepart: string;
    prix: number;
    compagnie: string;
  };
  place: {
    numero: string;
    rangee: number;
    colonne: number;
    estCoteFenetre: boolean;
  };
}

@Component({
  selector: 'app-billet',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title">🎫 Mon Billet</h1>
      </div>

      <!-- Loading -->
      <div *ngIf="loading()" class="shimmer-wrap animate-fade-in-up" style="opacity:0">
        <div class="shimmer-card" style="height:400px;border-radius:20px;"></div>
      </div>

      <!-- Error -->
      <div *ngIf="!loading() && !billet()" class="empty-state animate-fade-in-up" style="opacity:0">
        <div class="empty-icon">📄</div>
        <h3>Billet introuvable</h3>
        <p>Veuillez vérifier le lien de votre billet</p>
      </div>

      <!-- Ticket -->
      <div *ngIf="!loading() && billet()" class="billet-ticket stagger-2 animate-fade-in-up" style="opacity:0">
        <div class="ticket-header">
          <div class="ticket-company">{{ billet()!.trajet.compagnie }}</div>
          <div class="ticket-code">{{ billet()!.reservation.code }}</div>
        </div>

        <div class="ticket-divider"></div>

        <div class="ticket-route">
          <div class="route-point">
            <div class="route-dot departure"></div>
            <div class="route-city">{{ billet()!.trajet.gareDepart }}</div>
            <div class="route-time">{{ billet()!.trajet.dateDepart | date:'dd MMM yyyy' }} · {{ billet()!.trajet.heureDepart }}</div>
          </div>
          <div class="route-line"></div>
          <div class="route-point">
            <div class="route-dot arrival"></div>
            <div class="route-city">{{ billet()!.trajet.gareArrivee }}</div>
          </div>
        </div>

        <div class="ticket-details">
          <div class="detail-item">
            <span class="detail-label">Passager</span>
            <span class="detail-value">{{ billet()!.passager.nom }} {{ billet()!.passager.prenom }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Siège</span>
            <span class="detail-value seat-num">N° {{ billet()!.place.numero }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Prix</span>
            <span class="detail-value price">{{ billet()!.montant | number:'fr-FR' }} FCFA</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Statut</span>
            <span class="badge" [ngClass]="getStatusClass(billet()!.statut)">{{ getStatusLabel(billet()!.statut) }}</span>
          </div>
        </div>

        <div class="ticket-divider"></div>

        <div class="ticket-qr">
          <img *ngIf="billet()!.qrCode" [src]="'data:image/png;base64,' + billet()!.qrCode" alt="QR Code" class="qr-image" />
          <div *ngIf="!billet()!.qrCode" class="qr-placeholder">QR</div>
          <div class="qr-text">Scannez ce code pour valider</div>
        </div>

        <div class="ticket-actions">
          <button class="btn btn-primary" (click)="print()">
            <span style="margin-right:6px;">🖨️</span> Imprimer
          </button>
          <a [routerLink]="['/passager/suivi', billet()!.trajet.id]" class="btn btn-outline">
            <span style="margin-right:6px;">📍</span> Suivre mon bus
          </a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 560px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 28px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0; }
    .billet-ticket {
      background: var(--bg-card, #fff); border-radius: 20px; overflow: hidden;
      box-shadow: 0 8px 32px rgba(0,0,0,0.08); position: relative;
    }
    .ticket-header { display: flex; justify-content: space-between; align-items: center; padding: 24px 28px 16px; }
    .ticket-company { font-size: 20px; font-weight: 800; color: var(--primary, #1a73e8); }
    .ticket-code { font-size: 14px; font-weight: 700; color: var(--text-muted); background: var(--bg-body, #f5f5f5); padding: 4px 12px; border-radius: 8px; }
    .ticket-divider { height: 1px; background: var(--border-light, #e8eaed); margin: 0 28px; position: relative; }
    .ticket-divider::before, .ticket-divider::after { content: ''; position: absolute; top: -10px; width: 20px; height: 20px; border-radius: 50%; background: var(--bg-body, #f5f5f5); }
    .ticket-divider::before { left: -38px; }
    .ticket-divider::after { right: -38px; }
    .ticket-route { display: flex; align-items: center; gap: 16px; padding: 24px 28px; }
    .route-point { flex: 1; }
    .route-dot { width: 14px; height: 14px; border-radius: 50%; margin-bottom: 10px; }
    .route-dot.departure { background: var(--primary, #1a73e8); }
    .route-dot.arrival { background: #00c853; }
    .route-city { font-size: 18px; font-weight: 800; color: var(--text-primary); }
    .route-time { font-size: 13px; color: var(--text-muted); margin-top: 4px; }
    .route-line { flex: 0.6; height: 2px; background: var(--border-light, #e8eaed); position: relative; top: -10px; }
    .ticket-details { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 20px 28px; }
    .detail-item { display: flex; flex-direction: column; gap: 4px; }
    .detail-label { font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; }
    .detail-value { font-size: 15px; font-weight: 700; color: var(--text-primary); }
    .seat-num { background: var(--primary, #1a73e8); color: #fff; padding: 2px 10px; border-radius: 6px; display: inline-block; width: fit-content; }
    .price { color: var(--primary, #1a73e8); font-size: 17px; }
    .ticket-qr { display: flex; flex-direction: column; align-items: center; padding: 20px 28px; }
    .qr-image { width: 140px; height: 140px; border-radius: 12px; }
    .qr-placeholder { width: 140px; height: 140px; border: 2px dashed var(--border-light, #e8eaed); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px; color: var(--text-muted); }
    .qr-text { font-size: 12px; color: var(--text-muted); margin-top: 10px; }
    .ticket-actions { display: flex; gap: 12px; padding: 0 28px 28px; justify-content: center; }
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; display: inline-block; width: fit-content; }
    .badge-success { background: rgba(0,200,83,0.12); color: #00c853; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .empty-state { text-align: center; padding: 80px 20px; }
    .empty-icon { font-size: 48px; margin-bottom: 16px; }
    .empty-state h3 { color: var(--text-primary); margin-bottom: 8px; }
    .empty-state p { color: var(--text-secondary); }
    .shimmer-card { background: linear-gradient(90deg, var(--bg-card,#f0f0f0) 25%, rgba(0,0,0,0.06) 50%, var(--bg-card,#f0f0f0) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  `],
})
export class BilletComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  loading = signal(true);
  billet = signal<BilletData | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.api.get<BilletData>(`/billets/${id}`).subscribe({
      next: (data) => { this.billet.set(data); this.loading.set(false); },
      error: () => { this.notify.error('Billet introuvable'); this.loading.set(false); },
    });
  }

  print(): void { window.print(); }

  getStatusClass(s: string): string {
    if (s === 'VALIDE') return 'badge-success';
    if (s === 'UTILISE') return 'badge-info';
    if (s === 'ANNULE') return 'badge-danger';
    return 'badge-info';
  }

  getStatusLabel(s: string): string {
    const map: Record<string, string> = { VALIDE: 'Validé', UTILISE: 'Utilisé', ANNULE: 'Annulé' };
    return map[s] || s;
  }
}
