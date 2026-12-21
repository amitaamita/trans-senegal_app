import { API_URL } from '../../../core/constants/api-url';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { NotificationService } from '../../../core/services/notification.service';
import { ReservationHoldService } from '../../../core/services/reservation-hold.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran de réservation, à l'adresse /passager/reservation/:trajetId (ex. /passager/reservation/7).
 * Il montre le résumé du trajet (Dakar → Saint-Louis, date, compagnie) et le PLAN DES SIÈGES
 * du bus : libres, réservés (retenus par quelqu'un en train de payer), occupés (vendus).
 * Awa clique sur le siège 12, puis « Procéder au paiement » : le serveur crée une réservation
 * PROVISOIRE et retient la place 10 minutes, le temps de payer. Ensuite on passe au paiement.
 * APPELLE LE SERVEUR : GET /api/trajets/{id}, GET /api/trajets/{id}/places,
 *                      GET /api/reservations/{id} (reprendre une réservation en attente),
 *                      POST /api/reservations (retenir la place)
 * DANS LE PARCOURS : après la recherche (/passager/recherche),
 *                    avant le paiement (/passager/paiement/:reservationId).
 */

// Adresse de base de l'API. L'écran utilise HttpClient directement ; le jeton est ajouté par l'intercepteur.
const API = API_URL;

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports.
@Component({
  selector: 'app-reservation',
  standalone: true,
  imports: [CommonModule],
  // Gabarit inline :
  // - lien « Retour aux résultats » (goBack) et résumé du trajet ;
  // - bandeau rouge si le trajet n'est plus réservable (déjà en cours ou terminé) ;
  // - le plan des sièges : une case par place, colorée par getSeatClass, avec une bulle d'aide
  //   (getSeatTooltip) ; un clic appelle selectSeat(place). Une allée est dessinée
  //   régulièrement dans la grille (@if (i % 10 === 5)) pour imiter le couloir du bus ;
  // - le résumé à droite et le bouton « Procéder au paiement » (confirmer), grisé tant
  //   qu'aucun siège n'est choisi.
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
      /* Téléphone : la grille prend la largeur de l'écran (plus de largeur minimale),
         les 10 places d'une rangée rétrécissent pour rester toutes visibles. */
      .seat-section { padding: 16px; }
      .seat-legend { gap: 10px 14px; margin-bottom: 16px; }
      .bus-aisle { margin: 0 12px; }
      .seat-grid { min-width: 0; grid-template-columns: repeat(5, minmax(0, 1fr)) 8px repeat(5, minmax(0, 1fr)); column-gap: 3px; row-gap: 6px; padding: 12px 4px; }
      .seat { width: 100%; height: auto; aspect-ratio: 3 / 4; border-radius: 7px 7px 4px 4px; box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.08); font-size: 0.75rem; }
    }
  `]
})
export class ReservationComponent implements OnInit {
  // trajet = infos du trajet ; places = liste des sièges avec leur statut ; selectedSeat = siège cliqué.
  // activeHoldId / pendingHold = la réservation provisoire en cours (place déjà retenue 10 min).
  // loading = chargement ; reserving = envoi de la réservation en cours.
  trajet: any;
  places: any[] = [];
  selectedSeat: any;
  private activeHoldId: number | null = null;
  private pendingHold: any = null;
  loading = true;
  reserving = false;

  // Le constructeur reçoit les outils : ActivatedRoute (lire l'adresse), Router (changer de page),
  // HttpClient (appels au serveur), NotificationService (toasts) et ReservationHoldService
  // (mémoire de la réservation provisoire).
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient,
    private ns: NotificationService,
    private reservationHold: ReservationHoldService
  ) {}

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // On lit le numéro du trajet dans l'adresse (/passager/reservation/7 → 7) et on envoie
  // GET /api/trajets/7 (subscribe = on écoute la réponse). À la réception :
  // on charge les sièges, et on regarde si une réservation provisoire est déjà en cours.
  // Erreur : toast « Trajet introuvable ».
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

  // Charge le plan des sièges : GET /api/trajets/{id}/places. Chaque place a un numéro
  // et un statut (LIBRE, RESERVEE, OCCUPEE) calculé par le serveur.
  // Puis on resélectionne la place déjà retenue s'il y en a une.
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

  // Cas d'Awa qui revient sur cet écran (bouton « Retour à la réservation » du paiement) :
  // ReservationHoldService a mémorisé sa réservation provisoire. On la redemande au serveur
  // (GET /api/reservations/{id}) et on vérifie qu'elle est toujours valable : même trajet,
  // statut EN_ATTENTE, et heure d'expiration (10 minutes) pas encore passée.
  // Valable : on la garde comme réservation active. Sinon (ou en cas d'erreur) : on l'oublie.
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

  // Remet en surbrillance le siège de la réservation provisoire (quand places et réservation sont chargées).
  private restoreSelectedSeat(): void {
    if (!this.activeHoldId || this.places.length === 0 || !this.pendingHold) return;
    this.selectedSeat = this.places.find(place => place.id === this.pendingHold.place.id);
  }

  // Classe CSS (donc couleur) d'un siège : sélectionné, occupé (vendu), réservé (retenu) ou libre.
  getSeatClass(place: any): string {
    if (this.selectedSeat?.id === place.id) return 'seat seat-selected';
    if (place.statut === 'OCCUPEE') return 'seat seat-occupee';
    if (place.statut === 'RESERVEE') return 'seat seat-reservee';
    return 'seat seat-libre';
  }

  // Texte de la bulle d'aide au survol d'un siège déjà pris (rien pour un siège libre ou choisi).
  getSeatTooltip(place: any): string | null {
    if (this.selectedSeat?.id === place.id) return null;
    if (place.statut === 'OCCUPEE') return `Place ${place.numero} déjà réservée`;
    if (place.statut === 'RESERVEE') return `Place ${place.numero} en cours de réservation`;
    return null;
  }

  // « get » = propriété calculée : vraie si le trajet n'est plus réservable
  // (statut différent de PLANIFIE, ou date de départ passée). Bloque les clics et le bouton.
  // Ce n'est qu'un guide : le serveur refuse de toute façon une réservation sur un trajet fermé.
  get trajetFerme(): boolean {
    if (!this.trajet) return false;
    return this.trajet.statut !== 'PLANIFIE' || new Date(this.trajet.dateDepart).getTime() < Date.now();
  }

  // Clic sur un siège.
  // - Trajet fermé : rien.
  // - Une place est déjà retenue (moins de 10 minutes) : on ne peut pas en changer ;
  //   un toast rappelle de reprendre le paiement.
  // - Siège non LIBRE : rien. Sinon il devient le siège sélectionné (rien n'est encore envoyé au serveur).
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

  // Clic sur « Procéder au paiement ».
  // - Si une place est déjà retenue et encore valable : on va directement au paiement de
  //   cette réservation (pas de nouvelle réservation).
  // - Sinon : POST /api/reservations avec { trajetId, placeId, moyenPaiement }.
  //   (moyenPaiement vaut 'WAVE' par défaut ici ; le vrai choix se fait sur l'écran de paiement.)
  //   Le serveur crée une réservation EN_ATTENTE qui bloque le siège pendant 10 minutes.
  //   Succès : on mémorise son numéro (ReservationHoldService.remember, pour pouvoir la libérer
  //   si la page est fermée), toast « Place retenue… », puis Router.navigate vers
  //   /passager/paiement/:reservationId.
  //   Erreur (ex. siège pris par quelqu'un d'autre une seconde avant) : toast avec le message
  //   du serveur. C'est le serveur qui garantit qu'un siège n'est jamais vendu deux fois.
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

  // Téléphone de la compagnie (affiché en lien « tel: » cliquable).
  getCompagnieTelephone(): string {
    return (this.trajet?.compagnie?.telephone || this.trajet?.telephoneCompagnie || '').trim();
  }

  // Clic sur « Retour aux résultats » : revient à /passager/recherche.
  goBack(): void { this.router.navigate(['/passager/recherche']); }
}
