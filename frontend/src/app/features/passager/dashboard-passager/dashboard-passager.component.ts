import { API_URL } from '../../../core/constants/api-url';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Le tableau de bord du passager, à l'adresse /passager (page d'accueil après connexion).
 * Il dit « Bienvenue, Awa », affiche 3 chiffres (total réservations, voyages à venir,
 * total dépensé) et les 6 dernières réservations sous forme de cartes.
 * APPELLE LE SERVEUR : GET /api/reservations/historique
 * DANS LE PARCOURS : juste après la connexion (/login).
 *                    Après : « Rechercher un trajet » → /passager/recherche,
 *                    clic sur une carte → /passager/billet/:id, « Voir tout » → /passager/historique.
 */

// Adresse de base de l'API. Ici l'écran utilise HttpClient directement (sans ApiService) ;
// le jeton est quand même ajouté automatiquement par l'intercepteur JWT.
const API = API_URL;

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports.
@Component({
  selector: 'app-dashboard-passager',
  standalone: true,
  imports: [CommonModule],
  // Gabarit inline : bouton « Rechercher un trajet », 3 cartes de statistiques, puis la liste.
  // @if / @for = nouvelle syntaxe Angular 17 pour « afficher si… » et « répéter pour chaque… ».
  // Pendant le chargement on montre des cartes grisées ; s'il n'y a rien, un message vide.
  // Chaque carte de réservation est cliquable (viewBillet) et affiche « Terminé » si le départ est passé.
  template: `
    <div class="page-container">
      <div class="welcome-section animate-fade-in-up">
        <div>
          <h1 class="page-title">Bienvenue, {{prenom}} <span class="material-icons wave-icon" aria-hidden="true">waving_hand</span></h1>
          <p class="page-subtitle">Réservez votre prochain trajet interurbain</p>
        </div>
          <button class="btn btn-primary btn-lg" (click)="router.navigate(['/passager/recherche'])">
          <span class="material-icons">search</span>Rechercher un trajet
        </button>
      </div>

      <div class="stats-grid">
        <div class="stat-card stagger-1 animate-fade-in-up">
          <div class="stat-icon" style="background:var(--primary-light);color:var(--primary);">
            <span class="material-icons">confirmation_number</span>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{totalReservations}}</div>
            <div class="stat-label">Total réservations</div>
          </div>
        </div>
        <div class="stat-card stagger-2 animate-fade-in-up">
          <div class="stat-icon" style="background:var(--success-light);color:var(--success);">
            <span class="material-icons">upcoming</span>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{upcomingTrips}}</div>
            <div class="stat-label">Voyages à venir</div>
          </div>
        </div>
        <div class="stat-card stagger-3 animate-fade-in-up">
          <div class="stat-icon" style="background:var(--warning-light);color:var(--warning);">
            <span class="material-icons">payments</span>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{totalSpent | number:'1.0-0'}} FCFA</div>
            <div class="stat-label">Total dépensé</div>
          </div>
        </div>
      </div>

      <div class="section-header stagger-4 animate-fade-in-up">
        <h2>Dernières réservations</h2>
        <a class="btn btn-outline btn-sm" (click)="router.navigate(['/passager/historique'])">Voir tout</a>
      </div>

      @if (loading) {
        <div class="shimmer-cards">
          @for (i of [1,2,3]; track i) {
            <div class="card shimmer-card"><div class="shimmer" style="height:120px;"></div></div>
          }
        </div>
      } @else if (reservations.length === 0) {
        <div class="empty-state">
          <span class="material-icons">confirmation_number</span>
          <h3>Aucune réservation</h3>
          <p>Commencez par rechercher un trajet pour réserver votre premier billet</p>
        </div>
      } @else {
        <div class="reservations-grid">
          @for (r of reservations; track r.id; let i = $index) {
            <div class="res-card card stagger-{{i+1}} animate-fade-in-up" (click)="viewBillet(r.billetId)">
              <div class="res-card-header">
                <div class="res-card-top">
                  <span class="badge badge-primary">{{r.code || 'RES-' + r.id}}</span>
                  <span class="badge badge-success" *ngIf="r.montantTotal && !isTripFinished(r.trajet?.dateDepart)">Payé</span>
                  <span class="badge badge-trip-finished" *ngIf="isTripFinished(r.trajet?.dateDepart)">Terminé</span>
                </div>
                <span class="res-departure-time">
                  <span class="material-icons">event</span>
                  {{r.trajet?.dateDepart | date:'d MMM yyyy'}} à {{formatHeure(r.trajet?.heureDepart) || (r.trajet?.dateDepart | date:'HH:mm')}}
                </span>
              </div>
              <div class="res-card-route">
                <div class="route-point">
                  <span class="material-icons">circle</span>
                  <span>{{r.trajet?.gareDepart?.nom || 'Départ'}}</span>
                </div>
                <div class="route-line"><span class="material-icons">arrow_forward</span></div>
                <div class="route-point">
                  <span class="material-icons">location_on</span>
                  <span>{{r.trajet?.gareArrivee?.nom || 'Arrivée'}}</span>
                </div>
              </div>
              <div class="res-card-footer">
                <span class="res-date">Achat : {{r.dateReservation | date:'d MMM yyyy à HH:mm'}}</span>
                <span class="res-price">{{(r.montantTotal || 0) | number:'1.0-0'}} FCFA</span>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .welcome-section { display: flex; align-items: center; justify-content: space-between; margin-bottom: 32px; flex-wrap: wrap; gap: 16px; }
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; margin-bottom: 36px; }
    .section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
    .section-header h2 { font-family: var(--font-display); font-size: 1.25rem; font-weight: 700; }
    .shimmer-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .shimmer-card { border-radius: var(--radius); overflow: hidden; }
    .reservations-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
    .res-card { padding: 20px; cursor: pointer; }
    .res-card:hover { transform: translateY(-4px); box-shadow: var(--shadow-lg); }
    .page-container { max-width: 1200px; }
    .wave-icon { font-size: 0.9em; color: var(--warning); vertical-align: -0.1em; }
    .res-card-header { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
    .res-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .res-departure-time { display: flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: 0.813rem; }
    .res-departure-time .material-icons { font-size: 16px; }
    .badge-trip-finished { background: var(--bg-primary); color: var(--text-secondary); }
    .res-card-route { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .route-point { display: flex; flex-direction: column; align-items: center; gap: 4px; flex: 1; }
    .route-point .material-icons { font-size: 12px; color: var(--primary); }
    .route-point span:last-child { font-weight: 600; font-size: 0.938rem; }
    .route-line .material-icons { color: var(--text-muted); font-size: 20px; }
    .res-card-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid var(--border-light); }
    .res-date { color: var(--text-secondary); font-size: 0.813rem; }
    .res-price { font-weight: 700; color: var(--primary); font-size: 1.063rem; }
    @media (max-width: 420px) {
      .res-card-footer { flex-wrap: wrap; gap: 6px; }
    }
  `]
})
export class DashboardPassagerComponent implements OnInit {
  // Données affichées à l'écran (le gabarit les lit directement).
  prenom = '';
  totalReservations = 0;
  upcomingTrips = 0;
  totalSpent = 0;
  reservations: any[] = [];
  loading = true;

