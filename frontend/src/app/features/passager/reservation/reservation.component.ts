import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { NotificationService } from '../../../core/services/notification.service';
import { ReservationHoldService } from '../../../core/services/reservation-hold.service';

const API = 'http://localhost:8080/api';

@Component({
  selector: 'app-reservation',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <a class="back-link animate-fade-in" (click)="goBack()">
        <span class="material-icons">arrow_back</span>Retour aux résultats
      </a>

      @if (trajet) {
        <div class="reservation-layout">
          <div class="reservation-main">
            <div class="trip-summary card animate-fade-in-up">
              <div class="trip-route">
                <div class="trip-point">
                  <div class="trip-dot"></div>
                  <div>
                    <div class="trip-city">{{trajet.gareDepart?.ville}}</div>
                    <div class="trip-gare">{{trajet.gareDepart?.nom}} - {{trajet.heureDepart | slice:0:5}}</div>
                  </div>
                </div>
                <div class="trip-connector">
                  <div class="trip-line"></div>
                  <span class="material-icons">directions_bus</span>
                  <div class="trip-line"></div>
                </div>
                <div class="trip-point">
                  <div class="trip-dot arrival"></div>
                  <div class="text-right">
                    <div class="trip-city">{{trajet.gareArrivee?.ville}}</div>
                    <div class="trip-gare">{{trajet.gareArrivee?.nom}}</div>
                  </div>
                </div>
              </div>
              <div class="trip-meta">
                <span><span class="material-icons">event</span>{{trajet.dateDepart | date:'d MMM yyyy'}}</span>
                <span><span class="material-icons">schedule</span>{{trajet.dureeEstimee || 0}} min</span>
                <div class="trip-company">
                  <div class="company-name-row">
                    <span class="material-icons">business</span>
                    <span>{{trajet.compagnie?.nomCompagnie || 'Compagnie'}}</span>
                  </div>
                  <a *ngIf="getCompagnieTelephone()" [href]="'tel:' + getCompagnieTelephone()" class="company-phone-sub">
                    <span class="material-icons">call</span>
                    <span>{{getCompagnieTelephone()}}</span>
                  </a>
                </div>
              </div>
            </div>

            @if (trajetFerme) {
              <div class="closed-banner animate-fade-in-up">
                <span class="material-icons">block</span>
                <span>{{ trajet.statut === 'EN_COURS' ? 'Ce trajet est déjà en cours.' : 'Ce trajet est terminé.' }} Il n'est plus possible de le réserver.</span>
              </div>
            }

            <div class="seat-section card animate-fade-in-up stagger-2" [class.closed]="trajetFerme">
              <h3><span class="material-icons">event_seat</span>Sélectionnez votre place</h3>
              <div class="seat-legend">
                <div class="legend-item"><div class="legend-dot libre"></div>Libre</div>
                <div class="legend-item"><div class="legend-dot reservee"></div>Réservée</div>
                <div class="legend-item"><div class="legend-dot occupee"></div>Occupée</div>
                <div class="legend-item"><div class="legend-dot selected"></div>Sélectionnée</div>
              </div>
              <div class="bus-container">
                <div class="bus-driver">
                  <span class="material-icons">drive_eta</span>
                  <span>{{trajet.chauffeur ? (trajet.chauffeur.prenom + ' ' + trajet.chauffeur.nom) : 'Chauffeur non affecté'}}</span>
                </div>
                <div class="bus-aisle"></div>
                    <div class="seat-grid">
                  @for (place of places; track place.id; let i = $index) {
                      @if (i % 10 === 5) { <div class="seat-aisle"></div> }
                    <div
                      class="seat"
                      [class]="getSeatClass(place)"
                      (click)="selectSeat(place)"
                      [attr.data-tip]="getSeatTooltip(place)"
                      [attr.data-tip-side]="i % 10 >= 5 ? 'left' : 'right'"
                      [attr.aria-label]="getSeatTooltip(place) || ('Place ' + place.numero)"
                    >{{place.numero}}</div>
                  }
                </div>
                <p *ngIf="places.length === 0" class="no-seats">Aucune place configurée pour ce véhicule.</p>
              </div>
            </div>
          </div>

          <div class="reservation-sidebar">
            <div class="summary-card card animate-fade-in-up stagger-3">
              <h3>Résumé de la réservation</h3>
              <div class="summary-row"><span>Trajet</span><span>{{trajet.code}}</span></div>
              <div class="summary-row"><span>Départ</span><span>{{trajet.gareDepart?.ville}}</span></div>
              <div class="summary-row"><span>Arrivée</span><span>{{trajet.gareArrivee?.ville}}</span></div>
              <div class="summary-row"><span>Date</span><span>{{trajet.dateDepart | date:'dd/MM/yyyy'}}</span></div>
              <div class="summary-row" [class.highlight]="selectedSeat">
                <span>Place</span><span>{{selectedSeat ? '#' + selectedSeat.numero : '-'}}</span>
              </div>
              <hr>
              <div class="summary-row total"><span>Total</span><span>{{(trajet.prix || 0) | number:'1.0-0'}} FCFA</span></div>
              <button class="btn btn-primary btn-block btn-lg" [disabled]="!selectedSeat || reserving || trajetFerme" (click)="confirmer()">
                @if (reserving) { <span class="spinner spinner-sm" style="border-color:rgba(255,255,255,.3);border-top-color:#fff;"></span> }
                @else if (trajetFerme) { Trajet non réservable }
                @else { Procéder au paiement }
              </button>
            </div>
          </div>
        </div>
      } @else if (loading) {
        <div style="padding:60px;text-align:center;"><div class="spinner"></div></div>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-flex; align-items: center; gap: 6px; color: var(--text-secondary); cursor: pointer; margin-bottom: 24px; font-size: 0.938rem; transition: var(--transition-fast); }
    .back-link:hover { color: var(--primary); }
    .back-link .material-icons { font-size: 20px; }
    .reservation-layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 24px; align-items: start; }
    .trip-summary { padding: 28px; }
    .trip-route { display: flex; align-items: center; gap: 20px; margin-bottom: 20px; }
    .trip-point { display: flex; align-items: center; gap: 12px; flex: 1; }
    .trip-dot { width: 14px; height: 14px; border-radius: 50%; background: var(--primary); flex-shrink: 0; }
    .trip-dot.arrival { background: var(--secondary); }
    .trip-city { font-weight: 700; font-size: 1.125rem; }
    .trip-gare { font-size: 0.875rem; color: var(--text-secondary); margin-top: 2px; }
    .text-right { text-align: right; }
    .trip-connector { display: flex; flex-direction: column; align-items: center; gap: 4px; flex-shrink: 0; }
    .trip-line { width: 40px; height: 2px; background: var(--border); }
    .trip-connector .material-icons { color: var(--primary); font-size: 24px; }
    .trip-meta { display: flex; gap: 24px; flex-wrap: wrap; align-items: center; }
    .trip-meta > span { display: flex; align-items: center; gap: 6px; font-size: 0.875rem; color: var(--text-secondary); }
    .trip-meta .material-icons { font-size: 18px; color: var(--primary); }
    .trip-company { margin-left: auto; display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
    .company-name-row { display: flex; align-items: center; gap: 6px; font-size: 0.875rem; color: var(--text-secondary); }
    .company-name-row .material-icons { font-size: 18px; color: var(--primary); }
    .company-phone-sub { display: inline-flex; align-items: center; gap: 4px; font-size: 0.813rem; font-weight: 600; color: var(--primary); text-decoration: none; transition: opacity 0.2s; }
    .company-phone-sub:hover { text-decoration: underline; opacity: 0.85; }
    .company-phone-sub .material-icons { font-size: 15px; color: var(--primary); }
    .seat-section { padding: 28px; }
    .seat-section.closed .seat-grid { opacity: 0.55; pointer-events: none; }
    .closed-banner { display: flex; align-items: center; gap: 10px; margin: 20px 0; padding: 14px 18px; border-radius: var(--radius-sm); background: var(--danger-light); border: 1px solid var(--danger); color: var(--danger-text); font-size: 0.938rem; font-weight: 500; }
    .closed-banner .material-icons { font-size: 20px; }
    .seat-section h3 { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-size: 1.125rem; margin-bottom: 20px; }
    .seat-section h3 .material-icons { color: var(--primary); }
    .seat-legend { display: flex; gap: 20px; margin-bottom: 24px; flex-wrap: wrap; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 0.813rem; color: var(--text-secondary); }
    .legend-dot { width: 16px; height: 16px; border-radius: 4px; }
    .legend-dot.libre { background: var(--success-light); border: 2px solid var(--success); }
    .legend-dot.reservee { background: var(--warning-light); border: 2px solid var(--warning); }
    .legend-dot.occupee { background: var(--danger-light); border: 2px solid var(--danger); }
    .legend-dot.selected { background: var(--primary); border: 2px solid var(--primary); }
    .bus-container { width: 100%; max-width: 760px; margin: 0 auto; overflow-x: auto; }
    .bus-driver { display: flex; align-items: center; gap: 8px; padding: 12px 16px; background: var(--bg-primary); border-radius: var(--radius-sm) var(--radius-sm) 0 0; font-size: 0.875rem; color: var(--text-secondary); }
    .bus-driver .material-icons { color: var(--text-muted); }
    .bus-driver small { margin-left: 4px; color: var(--text-muted); }
    .bus-aisle { height: 8px; background: var(--border); margin: 0 28px; }
    .seat-grid { display: grid; width: 100%; min-width: 468px; box-sizing: border-box; grid-template-columns: repeat(5, 44px) 12px repeat(5, 44px); justify-content: center; column-gap: 4px; row-gap: 10px; align-items: center; padding: 20px 2px; background: var(--bg-primary); border-radius: 0 0 var(--radius-sm) var(--radius-sm); }
    .seat { width: 44px; height: 56px; min-height: 0; border-radius: 11px 11px 6px 6px; box-shadow: inset 0 -5px 0 rgba(0, 0, 0, 0.08); }
    .seat-grid .seat-aisle { width: 100%; height: 100%; margin: 0; background: transparent; }
    .seat-aisle-in-grid { visibility: hidden; }
    .no-seats { padding: 24px; text-align: center; color: var(--text-secondary); }
    .summary-card { padding: 24px; position: sticky; top: 90px; }
    .summary-card h3 { font-family: var(--font-display); font-size: 1.125rem; margin-bottom: 20px; }
    .summary-row { display: flex; justify-content: space-between; padding: 10px 0; font-size: 0.938rem; }
    .summary-row span:first-child { color: var(--text-secondary); }
    .summary-row.highlight { color: var(--primary); font-weight: 600; }
    .summary-row.total { font-size: 1.125rem; font-weight: 700; }
    .summary-row.total span:last-child { color: var(--primary); font-family: var(--font-display); }
    .summary-card hr { border: none; border-top: 1px solid var(--border-light); margin: 8px 0; }
    @media (max-width: 900px) {
      .reservation-layout { grid-template-columns: minmax(0, 1fr); }
      .summary-card { position: static; }
    }
    @media (max-width: 600px) {
      .seat-grid { grid-template-columns: repeat(5, 44px) 12px repeat(5, 44px); column-gap: 4px; row-gap: 8px; padding: 16px 2px; }
      .seat { width: 44px; height: 56px; }
      .seat { font-size: 0.75rem; }
    }
  `]
})
export class ReservationComponent implements OnInit {
  trajet: any;
  places: any[] = [];
  selectedSeat: any;
  private activeHoldId: number | null = null;
  private pendingHold: any = null;
  loading = true;
  reserving = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient,
    private ns: NotificationService,
    private reservationHold: ReservationHoldService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.params['trajetId'];
    this.http.get<any>(`${API}/trajets/${id}`).subscribe({
      next: (data) => {
        this.trajet = data;
        this.loadPlaces(id);
        this.restorePendingReservation(Number(id));
      },
      error: () => { this.loading = false; this.ns.error('Trajet introuvable'); }
    });
  }

  loadPlaces(trajetId: number): void {
    this.http.get<any[]>(`${API}/trajets/${trajetId}/places`).subscribe({
      next: (data) => {
        this.places = data;
        this.loading = false;
        this.restoreSelectedSeat();
      },
      error: () => { this.loading = false; }
    });
  }

  private restorePendingReservation(trajetId: number): void {
    const reservationId = this.reservationHold.currentReservationId();
    if (!reservationId) return;

    this.http.get<any>(`${API}/reservations/${reservationId}`).subscribe({
      next: (reservation) => {
        const active = reservation.trajet?.id === trajetId
          && reservation.statut === 'EN_ATTENTE'
          && reservation.dateExpiration
          && new Date(reservation.dateExpiration).getTime() > Date.now();
        if (!active) {
          this.reservationHold.clear();
          return;
        }

        this.activeHoldId = reservation.id;
        this.pendingHold = reservation;
        this.restoreSelectedSeat();
      },
      error: () => this.reservationHold.clear(),
    });
  }

  private restoreSelectedSeat(): void {
    if (!this.activeHoldId || this.places.length === 0 || !this.pendingHold) return;
    this.selectedSeat = this.places.find(place => place.id === this.pendingHold.place.id);
  }

  getSeatClass(place: any): string {
    if (this.selectedSeat?.id === place.id) return 'seat seat-selected';
    if (place.statut === 'OCCUPEE') return 'seat seat-occupee';
    if (place.statut === 'RESERVEE') return 'seat seat-reservee';
    return 'seat seat-libre';
  }

  getSeatTooltip(place: any): string | null {
    if (this.selectedSeat?.id === place.id) return null;
    if (place.statut === 'OCCUPEE') return `Place ${place.numero} déjà réservée`;
    if (place.statut === 'RESERVEE') return `Place ${place.numero} en cours de réservation`;
    return null;
  }

  get trajetFerme(): boolean {
    if (!this.trajet) return false;
    return this.trajet.statut !== 'PLANIFIE' || new Date(this.trajet.dateDepart).getTime() < Date.now();
  }

  selectSeat(place: any): void {
    if (this.trajetFerme) return;
    if (this.activeHoldId && this.pendingHold?.dateExpiration
        && new Date(this.pendingHold.dateExpiration).getTime() > Date.now()) {
      if (place.id !== this.selectedSeat?.id) {
        this.ns.info('Votre place est retenue pendant 10 minutes. Reprenez le paiement pour la conserver.');
      }
      return;
    }
    if (place.statut !== 'LIBRE') return;
    this.selectedSeat = place;
  }

  confirmer(): void {
    if (!this.selectedSeat || this.trajetFerme) return;
    if (this.activeHoldId && this.pendingHold?.dateExpiration
        && new Date(this.pendingHold.dateExpiration).getTime() > Date.now()) {
      this.router.navigate(['/passager/paiement', this.activeHoldId]);
      return;
    }

    this.activeHoldId = null;
    this.pendingHold = null;
    this.reserving = true;
    this.http.post<any>(`${API}/reservations`, {
      trajetId: this.trajet.id,
      placeId: this.selectedSeat.id,
      moyenPaiement: 'WAVE'
    }).subscribe({
      next: (res) => {
        this.activeHoldId = res.id;
        this.pendingHold = res;
        this.reservationHold.remember(res.id);
        this.ns.success('Place retenue provisoirement pendant 10 minutes');
        this.router.navigate(['/passager/paiement', res.id]);
      },
      error: (e) => { this.ns.error(e.error?.message || 'Erreur'); this.reserving = false; }
    });
  }

  getCompagnieTelephone(): string {
    return (this.trajet?.compagnie?.telephone || this.trajet?.telephoneCompagnie || '').trim();
  }

  goBack(): void { this.router.navigate(['/passager/recherche']); }
}
