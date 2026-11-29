import { Component, OnInit, AfterViewInit, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService, PositionMessage } from '../../../core/services/websocket.service';
import { NotificationService } from '../../../core/services/notification.service';
import L from 'leaflet';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Tableau de bord de l'administrateur, adresse /admin (page d'accueil du rôle ADMINISTRATEUR).
 * Il affiche : 4 cartes de chiffres (utilisateurs, trajets, réservations, revenus), une mini-carte
 * des bus en temps réel, un graphique « Trajets par statut » (barres), un graphique en anneau
 * « Utilisateurs par rôle » et la liste de l'activité récente.
 * APPELLE LE SERVEUR :
 *   - GET /api/admin/dashboard  : toutes les statistiques (comptes calculés par le serveur).
 *   - GET /api/admin/activites  : le journal des dernières actions (inscription, réservation...).
 *   - GET /api/position/actives : positions des bus EN_COURS.
 *   - WebSocket /ws, canal STOMP /topic/positions : positions des bus poussées en direct.
 * DANS LE PARCOURS : c'est le premier écran que voit l'admin après la connexion ;
 * de là il va vers les utilisateurs, les gares, les compagnies ou la carte des bus.
 *
 * Remarque : il n'y a pas de bibliothèque de graphiques ici (pas de Chart.js). Les barres sont
 * des div dont la largeur est un pourcentage, et l'anneau est un dégradé CSS « conic-gradient ».
 */

// Forme des statistiques renvoyées par GET /api/admin/dashboard.
interface AdminDashboard {
  totalUtilisateurs: number;
  totalTrajets: number;
  totalReservations: number;
  revenus: number;
  countAdmin?: number;
  countCompagnie?: number;
  countChauffeur?: number;
  countPassager?: number;
  trajetsPlanifies?: number;
  trajetsEnCours?: number;
  trajetsTermines?: number;
  billetsValides?: number;
  billetsUtilises?: number;
  billetsExpirees?: number;
  billetsAnnules?: number;
  transactionsEffectuees?: number;
  transactionsEchouees?: number;
  totalGares?: number;
  totalVehicules?: number;
  totalChauffeurs?: number;
  totalCompagnies?: number;
}

// Une ligne du journal d'activité (ex. type RESERVATION, « Awa Diop a réservé un billet »).
interface Activity {
  id: number; type: string; message: string; dateCreation: string;
  utilisateurEmail?: string;
  utilisateurNom?: string;
}

// Un bus en circulation, avec sa dernière position (même forme que dans la carte des bus).
interface BusActif {
  trajetId: number;
  trajetCode: string;
  villeDepart: string;
  villeArrivee: string;
  compagnie: string;
  chauffeur: string;
  vehicule: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  enMouvement: boolean;
}