  // Le constructeur reçoit le Router (public car le gabarit l'utilise pour naviguer) et HttpClient.
  // On lit le prénom dans les infos enregistrées à la connexion (localStorage, clé « ts_user »).
  constructor(public router: Router, private http: HttpClient) {
    const user = JSON.parse(localStorage.getItem('ts_user') || '{}');
    this.prenom = user.prenom || 'Voyageur';
  }

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // Il envoie GET /api/reservations/historique ; le serveur sait de quel passager il s'agit
  // grâce au jeton, et ne renvoie que SES réservations.
  // subscribe(...) = écoute la réponse (Observable). À la réception, on calcule :
  // - les 6 premières réservations pour les cartes,
  // - le total, les voyages à venir (trajet au statut PLANIFIE), la somme des montants.
  // En cas d'erreur, on arrête simplement l'animation de chargement.
  ngOnInit(): void {
    this.http.get<any[]>(`${API}/reservations/historique`).subscribe({
      next: (data) => {
        this.reservations = data.slice(0, 6);
        this.totalReservations = data.length;
        this.upcomingTrips = data.filter(r => r.trajet?.statut === 'PLANIFIE').length;
        this.totalSpent = data.reduce((s, r) => s + (r.montantTotal || 0), 0);
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

  // Clic sur une carte de réservation : ouvre son billet (/passager/billet/:id) si elle en a un.
  viewBillet(billetId?: number): void {
    if (billetId) this.router.navigate(['/passager/billet', billetId]);
  }

  /** « 11:30:00 » → « 11:30 » (affichage sans les secondes) */
  formatHeure(heure?: string): string {
    return heure ? heure.substring(0, 5) : '';
  }

  // Vrai si la date de départ est déjà passée : sert à afficher le badge « Terminé ».
  isTripFinished(dateDepart?: string): boolean {
    return !!dateDepart && new Date(dateDepart).getTime() <= Date.now();
  }
}