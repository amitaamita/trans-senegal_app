import { API_URL } from '../../../core/constants/api-url';
import { Component, OnInit } from '@angular/core';                                                                                                                                                               import { CommonModule } from '@angular/common';                                                                                                                                                               import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';                                                                                                                                                               import { Router, ActivatedRoute } from '@angular/router';                                                                                                                                                               import { HttpClient } from '@angular/common/http';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran « Rechercher un trajet », à l'adresse /passager/recherche.
 * Awa choisit la ville de départ (Dakar), la ville d'arrivée (Saint-Louis) et, si elle veut,
 * une date ; elle clique « Rechercher » et voit les trajets trouvés (heure, places libres, prix).
 * Le bouton « Réserver » d'un trajet l'emmène au choix du siège.
 * APPELLE LE SERVEUR : GET /api/trajets/disponibles (pour remplir les listes de villes),
 *                      POST /api/trajets/recherche (la recherche elle-même)
 * DANS LE PARCOURS : après le tableau de bord (/passager),
 *                    avant la réservation (/passager/reservation/:trajetId).
 */

// Adresse de base de l'API. L'écran utilise HttpClient directement ; le jeton est ajouté par l'intercepteur.
const API = API_URL;

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports
// (ReactiveFormsModule pour le formulaire réactif).
@Component({
  selector: 'app-recherche',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // Gabarit inline : le formulaire (relié à form par [formGroup], envoi → search()).
  // Dans chaque liste, la ville déjà choisie dans l'autre liste est grisée ([disabled]) :
  // on ne peut pas choisir Dakar → Dakar. Le bouton ⇄ appelle swapVilles().
  // Ensuite : cartes grisées pendant la recherche, puis une carte par trajet trouvé
  // (bouton « Réserver » → reserve(t.id), désactivé si le trajet est déjà parti),
  // ou le message « Aucun trajet trouvé ».
  template: `
    <div class="page-container">
      <div class="search-hero animate-fade-in">
        <h1 class="page-title" style="color:#fff;margin-bottom:4px;">Rechercher un trajet</h1>
        <p style="color:rgba(255,255,255,0.8);margin-bottom:24px;">Trouvez votre prochain voyage interurbain au Sénégal</p>
        <form class="search-form card" [formGroup]="form" (ngSubmit)="search()">
          <div class="search-fields">
            <div class="form-group">
              <label class="form-label">Ville de départ</label>
              <select class="form-select" formControlName="villeDepart">
                <option value="">Choisir...</option>
                @for (v of villes; track v) {
                  <option [value]="v" [disabled]="v === form.value.villeArrivee">{{v}}</option>
                }
              </select>
            </div>
            <div class="search-swap">
              <button type="button" class="btn-icon-swap" (click)="swapVilles()" title="Inverser départ et arrivée" aria-label="Inverser la ville de départ et la ville d'arrivée">
                <span class="material-icons">swap_horiz</span>
              </button>
            </div>
            <div class="form-group">
              <label class="form-label">Ville d'arrivée</label>
              <select class="form-select" formControlName="villeArrivee">
                <option value="">Choisir...</option>
                @for (v of villes; track v) {
                  <option [value]="v" [disabled]="v === form.value.villeDepart">{{v}}</option>
                }
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Date</label>
              <input class="form-control" type="date" formControlName="dateDepart">
            </div>
            <button class="btn btn-primary btn-lg search-btn" type="submit" [disabled]="searching">
              <span class="material-icons">search</span>Rechercher
            </button>
          </div>
        </form>
      </div>

      @if (searching) {
        <div class="results-grid" style="margin-top:32px;">
          @for (i of [1,2,3]; track i) {
            <div class="card" style="height:160px;"><div class="shimmer" style="height:100%;border-radius:var(--radius);"></div></div>
          }
        </div>
      } @else if (trajets.length > 0) {
        <div class="results-header animate-fade-in-up">
          <h2>{{trajets.length}} trajet(s) trouvé(s)</h2>
        </div>
        <div class="results-grid">
          @for (t of trajets; track t.id; let i = $index) {
            <div class="trajet-card card stagger-{{(i%6)+1}} animate-fade-in-up">
              <div class="trajet-top">
                <span class="badge badge-primary">{{t.code}}</span>
                <span class="badge" [class]="t.statut === 'PLANIFIE' ? 'badge-success' : 'badge-info'">{{t.statut}}</span>
              </div>
              <div class="trajet-route">
                <div class="route-city">
                  <span class="city-name">{{t.gareDepart?.ville || 'Départ'}}</span>
                  <span class="city-gare">{{t.gareDepart?.nom || ''}}</span>
                </div>
                <div class="route-connector">
                  <div class="route-dot"></div>
                  <div class="route-line"></div>
                  <div class="route-dots">
                    <span class="material-icons">directions_bus</span>
                  </div>
                  <div class="route-line"></div>
                  <div class="route-dot"></div>
                </div>
                <div class="route-city text-right">
                  <span class="city-name">{{t.gareArrivee?.ville || 'Arrivée'}}</span>
                  <span class="city-gare">{{t.gareArrivee?.nom || ''}}</span>
                </div>
              </div>
              <div class="trajet-info">
                <div class="info-item">
                  <span class="material-icons">schedule</span>
                  <span>{{(t.heureDepart | slice:0:5) || (t.dateDepart | date:'HH:mm') || '--:--'}}</span>
                </div>
                <div class="info-item">
                  <span class="material-icons">event</span>
                  <span>{{t.dateDepart | date:'d MMM'}}</span>
                </div>
                <div class="info-item">
                  <span class="material-icons">event_seat</span>
                  <span>{{t.nbPlacesDisponible ?? '?'}} places<span *ngIf="getTypeVehiculeLabel(t.typeVehicule) as type"> · {{type}}</span></span>
                </div>
              </div>
              <div class="trajet-bottom">
                <div class="trajet-price">
                  <span class="price-amount">{{(t.prix || 0) | number:'1.0-0'}}</span>
                  <span class="price-currency">FCFA</span>
                </div>
                <button class="btn btn-primary" (click)="reserve(t.id)" [disabled]="isPastTrip(t)" [class.disabled]="isPastTrip(t)">
                  {{isPastTrip(t) ? 'Trajet passé' : 'Réserver'}}
                </button>
              </div>
            </div>
          }
        </div>
      } @else if (searched) {
        <div class="empty-state animate-fade-in">
          <span class="material-icons">search_off</span>
          <h3>Aucun trajet trouvé</h3>
          <p>Essayez avec d'autres villes ou une autre date</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .search-hero {
      background: var(--gradient-dark); padding: 40px 32px; border-radius: var(--radius-lg);
      position: relative; overflow: hidden; margin-bottom: 8px;
    }
    .search-hero::before {
      content: ''; position: absolute; width: 300px; height: 300px;
      background: radial-gradient(circle, rgba(var(--primary-rgb),0.2), transparent 70%);
      top: -150px; right: -50px; border-radius: 50%;
    }
    .search-form { background: var(--bg-card); padding: 28px; position: relative; z-index: 1; }
    .search-fields { display: flex; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
    .search-fields .form-group { flex: 1; min-width: 160px; margin-bottom: 0; }
    .search-swap { display: flex; align-items: center; padding-bottom: 4px; }
    .btn-icon-swap {
      width: 42px; height: 42px; border-radius: 50%; border: 2px solid var(--border);
      background: var(--bg-primary); cursor: pointer; display: flex;
      align-items: center; justify-content: center; transition: var(--transition);
      color: var(--primary);
    }
    .btn-icon-swap:hover { background: var(--primary); color: #fff; border-color: var(--primary); transform: rotate(180deg); }
    .search-btn { min-width: 160px; margin-bottom: 0; }
    .results-header { margin: 28px 0 16px; }
    .results-header h2 { font-family: var(--font-display); font-size: 1.125rem; color: var(--text-secondary); }
    .results-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 20px; }
    .trajet-card { padding: 24px; }
    .trajet-card:hover { transform: translateY(-4px); box-shadow: var(--shadow-lg); }
    .trajet-top { display: flex; justify-content: space-between; margin-bottom: 20px; }
    .trajet-route { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; }
    .route-city { flex: 1; }
    .city-name { display: block; font-weight: 700; font-size: 1.063rem; color: var(--text-primary); }
    .city-gare { display: block; font-size: 0.813rem; color: var(--text-secondary); margin-top: 2px; }
    .text-right { text-align: right; }
    .route-connector { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .route-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--primary); }
    .route-line { width: 24px; height: 2px; background: var(--border); }
    .route-dots .material-icons { color: var(--primary); font-size: 20px; }
    .trajet-info { display: flex; gap: 20px; padding: 14px 0; border-top: 1px solid var(--border-light); border-bottom: 1px solid var(--border-light); margin-bottom: 16px; }
    .info-item { display: flex; align-items: center; gap: 6px; font-size: 0.875rem; color: var(--text-secondary); }
    .info-item .material-icons { font-size: 18px; color: var(--primary); }
    .trajet-bottom { display: flex; align-items: center; justify-content: space-between; }
    .trajet-price { display: flex; align-items: baseline; gap: 4px; }
    .price-amount { font-family: var(--font-display); font-size: 1.5rem; font-weight: 800; color: var(--primary); }
    .price-currency { font-size: 0.875rem; color: var(--text-secondary); font-weight: 500; }
    @media (max-width: 768px) {
      .search-hero { padding: 24px 16px; }
      .search-form { padding: 16px; }
      .search-swap { display: none; }
      .results-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class RechercheComponent implements OnInit {
  // villes = choix des listes déroulantes ; trajets = résultats ;
  // searching = recherche en cours ; searched = une recherche a déjà été faite (pour le message vide).
  villes: string[] = [];
  form: FormGroup;
  trajets: any[] = [];
  searching = false;
  searched = false;

  // Le constructeur reçoit FormBuilder (fabriquer le formulaire), HttpClient (appels au serveur)
  // et Router (changer de page). Le formulaire (FormGroup) a 3 champs, sans Validators :
  // les contrôles sont faits à la main dans search().
  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router
  ) {
    this.form = this.fb.group({
      villeDepart: [''],
      villeArrivee: [''],
      dateDepart: ['']
    });
  }

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // GET /api/trajets/disponibles renvoie les trajets encore réservables ; on en extrait
  // la liste des villes (départ et arrivée), sans doublons (new Set) et triée par ordre alphabétique.
  // Ainsi on ne propose que des villes où il existe vraiment un trajet.
  // subscribe = on écoute la réponse ; en cas d'erreur, les listes restent vides.
  ngOnInit(): void {
    this.http.get<any[]>(`${API}/trajets/disponibles`).subscribe({
      next: (trajets) => {
        const villes = trajets.flatMap(t => [t.villeDepart, t.villeArrivee])
          .filter((ville): ville is string => !!ville && ville.trim().length > 0);
        this.villes = [...new Set(villes)].sort((a, b) => a.localeCompare(b));
      },
      error: () => { this.villes = []; }
    });
  }

  // Clic sur le bouton ⇄ : échange la ville de départ et la ville d'arrivée.
  swapVilles(): void {
    const d = this.form.get('villeDepart')!.value;
    const a = this.form.get('villeArrivee')!.value;
    this.form.patchValue({ villeDepart: a, villeArrivee: d });
  }

  // Clic sur « Rechercher » (envoi du formulaire).
  // On ne cherche pas si une ville manque ou si départ = arrivée.
  // Sinon : POST /api/trajets/recherche avec { villeDepart, villeArrivee, dateDepart }.
  // Le serveur filtre les trajets réservables selon ces critères et renvoie la liste.
  // Erreur : la liste est vidée (message « Aucun trajet trouvé »).
  search(): void {
    const v = this.form.value;
    if (!v.villeDepart || !v.villeArrivee || v.villeDepart === v.villeArrivee) return;
    this.searching = true;
    this.searched = true;
    this.http.post<any[]>(`${API}/trajets/recherche`, v).subscribe({
      next: (data) => { this.trajets = data; this.searching = false; },
      error: () => { this.trajets = []; this.searching = false; }
    });
  }

  // Vrai si le départ du trajet est dans le futur.
  private isFutureTrip = (trajet: any): boolean => {
    const dateDepart = new Date(trajet.dateDepart).getTime();
    return Number.isFinite(dateDepart) && dateDepart > Date.now();
  };

  // Vrai si le trajet est déjà parti : le bouton affiche « Trajet passé » et est désactivé.
  isPastTrip(trajet: any): boolean {
    return !this.isFutureTrip(trajet);
  }

  // Clic sur « Réserver » : Router.navigate ouvre /passager/reservation/7 (7 = numéro du trajet).
  reserve(trajetId: number): void { this.router.navigate(['/passager', 'reservation', trajetId]); }

  // Traduit le type de véhicule en texte lisible (BUS → « Bus »), affiché à côté des places.
  getTypeVehiculeLabel(type: string | undefined): string {
    switch (type) {
      case 'BUS': return 'Bus';
      case 'MINIBUS': return 'Minibus';
      case 'CAR': return 'Car';
      default: return '';
    }
  }
}