// Composant Angular = un morceau d'écran (classe TypeScript + gabarit HTML + styles).
@Component({
  selector: 'app-dashboard-admin',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterModule],
  // Gabarit inline : cartes de chiffres, carte Leaflet (#admin-map), barres des trajets
  // (trajetsParStatut), anneau des rôles (pieChartGradient) et liste des activités.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">admin_panel_settings</span>Administration</h1>
          <p class="page-subtitle">Vue d'ensemble du système Trans Sénégal</p>
        </div>
      </div>

      <!-- Stat Cards -->
      <div class="stats-grid">
        <div class="stat-card stagger-2 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(26,115,232,0.12);color:#1a73e8;"><span class="material-icons">group</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalUtilisateurs | number:'1.0-0' }}</div>
            <div class="stat-label">Utilisateurs</div>
          </div>
        </div>
        <div class="stat-card stagger-3 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(0,200,83,0.12);color:#00c853;"><span class="material-icons">route</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalTrajets | number:'1.0-0' }}</div>
            <div class="stat-label">Trajets</div>
          </div>
        </div>
        <div class="stat-card stagger-4 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(255,152,0,0.12);color:#ff9800;"><span class="material-icons">confirmation_number</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalReservations | number:'1.0-0' }}</div>
            <div class="stat-label">Réservations</div>
          </div>
        </div>
        <div class="stat-card stagger-5 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(156,39,176,0.12);color:var(--purple);"><span class="material-icons">payments</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().revenus | number:'1.0-0' }}</div>
            <div class="stat-label">Revenu total (FCFA)</div>
          </div>
        </div>
      </div>

      <!-- Charts + Map Row -->
      <div class="main-grid">
        <!-- Live Map -->
        <div class="card map-card stagger-6 animate-fade-in-up" style="opacity:0">
          <div class="card-title-row">
            <h3 class="card-title"><span class="material-icons card-title-icon">directions_bus</span>Bus en temps réel</h3>
            <div class="live-dot"></div>
            <span class="live-text">LIVE</span>
          </div>
          <div class="bus-stats-row">
            <div class="bus-stat-item">
              <span class="bus-stat-label">Total</span>
              <span class="bus-stat-value">{{ busCount() }}</span>
            </div>
            <div class="bus-stat-item moving">
              <span class="bus-stat-label">En route</span>
              <span class="bus-stat-value">{{ movingCount() }}</span>
            </div>
            <div class="bus-stat-item stopped">
              <span class="bus-stat-label">À l'arrêt</span>
              <span class="bus-stat-value">{{ stoppedCount() }}</span>
            </div>
          </div>
          <div class="admin-map" id="admin-map"></div>
        </div>

        <!-- Bar Chart (CSS) -->
        <div class="card chart-card stagger-7 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Trajets par statut</h3>
          <div class="bar-chart">
            <div class="bar-row" *ngFor="let s of trajetsParStatut">
              <span class="bar-label">{{ s.label }}</span>
              <div class="bar-track"><div class="bar-fill" [style.width]="s.pct + '%'" [style.background]="s.color"></div></div>
              <span class="bar-value">{{ s.value }}</span>
            </div>
          </div>

          <h3 class="card-title" style="margin-top:28px;">Utilisateurs par rôle</h3>
          <div class="donut-chart" [style.background]="pieChartGradient">
            <div class="donut-hole">
              <span class="donut-total">{{ stats().totalUtilisateurs || 0 }}</span>
              <span class="donut-sub">Total</span>
            </div>
          </div>
          <div class="pie-legend">
            <div class="legend-item">
              <span class="dot" style="background:#9c27b0;"></span>
              <span class="legend-label">Admin :</span>
              <strong>{{ stats().countAdmin || 0 }}</strong>
              <span class="legend-pct">({{ roleData[0] }}%)</span>
            </div>
            <div class="legend-item">
              <span class="dot" style="background:#1a73e8;"></span>
              <span class="legend-label">Compagnie :</span>
              <strong>{{ stats().countCompagnie || 0 }}</strong>
              <span class="legend-pct">({{ roleData[1] }}%)</span>
            </div>
            <div class="legend-item">
              <span class="dot" style="background:#ff9800;"></span>
              <span class="legend-label">Chauffeur :</span>
              <strong>{{ stats().countChauffeur || 0 }}</strong>
              <span class="legend-pct">({{ roleData[2] }}%)</span>
            </div>
            <div class="legend-item">
              <span class="dot" style="background:#00c853;"></span>
              <span class="legend-label">Passager :</span>
              <strong>{{ stats().countPassager || 0 }}</strong>
              <span class="legend-pct">({{ roleData[3] }}%)</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Activity -->
      <div class="card activity-card stagger-8 animate-fade-in-up" style="opacity:0">
        <h3 class="card-title"><span class="material-icons card-title-icon">history</span>Activité récente</h3>
        <div class="activity-list">
          <div class="activity-item" *ngFor="let a of activities">
            <div class="activity-icon"><span class="material-icons">{{ getActivityIcon(a.type) }}</span></div>
            <div class="activity-info">
              <span class="activity-msg">{{ a.message }}</span>
              <span class="activity-time">{{ a.dateCreation | date:'dd/MM/yyyy HH:mm' }}</span>
            </div>
          </div>
          <div *ngIf="activities.length === 0" class="empty-cell">Aucune activité récente</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 28px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 28px; }
    .stat-card { background: var(--bg-card, #fff); border-radius: 18px; padding: 24px; display: flex; align-items: center; gap: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); transition: all 0.25s; position: relative; }
    .stat-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .stat-icon-wrap { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0; }
    .stat-value { font-size: 26px; font-weight: 800; color: var(--text-primary); line-height: 1.1; }
    .stat-label { font-size: 13px; color: var(--text-muted); margin-top: 4px; }
    .stat-icon-wrap .material-icons { font-size: 26px; }
    .main-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 28px; }
    .map-card { padding: 20px; display: flex; flex-direction: column; }
    .card-title-row { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
    .card-title { display: flex; align-items: center; font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .card-title-icon { font-size: 20px; margin-right: 8px; color: var(--primary); }
    .card-title-row .card-title { margin-bottom: 0; }
    .live-dot { width: 8px; height: 8px; border-radius: 50%; background: #f44336; animation: blink 1s ease infinite; }
    .live-text { font-size: 11px; font-weight: 800; color: #f44336; letter-spacing: 1px; }
    @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
    @keyframes pulse-ring {
      0% { box-shadow: 0 0 0 0 rgba(37,99,235,0.7); }
      70% { box-shadow: 0 0 0 12px rgba(37,99,235,0); }
      100% { box-shadow: 0 0 0 0 rgba(37,99,235,0); }
    }
    .bus-stats-row { display: flex; gap: 12px; margin-bottom: 12px; }
    .bus-stat-item {
      flex: 1; display: flex; flex-direction: column; align-items: center;
      padding: 8px 12px; border-radius: 10px; background: var(--bg-primary, #f8fafc);
      border: 1px solid var(--border-light, #f1f5f9);
    }
    .bus-stat-item.moving { background: var(--primary-light); border-color: rgba(var(--primary-rgb), 0.25); }
    .bus-stat-item.moving .bus-stat-value { color: var(--primary); }
    .bus-stat-item.stopped { background: var(--secondary-light); border-color: rgba(255, 152, 0, 0.3); }
    .bus-stat-item.stopped .bus-stat-value { color: var(--secondary-text); }
    .bus-stat-label { font-size: 11px; font-weight: 600; color: var(--text-secondary, #64748b); text-transform: uppercase; letter-spacing: 0.5px; }
    .bus-stat-value { font-size: 18px; font-weight: 800; color: var(--text-primary, #0f172a); }
    .admin-map { flex: 1; min-height: 300px; border-radius: 14px; overflow: hidden; }
    .chart-card { padding: 28px; }
    .bar-chart { display: flex; flex-direction: column; gap: 12px; }
    .bar-row { display: flex; align-items: center; gap: 10px; }
    .bar-track { flex: 1; height: 10px; background: var(--chart-track-bg, #e2e8f0); border-radius: 5px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 5px; transition: width 1s ease; }
    .bar-label { width: 80px; font-size: 13px; color: var(--text-secondary); flex-shrink: 0; }
    .bar-value { width: 30px; font-size: 13px; font-weight: 700; color: var(--text-primary); text-align: right; }
    .donut-chart {
      width: 190px; height: 190px; border-radius: 50%; display: flex;
      align-items: center; justify-content: center; margin: 18px auto;
      box-shadow: 0 4px 20px rgba(0,0,0,0.12); transition: all 0.3s ease;
      position: relative;
    }
    .donut-hole {
      width: 120px; height: 120px; border-radius: 50%;
      background: var(--bg-card, #fff); display: flex;
      flex-direction: column; align-items: center; justify-content: center;
      box-shadow: inset 0 2px 6px rgba(0,0,0,0.08);
    }
    .donut-total { font-size: 26px; font-weight: 800; color: var(--text-primary); line-height: 1.1; }
    .donut-sub { font-size: 11px; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; }
    .pie-legend { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; margin-top: 16px; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-secondary); }
    .legend-label { white-space: nowrap; }
    @media (max-width: 480px) { .pie-legend { grid-template-columns: 1fr; } }
    .legend-item strong { color: var(--text-primary); font-weight: 700; }
    .legend-pct { color: var(--text-muted); font-size: 12px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .activity-card { padding: 24px; }
    .activity-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
    .activity-item { display: flex; align-items: center; gap: 14px; padding: 12px; border-radius: 12px; transition: background 0.2s; }
    .activity-item:hover { background: var(--bg-body, #f5f5f5); }
    .activity-icon {
      width: 38px; height: 38px; border-radius: 10px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      background: var(--primary-light); color: var(--primary);
    }
    .activity-icon .material-icons { font-size: 20px; }
    .activity-info { display: flex; flex-direction: column; gap: 2px; }
    .activity-msg { font-size: 14px; color: var(--text-primary); }
    .activity-time { font-size: 12px; color: var(--text-muted); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 32px; }
    @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } .main-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: 1fr; } }
  `],
})
// OnInit : code lancé au chargement de la page. AfterViewInit : après l'affichage du HTML
// (nécessaire pour la carte). OnDestroy : nettoyage quand on quitte la page.
export class DashboardAdminComponent implements OnInit, AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  // signal() : variable réactive ; quand sa valeur change (.set), l'écran se met à jour tout seul.
  // stats démarre à zéro le temps que le serveur réponde.
  // roleData : pourcentage de chaque rôle [admin, compagnie, chauffeur, passager] pour la légende.
  stats = signal<AdminDashboard>({ totalUtilisateurs: 0, totalTrajets: 0, totalReservations: 0, revenus: 0 });
  activities: Activity[] = [];
  roleData = [0, 0, 0, 0];

  /**
   * Prépare les 3 barres du graphique « Trajets par statut » : Planifiés, En cours, Terminés.
   * pct = longueur de la barre, calculée par rapport au statut le plus nombreux (qui vaut 100 %).
   * Ex. 10 planifiés, 5 en cours, 20 terminés → barres de 50 %, 25 % et 100 %.
   */
  get trajetsParStatut(): { label: string; value: number; pct: number; color: string }[] {
    const s = this.stats();
    const lignes = [
      { label: 'Planifiés', value: s.trajetsPlanifies || 0, color: '#1a73e8' },
      { label: 'En cours', value: s.trajetsEnCours || 0, color: '#ff9800' },
      { label: 'Terminés', value: s.trajetsTermines || 0, color: '#00c853' },
    ];
    const max = Math.max(1, ...lignes.map(l => l.value));
    return lignes.map(l => ({ ...l, pct: Math.round((l.value / max) * 100) }));
  }

  // Compteurs de la mini-carte des bus (total, en mouvement, à l'arrêt).
  buses = signal<BusActif[]>([]);
  busCount = signal(0);
  movingCount = signal(0);
  stoppedCount = signal(0);

  // Carte Leaflet (bibliothèque de carte interactive) et ses marqueurs, indexés par id de trajet.
  // Deux minuteries : une pour les bus (10 s), une pour les activités (30 s).
  private map: L.Map | null = null;
  private busMarkers: Map<number, L.Marker> = new Map();
  private wsSub: Subscription | null = null;
  private pollInterval: any = null;
  private activitiesInterval: any = null;

  /**
   * Au chargement de la page :
   * 1) GET /api/admin/dashboard → remplit les chiffres et calcule les pourcentages par rôle ;
   *    en cas d'erreur on ne fait rien (les chiffres restent à 0).
   * 2) charge les activités et les bus ;
   * 3) ouvre le WebSocket (connexion qui reste ouverte, le serveur y pousse les positions des bus)
   *    et s'abonne au canal de toutes les positions. subscribe() = « quand une donnée arrive, fais ceci ».
   * 4) setInterval (répéter une action à intervalle fixe) : bus toutes les 10 s, activités toutes les 30 s.
   */
  ngOnInit(): void {
    this.api.get<AdminDashboard>('/admin/dashboard').subscribe({
      next: (data) => {
        if (data) {
          this.stats.set(data);
          // Calculate role distribution from actual data
          const total = (data.countAdmin || 0) + (data.countCompagnie || 0) + (data.countChauffeur || 0) + (data.countPassager || 0);
          if (total > 0) {
            this.roleData = [
              Math.round(((data.countAdmin || 0) / total) * 100),
              Math.round(((data.countCompagnie || 0) / total) * 100),
              Math.round(((data.countChauffeur || 0) / total) * 100),
              Math.round(((data.countPassager || 0) / total) * 100)
            ];
          }
        }
      },
      error: () => {},
    });
    this.loadActivities();
    this.ws.connect();
    this.loadBuses();

    // Abonnement temps réel global aux positions de tous les bus
    this.wsSub = this.ws.subscribeToAllPositions().subscribe({
      next: (data) => {
        if (!data || typeof data.trajetId !== 'number') return;
        this.handleLivePosition(data);
      }
    });

    // Rafraîchissement périodique toutes les 10 secondes
    this.pollInterval = setInterval(() => this.loadBuses(false), 10000);
    this.activitiesInterval = setInterval(() => this.loadActivities(), 30000); // Rafraîchir les activités toutes les 30 secondes
  }

  /**
   * Après l'affichage du HTML : crée la carte avec un petit délai de 200 ms (la div doit exister).
   */
  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 200);
  }

  /**
   * Crée la carte Leaflet centrée sur le Sénégal avec le fond OpenStreetMap.
   * Réessaie toutes les 100 ms tant que la div #admin-map n'est pas dans la page.
   */
  private initMap(): void {
    if (this.map) return;
    if (!document.getElementById('admin-map')) {
      setTimeout(() => this.initMap(), 100);
      return;
    }
    // Centre du Sénégal (près de Thiès/Diourbel)
    this.map = L.map('admin-map').setView([14.5, -15.5], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap - Trans-Sénégal'
    }).addTo(this.map);
  }

  /**
   * GET /api/position/actives : liste des bus en circulation.
   * Met à jour la liste, les compteurs et les marqueurs. Les erreurs sont ignorées
   * (on réessaiera au prochain tour de minuterie).
   */
  loadBuses(showLoading = true): void {
    this.api.get<BusActif[]>('/position/actives').subscribe({
      next: (data) => {
        const list = data || [];
        this.buses.set(list);
        this.updateBusStats(list);
        this.syncMarkers(list);
      },
      error: () => {},
    });
  }

  /**
   * GET /api/admin/activites : les dernières actions sur la plateforme, pour la liste « Activité récente ».
   */
  private loadActivities(): void {
    this.api.get<Activity[]>('/admin/activites').subscribe({
      next: (data) => {
        this.activities = data || [];
      },
      error: () => {},
    });
  }

  /** Recalcule les trois compteurs de bus à partir de la liste. */
  private updateBusStats(list: BusActif[]): void {
    this.busCount.set(list.length);
    this.movingCount.set(list.filter(b => b.enMouvement).length);
    this.stoppedCount.set(list.filter(b => !b.enMouvement).length);
  }

  /**
   * Synchronise les marqueurs avec la liste : retire ceux des bus disparus (trajet terminé),
   * ajoute/déplace les autres, puis recadre la carte pour voir tous les bus (zoom max 10).
   */
  private syncMarkers(list: BusActif[]): void {
    if (!this.map) return;
    const currentIds = new Set(list.map(b => b.trajetId));

    // Supprimer les marqueurs obsolètes
    for (const [id, marker] of this.busMarkers) {
      if (!currentIds.has(id)) {
        marker.remove();
        this.busMarkers.delete(id);
      }
    }

    // Ajouter ou mettre à jour les marqueurs
    list.forEach(b => this.updateOrAddMarker(b));

    // Ajuster le zoom si des bus sont présents
    if (list.length > 0 && this.busMarkers.size > 0) {
      const group = L.featureGroup(Array.from(this.busMarkers.values()));
      // Zoom limité : avec un seul bus, on garde la région autour au lieu de zoomer au maximum sur lui
      this.map.fitBounds(group.getBounds().pad(0.2), { maxZoom: 10 });
    }
  }

  /**
   * Crée ou déplace le marqueur d'un bus : rond bleu s'il roule, orange s'il est arrêté,
   * avec une bulle (popup) : trajet, compagnie, chauffeur, véhicule, heure de dernière position.
   */
  private updateOrAddMarker(b: BusActif): void {
    if (!this.map || typeof b.latitude !== 'number' || typeof b.longitude !== 'number') return;
    const existingMarker = this.busMarkers.get(b.trajetId);

    const iconHtml = `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
        <div style="
          width: 36px; height: 36px; border-radius: 50%;
          background: ${b.enMouvement ? '#2563eb' : '#f97316'};
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; color: #fff;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          border: 3px solid #ffffff;
          ${b.enMouvement ? 'animation: pulse-ring 2s infinite;' : ''}
        ">🚌</div>
        <div style="
          background: rgba(15,23,42,0.85); color: #fff;
          font-size: 9px; font-weight: 700; padding: 2px 5px;
          border-radius: 5px; margin-top: 2px; white-space: nowrap;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        ">${b.trajetCode || b.villeDepart}</div>
      </div>
    `;

    const icon = L.divIcon({
      className: 'live-bus-marker',
      html: iconHtml,
      iconSize: [40, 56],
      iconAnchor: [20, 28]
    });

    const popupContent = `
      <div style="min-width: 180px; padding: 4px; font-family: system-ui, sans-serif;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
          <strong style="font-size:13px;color:#0f172a;">${b.villeDepart} → ${b.villeArrivee}</strong>
          <span style="font-size:9px;font-weight:700;padding:2px 5px;border-radius:4px;background:${b.enMouvement ? '#dcfce7;color:#15803d' : '#fee2e2;color:#b91c1c'}">
            ${b.enMouvement ? 'EN ROUTE' : 'À L’ARRÊT'}
          </span>
        </div>
        <div style="font-size:11px;color:#475569;margin-bottom:2px;">
          🏢 <b>${b.compagnie || 'Trans-Sénégal'}</b>
        </div>
        <div style="font-size:11px;color:#475569;margin-bottom:2px;">
          🧑‍✈️ Chauffeur: <b>${b.chauffeur || '-'}</b>
        </div>
        <div style="font-size:11px;color:#475569;margin-bottom:2px;">
          🚐 Véhicule: <b>${b.vehicule || '-'}</b>
        </div>
        <div style="font-size:10px;color:#94a3b8;margin-top:5px;border-top:1px solid #f1f5f9;padding-top:3px;">
          Dernière maj: ${b.timestamp ? new Date(b.timestamp).toLocaleTimeString('fr-FR') : 'Récent'}
        </div>
      </div>
    `;

    if (existingMarker) {
      existingMarker.setLatLng([b.latitude, b.longitude]);
      existingMarker.setIcon(icon);
      existingMarker.setPopupContent(popupContent);
    } else {
      const marker = L.marker([b.latitude, b.longitude], { icon }).addTo(this.map);
      marker.bindPopup(popupContent);
      this.busMarkers.set(b.trajetId, marker);
    }
  }

  /**
   * Message temps réel reçu par WebSocket :
   * - type STOPPED → le bus passe « à l'arrêt » ;
   * - sinon → nouvelle position : on déplace le bus (ou on l'ajoute s'il vient de démarrer).
   * Puis on met à jour la liste et les compteurs.
   */
  private handleLivePosition(pos: any): void {
    if (pos.type === 'STOPPED') {
      const updated = this.buses().map(b => b.trajetId === pos.trajetId ? { ...b, enMouvement: false } : b);
      this.buses.set(updated);
      this.updateBusStats(updated);
      const marker = this.busMarkers.get(pos.trajetId);
      const bus = updated.find(b => b.trajetId === pos.trajetId);
      if (marker && bus) this.updateOrAddMarker(bus);
      return;
    }

    if (typeof pos.latitude !== 'number' || typeof pos.longitude !== 'number') return;

    let found = false;
    const updated = this.buses().map(b => {
      if (b.trajetId === pos.trajetId) {
        found = true;
        return {
          ...b,
          latitude: pos.latitude,
          longitude: pos.longitude,
          timestamp: pos.timestamp || new Date().toISOString(),
          enMouvement: true
        };
      }
      return b;
    });

    if (!found) {
      // Nouveau bus qui vient d'émettre
      const newBus: BusActif = {
        trajetId: pos.trajetId,
        trajetCode: pos.trajetCode || `TRAJ-${pos.trajetId}`,
        villeDepart: pos.villeDepart || 'Départ',
        villeArrivee: pos.villeArrivee || 'Arrivée',
        compagnie: pos.compagnie || 'Trans-Sénégal',
        chauffeur: pos.chauffeur || 'Chauffeur',
        vehicule: pos.vehicule || 'Bus',
        latitude: pos.latitude,
        longitude: pos.longitude,
        timestamp: pos.timestamp || new Date().toISOString(),
        enMouvement: true
      };
      updated.push(newBus);
      this.updateOrAddMarker(newBus);
    } else {
      const bus = updated.find(b => b.trajetId === pos.trajetId)!;
      this.updateOrAddMarker(bus);
    }

    this.buses.set(updated);
    this.updateBusStats(updated);
  }

  /** Choisit l'icône Material affichée devant chaque activité selon son type. */
  getActivityIcon(type: string): string {
    if (type === 'RESERVATION') return 'confirmation_number';
    if (type === 'INSCRIPTION') return 'person_add';
    if (type === 'CONNEXION') return 'login';
    if (type === 'TRAJET') return 'route';
    if (type === 'COMPAGNIE') return 'business';
    if (type === 'VEHICULE') return 'directions_bus';
    if (type === 'PROFIL') return 'edit';
    return 'event_note';
  }

  /**
   * Construit le dégradé CSS qui dessine l'anneau « Utilisateurs par rôle ».
   * Chaque rôle occupe une part proportionnelle : violet = admin, bleu = compagnie,
   * orange = chauffeur, vert = passager. Si aucun utilisateur : anneau gris.
   */
  get pieChartGradient(): string {
    const s = this.stats();
    const admin = s.countAdmin || 0;
    const comp = s.countCompagnie || 0;
    const chauf = s.countChauffeur || 0;
    const pass = s.countPassager || 0;
    const total = admin + comp + chauf + pass;
    if (!total) {
      return 'conic-gradient(#e0e0e0 0% 100%)';
    }
    const pAdmin = (admin / total) * 100;
    const pComp = pAdmin + (comp / total) * 100;
    const pChauf = pComp + (chauf / total) * 100;
    return `conic-gradient(
      #9c27b0 0% ${pAdmin.toFixed(2)}%,
      #1a73e8 ${pAdmin.toFixed(2)}% ${pComp.toFixed(2)}%,
      #ff9800 ${pComp.toFixed(2)}% ${pChauf.toFixed(2)}%,
      #00c853 ${pChauf.toFixed(2)}% 100%
    )`;
  }

  /**
   * En quittant la page : arrête les deux minuteries, coupe l'abonnement WebSocket et détruit la carte.
   */
  ngOnDestroy(): void {
    if (this.pollInterval) clearInterval(this.pollInterval);
    // Sans cet arrêt, l'appel continuait après la déconnexion et déconnectait le compte suivant
    if (this.activitiesInterval) clearInterval(this.activitiesInterval);
    if (this.wsSub) this.wsSub.unsubscribe();
    this.map?.remove();
    this.map = null;
  }
}
