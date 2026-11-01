import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Trajet {
  id: number; villeDepart: string; villeArrivee: string;
  dateDepart: string; heureDepart: string; statut: string;
}

interface ChauffeurStats { completedTrips: number; assignedTrips: number; }

@Component({
  selector: 'app-dashboard-chauffeur',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  template: `
    <div class="page-container">
      <div class="welcome-section stagger-1 animate-fade-in-up" style="opacity:0">
        <div class="welcome-card">
          <div class="welcome-icon"><span class="material-icons">badge</span></div>
          <div>
            <h1 class="welcome-title">Bonjour, {{ chauffeurName() }} !</h1>
            <p class="welcome-subtitle">Bienvenue dans votre espace chauffeur</p>
          </div>
        </div>
      </div>

      <!-- Stats -->
      <div class="stats-grid">
        <div class="stat-card stagger-2 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(26,115,232,0.1);color:#1a73e8;"><span class="material-icons">route</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().assignedTrips }}</div>
            <div class="stat-label">Trajets assignés</div>
          </div>
        </div>
        <div class="stat-card stagger-3 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(0,200,83,0.1);color:#00c853;"><span class="material-icons">task_alt</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().completedTrips }}</div>
            <div class="stat-label">Trajets terminés</div>
          </div>
        </div>
      </div>

      <!-- Current Trajet -->
      <div *ngIf="currentTrajet()" class="card current-card stagger-4 animate-fade-in-up" style="opacity:0">
        <div class="current-header">
          <h3><span class="material-icons">near_me</span>Trajet en cours</h3>
          <span class="badge badge-success">En cours</span>
        </div>
        <div class="current-route">
          <div class="route-point">
            <div class="route-dot"></div>
            <strong>{{ currentTrajet()!.villeDepart }}</strong>
          </div>
          <div class="route-line"></div>
          <div class="route-point">
            <div class="route-dot arrival"></div>
            <strong>{{ currentTrajet()!.villeArrivee }}</strong>
          </div>
        </div>
        <div class="current-meta">
          <span><span class="material-icons">calendar_today</span>{{ currentTrajet()!.dateDepart | date:'d MMM yyyy' }}</span>
          <span><span class="material-icons">schedule</span>{{ formatHeure(currentTrajet()!.heureDepart) }}</span>
        </div>
        <div class="trip-actions" style="margin-top:20px;">
          <a [routerLink]="['/chauffeur/gps', currentTrajet()!.id]" class="trip-btn trip-btn-primary"><span class="material-icons">my_location</span>Suivi GPS</a>
          <button class="trip-btn trip-btn-danger" (click)="arreterSimulation(currentTrajet()!.id)"><span class="material-icons">stop_circle</span>Arrêter</button>
        </div>
      </div>

      <!-- Assigned Trajets -->
      <div class="section-header stagger-5 animate-fade-in-up" style="opacity:0">
        <h2 class="section-title">Mes trajets</h2>
      </div>

      <!-- Aucun trajet à venir : message d'information au lieu d'une page vide -->
      <div class="upcoming-empty" *ngIf="!loading() && trajets().length > 0 && trajetsAVenir === 0">
        <span class="material-icons">event_available</span>
        <div>
          <strong>Aucun trajet à venir pour le moment</strong>
          <p>Les prochains trajets que votre compagnie vous assigne apparaîtront ici.</p>
        </div>
      </div>
      <div class="trajets-grid">
        <div class="card trajet-card"
          *ngFor="let t of trajets(); let i = index"
          [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'"
          style="opacity:0"
        >
          <div class="trajet-card-header">
            <span class="badge" [ngClass]="getStatutClass(t.statut)">{{ getStatutLabel(t.statut) }}</span>
            <span class="trajet-date">{{ t.dateDepart | date:'d MMM yyyy' }}</span>
          </div>
          <div class="trajet-route">
            <strong>{{ t.villeDepart }}</strong>
            <span class="arrow">→</span>
            <strong>{{ t.villeArrivee }}</strong>
          </div>
          <div class="trajet-time"><span class="material-icons">schedule</span>{{ formatHeure(t.heureDepart) }}</div>
          <div class="trip-actions" *ngIf="t.statut !== 'TERMINE'" style="margin-top:12px;">
            <button *ngIf="t.statut === 'PLANIFIE'" class="trip-btn trip-btn-success" (click)="demarrerSimulation(t.id)"><span class="material-icons">play_arrow</span>Démarrer</button>
            <button *ngIf="t.statut === 'EN_COURS'" class="trip-btn trip-btn-danger" (click)="arreterSimulation(t.id)"><span class="material-icons">stop_circle</span>Arrêter</button>
            <a *ngIf="t.statut === 'EN_COURS'" [routerLink]="['/chauffeur/gps', t.id]" class="trip-btn trip-btn-primary"><span class="material-icons">my_location</span>GPS</a>
          </div>
        </div>
        <div class="empty-trajets" *ngIf="!loading() && trajets().length === 0">
          <span class="material-icons empty-trajets-icon">route</span>
          <h3>Aucun trajet assigné</h3>
          <p>Dès que votre compagnie vous affectera un trajet, il s'affichera ici.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .welcome-section { margin-bottom: 28px; }
    /* Dégradé de la marque (bleu → turquoise), figé pour garder le texte blanc lisible en mode sombre */
    .welcome-card { background: linear-gradient(135deg, #1a73e8 0%, #00bfa5 100%); border-radius: 20px; padding: 32px; display: flex; align-items: center; gap: 20px; color: #fff; }
    .welcome-icon { width: 64px; height: 64px; border-radius: 18px; background: rgba(255,255,255,0.18); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .welcome-icon .material-icons { font-size: 36px; color: #fff; }
    .stat-icon-wrap .material-icons { font-size: 26px; }
    .current-header h3 { display: flex; align-items: center; gap: 8px; }
    .current-header h3 .material-icons { color: var(--primary); font-size: 22px; }
    .current-meta > span, .trajet-time { display: inline-flex; align-items: center; gap: 5px; }
    .current-meta .material-icons, .trajet-time .material-icons { font-size: 16px; }
    .trip-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .trip-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border: none; border-radius: 10px; font-size: 13px; font-weight: 600; color: #fff; cursor: pointer; text-decoration: none; transition: filter 0.2s; }
    .trip-btn:hover { filter: brightness(1.08); }
    .trip-btn .material-icons { font-size: 18px; }
    .trip-btn-primary { background: #1a73e8; }
    .trip-btn-success { background: #00a844; }
    .trip-btn-danger { background: #e53935; }
    .upcoming-empty { display: flex; align-items: center; gap: 16px; padding: 18px 22px; margin-bottom: 16px; border-radius: 16px; border: 1px dashed var(--border); background: var(--bg-card); color: var(--text-secondary); }
    .upcoming-empty > .material-icons { font-size: 32px; color: var(--primary); flex-shrink: 0; }
    .upcoming-empty strong { color: var(--text-primary); font-size: 15px; }
    .upcoming-empty p { margin: 4px 0 0; font-size: 13px; }
    .welcome-title { font-size: 26px; font-weight: 800; margin: 0 0 6px 0; }
    .welcome-subtitle { font-size: 15px; opacity: 0.85; margin: 0; }
    .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 28px; }
    .stat-card { background: var(--bg-card, #fff); border-radius: 18px; padding: 24px; display: flex; align-items: center; gap: 18px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); transition: all 0.25s; }
    .stat-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .stat-icon-wrap { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0; }
    .stat-value { font-size: 28px; font-weight: 800; color: var(--text-primary); line-height: 1.1; }
    .stat-label { font-size: 13px; color: var(--text-muted); margin-top: 4px; }
    .current-card { padding: 28px; margin-bottom: 28px; border: 2px solid rgba(var(--primary-rgb), 0.25); }
    .current-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .current-header h3 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text-primary); }
    .current-route { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; }
    .route-point { flex: 1; }
    .route-dot { width: 12px; height: 12px; border-radius: 50%; background: var(--primary, #1a73e8); margin-bottom: 8px; }
    .route-dot.arrival { background: #00c853; }
    .route-line { flex: 0.5; height: 2px; background: var(--border-light, #e8eaed); position: relative; top: -8px; }
    .current-meta { display: flex; gap: 20px; font-size: 14px; color: var(--text-muted); }
    .section-header { margin-bottom: 16px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--text-primary); margin: 0; }
    .trajets-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .trajet-card { padding: 20px; transition: all 0.25s; }
    .trajet-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .trajet-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .trajet-date { font-size: 13px; color: var(--text-muted); }
    .trajet-route { display: flex; align-items: center; gap: 10px; font-size: 16px; color: var(--text-primary); margin-bottom: 8px; }
    .arrow { color: var(--text-muted); }
    .trajet-time { font-size: 13px; color: var(--text-muted); }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: var(--primary); }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-secondary { background: var(--bg-primary); color: var(--text-muted); }
    .btn-sm { padding: 8px 14px; font-size: 13px; }
    .empty-trajets { grid-column: 1 / -1; text-align: center; padding: 56px 20px; border-radius: 18px; border: 1px dashed var(--border); background: var(--bg-card); color: var(--text-muted); }
    .empty-trajets-icon { font-size: 48px; color: var(--primary); }
    .empty-trajets h3 { margin: 10px 0 6px; font-size: 17px; color: var(--text-primary); }
    .empty-trajets p { font-size: 14px; margin: 0; }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: 1fr; } .trajets-grid { grid-template-columns: 1fr; } }
  `],
})
export class DashboardChauffeurComponent implements OnInit {
  private api = inject(ApiService);
  private notify = inject(NotificationService);
  private router = inject(Router);

