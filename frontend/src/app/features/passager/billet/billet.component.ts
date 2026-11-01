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
    compagnieTelephone?: string;
    telephoneCompagnie?: string;
    telephone?: string;
    numeroAgrement?: string;
    matricule?: string;
    immatriculation?: string;
    matriculeVehicule?: string;
    immatriculationVehicule?: string;
    typeVehicule?: string;
    nbPlaces?: number;
    nbPlacesVehicule?: number;
  };
  compagnie?: {
    id?: number;
    nom?: string;
    nomCompagnie?: string;
    telephone?: string;
    numeroAgrement?: string;
    email?: string;
  };
  vehicule?: {
    id?: number;
    matricule?: string;
    immatriculation?: string;
    type?: string;
    nbPlaces?: number;
    marque?: string;
    modele?: string;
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
        <h1 class="page-title"><span class="material-icons page-title-icon">confirmation_number</span>Mon Billet</h1>
      </div>

      <!-- Loading -->
      <div *ngIf="loading()" class="shimmer-wrap animate-fade-in-up" style="opacity:0">
        <div class="shimmer-card" style="height:400px;border-radius:20px;"></div>
      </div>

      <!-- Error -->
      <div *ngIf="!loading() && !billet()" class="empty-state animate-fade-in-up" style="opacity:0">
        <span class="material-icons empty-icon">description</span>
        <h3>Billet introuvable</h3>
        <p>Veuillez vérifier le lien de votre billet</p>
      </div>

      <!-- Ticket -->
      <div *ngIf="!loading() && billet()" class="billet-ticket stagger-2 animate-fade-in-up" style="opacity:0">
        <div class="ticket-header">
          <div class="ticket-company-block">
            <div class="ticket-company">{{ billet()!.trajet.compagnie }}</div>
            <div class="ticket-company-contact" *ngIf="getCompagnieTelephone()">
              <span class="material-icons contact-icon">call</span>
              <a [href]="'tel:' + getCompagnieTelephone()" class="company-phone-link">{{ getCompagnieTelephone() }}</a>
            </div>
          </div>
          <div class="ticket-code">{{ billet()!.reservation.code }}</div>
        </div>

        <div class="ticket-divider"></div>

        <div class="ticket-route">
          <div class="route-point">
            <div class="route-dot departure"></div>
            <div class="route-city">{{ billet()!.trajet.gareDepart }}</div>
            <div class="route-time">{{ billet()!.trajet.dateDepart | date:'d MMM yyyy' }} à {{ billet()!.trajet.heureDepart | slice:0:5 }}</div>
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
            <span class="detail-value">{{ billet()!.passager.prenom }} {{ billet()!.passager.nom }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Siège</span>
            <span class="detail-value seat-num">N° {{ billet()!.place.numero }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Prix</span>
            <span class="detail-value price">{{ billet()!.montant | number:'1.0-0':'fr-FR' }} FCFA</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Statut</span>
            <span class="badge" [ngClass]="getStatusClass(billet()!.statut)">{{ getStatusLabel(billet()!.statut) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Véhicule (Matricule)</span>
            <span class="detail-value vehicule-plate">{{ getVehiculeMatricule() || 'Non assigné' }}</span>
            <div class="vehicule-subtext" *ngIf="getVehiculeType() || getVehiculeNbPlaces()">
              <span class="vehicule-badge" *ngIf="getVehiculeType()"><span class="material-icons">directions_bus</span>{{ formatVehiculeType(getVehiculeType()) }}</span>
              <span class="vehicule-badge places-badge" *ngIf="getVehiculeNbPlaces()"><span class="material-icons">event_seat</span>{{ getVehiculeNbPlaces() }} places</span>
            </div>
          </div>
          <div class="detail-item" *ngIf="billet()!.dateEmission">
            <span class="detail-label">Émis le</span>
            <span class="detail-value">{{ billet()!.dateEmission | date:'d MMM yyyy à HH:mm' }}</span>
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
            <span class="material-icons">print</span> Imprimer
          </button>
          <a [routerLink]="['/passager/suivi', billet()!.trajet.id]" class="btn btn-outline">
            <span class="material-icons">location_on</span> Suivre mon bus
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
    .ticket-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 24px 28px 16px; }
    .ticket-company-block { display: flex; flex-direction: column; gap: 4px; }
    .ticket-company { font-size: 20px; font-weight: 800; color: var(--primary, #1a73e8); }
    .ticket-company-contact { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--text-muted); }
    .contact-icon { font-size: 15px; vertical-align: -3px; color: var(--primary); }
    .company-phone-link { color: var(--text-secondary); text-decoration: none; transition: color 0.2s; }
    .ticket-code { font-size: 14px; font-weight: 700; color: var(--text-primary); background: var(--bg-elevated, var(--bg-secondary)); padding: 4px 12px; border-radius: 8px; border: 1px solid var(--border); }
    .ticket-divider { height: 1px; background: var(--border-light, #e8eaed); margin: 0 28px; position: relative; }
    .ticket-divider::before, .ticket-divider::after { content: ''; position: absolute; top: -10px; width: 20px; height: 20px; border-radius: 50%; background: var(--bg-primary, #f5f5f5); }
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
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .vehicule-plate { font-size: 15px; font-weight: 800; color: var(--text-primary); letter-spacing: 0.5px; }
    .vehicule-subtext { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; }
    .vehicule-badge { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; color: var(--primary, #1a73e8); background: rgba(26,115,232,0.08); padding: 2px 8px; border-radius: 6px; }
    .vehicule-badge .material-icons { font-size: 14px; }
    .vehicule-badge.places-badge { color: #00897b; background: rgba(0,137,123,0.08); }
    .empty-state { text-align: center; padding: 80px 20px; }
    .empty-icon { font-size: 48px; margin-bottom: 16px; color: var(--text-muted); }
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

  getCompagnieTelephone(): string {
    const b = this.billet();
    if (!b) return '';
    return (b.compagnie?.telephone || b.trajet?.compagnieTelephone || b.trajet?.telephoneCompagnie || b.trajet?.telephone || '').trim();
  }

  getVehiculeMatricule(): string {
    const b = this.billet();
    if (!b) return '';
    return (
      b.vehicule?.matricule ||
      b.vehicule?.immatriculation ||
      b.trajet?.matricule ||
      b.trajet?.immatriculation ||
      b.trajet?.matriculeVehicule ||
      b.trajet?.immatriculationVehicule ||
      ''
    ).trim();
  }

  getVehiculeType(): string {
    const b = this.billet();
    if (!b) return '';
    return (b.vehicule?.type || b.trajet?.typeVehicule || '').trim();
  }

  getVehiculeNbPlaces(): number | null {
    const b = this.billet();
    if (!b) return null;
    return b.vehicule?.nbPlaces ?? b.trajet?.nbPlaces ?? b.trajet?.nbPlacesVehicule ?? null;
  }

  formatVehiculeType(type: string): string {
    if (!type) return '';
    const map: Record<string, string> = {
      BUS: 'Bus',
      MINIBUS: 'Minibus',
      CAR: 'Car'
    };
    return map[type.toUpperCase()] || type;
  }

  print(): void { window.print(); }

  getStatusClass(s: string): string {
    if (s === 'VALIDE') return 'badge-success';
    if (s === 'UTILISE') return 'badge-info';
    if (s === 'ANNULE') return 'badge-danger';
    if (s === 'EXPIRE') return 'badge-danger';
    return 'badge-info';
  }

  getStatusLabel(s: string): string {
    const map: Record<string, string> = { VALIDE: 'Validé', UTILISE: 'Utilisé', ANNULE: 'Annulé', EXPIRE: 'Expiré' };
    return map[s] || s;
  }
}
