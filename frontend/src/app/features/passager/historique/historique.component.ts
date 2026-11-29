import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran « Historique », à l'adresse /passager/historique.
 * Il liste toutes les réservations du passager connecté, sous forme de frise (timeline),
 * avec trois onglets de filtre : Tous, À venir, Passés.
 * APPELLE LE SERVEUR : GET /api/reservations/historique
 * DANS LE PARCOURS : accessible depuis le menu ou le bouton « Voir tout » du tableau de bord.
 *                    Après : clic sur une réservation → son billet (/passager/billet/:id).
 */

// Forme d'une réservation renvoyée par le serveur (avec son trajet, sa place et son billet).
interface Reservation {
  id: number;
  billetId?: number;
  code: string;
  statut: string;
  montantTotal: number;
  dateReservation: string;
  place: { numero: string };
  trajet: {
    id: number;
    gareDepart: { ville: string };
    gareArrivee: { ville: string };
    dateDepart: string;
    heureDepart?: string;
    compagnie?: { nomCompagnie: string };
  };
}

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports.
@Component({
  selector: 'app-historique',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  // Gabarit inline : les onglets (clic → activeTab.set(...)), un chargement grisé, un message
  // si la liste est vide, puis une carte par réservation (trajet, départ, date d'achat, siège,
  // compagnie). Un clic sur une carte appelle viewBillet().
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title"><span class="material-icons page-title-icon">history</span>Historique</h1>
        <p class="page-subtitle">Vos réservations passées et à venir</p>
      </div>

      <!-- Filter Tabs -->
      <div class="filter-tabs stagger-2 animate-fade-in-up" style="opacity:0">
        <button class="tab" *ngFor="let tab of tabs" [class.active]="activeTab() === tab.id" (click)="activeTab.set(tab.id)">
          {{ tab.label }}
          <span class="tab-count" *ngIf="tab.id === 'tous'">{{ reservations().length }}</span>
        </button>
      </div>

      <!-- Loading -->
      <div *ngIf="loading()" class="shimmer-list animate-fade-in-up" style="opacity:0">
        <div class="shimmer-card" style="height:120px;margin-bottom:16px;" *ngFor="let i of [1,2,3]"></div>
      </div>

      <!-- Empty State -->
      <div *ngIf="!loading() && filtered().length === 0" class="empty-state animate-fade-in-up" style="opacity:0">
        <span class="material-icons empty-icon">inbox</span>
        <h3>Aucune réservation</h3>
        <p>{{ activeTab() === 'tous' ? 'Vous n\'avez pas encore de réservation' : 'Aucune réservation dans cette catégorie' }}</p>
        <a routerLink="/passager/recherche" class="btn btn-primary" style="margin-top:20px;"><span class="material-icons">search</span>Rechercher un trajet</a>
      </div>

      <!-- Timeline -->
      <div class="timeline" *ngIf="!loading() && filtered().length > 0">
        <div class="timeline-item"
          *ngFor="let r of filtered(); let i = index"
          [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'"
          style="opacity:0"
          (click)="viewBillet(r.billetId)"
        >
          <div class="timeline-dot" [ngClass]="getDotClass(r.statut)"></div>
          <div class="timeline-line"></div>
          <div class="card timeline-card">
            <div class="card-top">
              <div>
                <span class="card-code">{{ r.code }}</span>
                <span class="badge" [ngClass]="getStatusClass(r.statut)">{{ getStatusLabel(r.statut) }}</span>
                <span class="badge badge-trip-finished" *ngIf="isTripFinished(r.trajet.dateDepart)">Trajet terminé</span>
              </div>
              <div class="card-price">{{ r.montantTotal | number:'1.0-0':'fr-FR' }} FCFA</div>
            </div>
            <div class="card-route">
              <span class="city">{{ r.trajet.gareDepart.ville }}</span>
              <span class="arrow">→</span>
              <span class="city">{{ r.trajet.gareArrivee.ville }}</span>
            </div>
            <div class="card-meta">
              <span><span class="material-icons">event</span>Départ : {{ r.trajet.dateDepart | date:'d MMM yyyy' }} à {{ formatHeure(r.trajet.heureDepart) || (r.trajet.dateDepart | date:'HH:mm') }}</span>
              <span><span class="material-icons">history</span>Achat : {{ r.dateReservation | date:'d MMM yyyy à HH:mm' }}</span>
              <span><span class="material-icons">event_seat</span>Siège {{ r.place.numero }}</span>
            </div>
            <div class="card-footer">
              <span class="company">{{ r.trajet.compagnie?.nomCompagnie }}</span>
              <span class="view-link">Voir le billet →</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 720px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 28px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .filter-tabs { display: flex; gap: 8px; margin-bottom: 28px; flex-wrap: wrap; }
    .tab { padding: 8px 20px; border-radius: 10px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-card, #fff); color: var(--text-secondary); font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
    .tab:hover { border-color: var(--primary, #1a73e8); color: var(--primary, #1a73e8); }
    .tab.active { background: var(--primary, #1a73e8); color: var(--btn-primary-text, #fff); border-color: var(--primary, #1a73e8); }
    .tab-count { background: rgba(255,255,255,0.25); padding: 1px 8px; border-radius: 6px; font-size: 12px; }
    .tab:not(.active) .tab-count { background: var(--bg-body, #f0f0f0); }
    .timeline { position: relative; padding-left: 28px; }
    .timeline-item { position: relative; margin-bottom: 24px; }
    .timeline-dot { position: absolute; left: -36px; top: 28px; width: 12px; height: 12px; border-radius: 50%; border: 2px solid; z-index: 1; }
    .timeline-dot.dot-confirmed { background: rgba(0,200,83,0.2); border-color: #00c853; }
    .timeline-dot.dot-pending { background: rgba(255,152,0,0.2); border-color: #ff9800; }
    .timeline-dot.dot-cancelled { background: rgba(244,67,54,0.2); border-color: #f44336; }
    .timeline-line { position: absolute; left: -31px; top: 44px; bottom: -24px; width: 2px; background: var(--border-light, #e8eaed); }
    .timeline-item:last-child .timeline-line { display: none; }
    .timeline-card { cursor: pointer; transition: all 0.25s; padding: 20px 24px; }
    .timeline-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.1); }
    .card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .card-code { font-weight: 800; font-size: 15px; color: var(--text-primary); margin-right: 10px; }
    .card-price { font-weight: 800; font-size: 17px; color: var(--primary, #1a73e8); }
    .card-route { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
    .city { font-size: 17px; font-weight: 700; color: var(--text-primary); }
    .arrow { color: var(--text-muted); font-size: 18px; }
    .card-meta { display: flex; gap: 16px; flex-wrap: wrap; font-size: 13px; color: var(--text-muted); margin-bottom: 12px; }
    .card-meta > span { display: inline-flex; align-items: center; gap: 5px; }
    .card-meta .material-icons { font-size: 16px; color: var(--primary, #1a73e8); }
    .card-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid var(--border-light, #e8eaed); }
    .company { font-size: 13px; color: var(--text-secondary); }
    .view-link { font-size: 13px; font-weight: 700; color: var(--primary, #1a73e8); }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-warning { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .badge-trip-finished { margin-left: 6px; background: var(--bg-primary); color: var(--text-secondary); }
    .empty-state { text-align: center; padding: 80px 20px; }
    .empty-state .empty-icon { font-size: 56px; margin-bottom: 16px; color: var(--text-muted); }
    .empty-state h3 { color: var(--text-primary); margin-bottom: 8px; }
    .empty-state p { color: var(--text-secondary); }
    .shimmer-card { border-radius: 16px; background: linear-gradient(90deg, var(--bg-card,#f0f0f0) 25%, rgba(0,0,0,0.06) 50%, var(--bg-card,#f0f0f0) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
    .shimmer-list { display: flex; flex-direction: column; gap: 16px; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
    @media (max-width: 768px) { .card-meta { flex-direction: column; gap: 6px; } }
  `],
})
export class HistoriqueComponent implements OnInit {
  // inject() récupère les services : Router (changer de page), ApiService, NotificationService.
  private router = inject(Router);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  // signal() = une valeur surveillée par Angular : quand elle change (.set), l'écran se met à jour.
  // loading = chargement en cours ; reservations = liste reçue ; activeTab = onglet choisi.
  loading = signal(true);
  reservations = signal<Reservation[]>([]);
  activeTab = signal<string>('tous');

  // Les trois onglets de filtre affichés en haut de la page.
  tabs = [
    { id: 'tous', label: 'Tous' },
    { id: 'avenir', label: 'À venir' },
    { id: 'passes', label: 'Passés' },
  ];

  // computed() = une valeur calculée à partir d'autres signals, recalculée automatiquement.
  // Dès qu'on change d'onglet, la liste filtrée se met à jour :
  // « À venir » = départ dans le futur, « Passés » = départ déjà passé, « Tous » = tout.
  filtered = computed(() => {
    const now = new Date();
    const list = this.reservations();
    if (this.activeTab() === 'avenir') return list.filter(r => new Date(r.trajet.dateDepart) >= now);
    if (this.activeTab() === 'passes') return list.filter(r => new Date(r.trajet.dateDepart) < now);
    return list;
  });

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // Il envoie GET /api/reservations/historique (subscribe = on écoute la réponse).
  // Le serveur identifie le passager grâce au jeton et ne renvoie que ses propres réservations.
  // Erreur : toast « Erreur de chargement ».
  ngOnInit(): void {
    this.api.get<Reservation[]>('/reservations/historique').subscribe({
      next: (data) => { this.reservations.set(data || []); this.loading.set(false); },
      error: () => { this.notify.error('Erreur de chargement'); this.loading.set(false); },
    });
  }

  // Clic sur une réservation : ouvre son billet s'il existe (une réservation non payée n'en a pas).
  viewBillet(billetId?: number): void {
    if (billetId) this.router.navigate(['/passager/billet', billetId]);
  }

  /** « 11:30:00 » → « 11:30 » (affichage sans les secondes) */
  formatHeure(heure?: string): string {
    return heure ? heure.substring(0, 5) : '';
  }

  // Vrai si le départ est passé : affiche le badge « Trajet terminé ».
  isTripFinished(dateDepart: string): boolean {
    return !!dateDepart && new Date(dateDepart).getTime() <= Date.now();
  }

  // Couleur du badge selon le statut de la réservation : CONFIRMEE (payée, vert),
  // EN_ATTENTE (siège retenu, pas encore payé, orange), ANNULEE (rouge).
  getStatusClass(s: string): string {
    if (s === 'CONFIRMEE') return 'badge-success';
    if (s === 'EN_ATTENTE') return 'badge-warning';
    if (s === 'ANNULEE') return 'badge-danger';
    return 'badge-info';
  }

  // Couleur du point de la frise, selon le même statut.
  getDotClass(s: string): string {
    if (s === 'CONFIRMEE') return 'dot-confirmed';
    if (s === 'EN_ATTENTE') return 'dot-pending';
    return 'dot-cancelled';
  }

  // Texte lisible du statut (CONFIRMEE → « Confirmée »…).
  getStatusLabel(s: string): string {
    const map: Record<string, string> = { CONFIRMEE: 'Confirmée', EN_ATTENTE: 'En attente', ANNULEE: 'Annulée', PAYEE: 'Payée' };
    return map[s] || s;
  }
}