  loading = signal(true);
  chauffeurName = signal('Chauffeur');
  stats = signal<ChauffeurStats>({ completedTrips: 0, assignedTrips: 0 });
  trajets = signal<Trajet[]>([]);
  currentTrajet = signal<Trajet | null>(null);

  ngOnInit(): void {
    const raw = localStorage.getItem('ts_user');
    if (raw) { try { const u = JSON.parse(raw); this.chauffeurName.set(u.prenom || 'Chauffeur'); } catch {} }

    this.api.get<Trajet[]>('/chauffeur/mes-trajets').subscribe({
      next: (data) => {
        this.trajets.set(data || []);
        this.currentTrajet.set((data || []).find(t => t.statut === 'EN_COURS') || null);
        this.stats.update(s => ({
          assignedTrips: (data || []).length,
          completedTrips: (data || []).filter(t => t.statut === 'TERMINE').length,
        }));
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.notify.error('Erreur de chargement'); },
    });
  }

  demarrerSimulation(id: number): void {
    this.api.put(`/chauffeur/trajets/${id}/statut`, { statut: 'EN_COURS' }).subscribe({
      next: () => { this.notify.success('Trajet démarré, envoi GPS automatique'); this.router.navigate(['/chauffeur/gps', id]); },
      error: () => this.notify.error('Erreur'),
    });
  }

  arreterSimulation(id: number): void {
    this.api.put(`/chauffeur/trajets/${id}/statut`, { statut: 'TERMINE' }).subscribe({
      next: () => { this.notify.success('Simulation arrêtée'); this.ngOnInit(); },
      error: () => this.notify.error('Erreur'),
    });
  }

  /** Trajets planifiés ou en cours. */
  get trajetsAVenir(): number {
    return this.trajets().filter(t => t.statut === 'PLANIFIE' || t.statut === 'EN_COURS').length;
  }

  /** Affiche « 06:30 » au lieu de « 06:30:00 ». */
  formatHeure(heure?: string): string {
    return (heure || '').slice(0, 5);
  }

  getStatutClass(s: string): string {
    if (s === 'EN_COURS') return 'badge-success';
    if (s === 'PLANIFIE') return 'badge-info';
    return 'badge-secondary';
  }

  getStatutLabel(s: string): string {
    const m: Record<string, string> = { PLANIFIE: 'Planifié', EN_COURS: 'En cours', TERMINE: 'Terminé' };
    return m[s] || s;
  }
}