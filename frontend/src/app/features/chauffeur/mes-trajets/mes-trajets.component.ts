import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Trajet {
  id: number; code: string; villeDepart: string; villeArrivee: string;
  dateDepart: string; heureDepart: string; statut: string;
  nomCompagnie?: string;
}

@Component({
  selector: 'app-mes-trajets',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title"><span class="material-icons page-title-icon">route</span>Mes trajets</h1>
        <p class="page-subtitle">Trajets qui vous sont assignés</p>
      </div>

      <div *ngIf="loading()" class="shimmer-list animate-fade-in-up" style="opacity:0">
        <div class="shimmer-card" style="height:100px;margin-bottom:16px;" *ngFor="let i of [1,2,3]"></div>
      </div>

      <div *ngIf="!loading() && trajets().length === 0" class="empty-state animate-fade-in-up" style="opacity:0">
        <span class="material-icons empty-icon">route</span>
        <h3>Aucun trajet assigné</h3>
        <p>Vous n'avez pas encore de trajet assigné</p>
      </div>

      <div class="trajets-list" *ngIf="!loading() && trajets().length > 0">
        <div class="card trajet-item"
          *ngFor="let t of trajets(); let i = index"
          [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'"
          style="opacity:0"
        >
          <div class="item-left">
            <div class="item-status-dot" [ngClass]="getDotClass(t.statut)"></div>
            <div>
              <div class="item-route"><strong>{{ t.villeDepart }}</strong> <span class="arrow">→</span> <strong>{{ t.villeArrivee }}</strong></div>
              <div class="item-meta">
                <span><span class="material-icons">calendar_today</span>{{ t.dateDepart | date:'d MMM yyyy' }}</span>
                <span *ngIf="t.heureDepart"><span class="material-icons">schedule</span>{{ t.heureDepart.slice(0, 5) }}</span>
              </div>
            </div>
          </div>
          <div class="item-right">
            <span class="badge" [ngClass]="getStatutClass(t.statut)">{{ getStatutLabel(t.statut) }}</span>
            <button *ngIf="t.statut === 'PLANIFIE'" class="btn btn-success btn-sm" (click)="demarrerSimulation(t.id)">
              <span class="material-icons">play_arrow</span>Démarrer
            </button>
            <a *ngIf="t.statut === 'EN_COURS'" [routerLink]="['/chauffeur/gps', t.id]" class="btn btn-primary btn-sm">
              <span class="material-icons">my_location</span>GPS
            </a>
            <button *ngIf="t.statut === 'EN_COURS'" class="btn btn-danger btn-sm" (click)="arreterSimulation(t.id)">
              <span class="material-icons">stop_circle</span>Arrêter
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 28px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .trajets-list { display: flex; flex-direction: column; gap: 14px; }
    .trajet-item { padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; transition: all 0.25s; }
    .trajet-item:hover { transform: translateX(4px); box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
    .item-left { display: flex; align-items: center; gap: 16px; }
    .item-status-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
    .item-status-dot.dot-planifie { background: var(--primary); }
    .item-status-dot.dot-encours { background: #00c853; animation: pulse-dot 2s ease infinite; }
    .item-status-dot.dot-termine { background: var(--text-muted); }
    @keyframes pulse-dot { 0%, 100% { box-shadow: 0 0 0 0 rgba(0,200,83,0.4); } 50% { box-shadow: 0 0 0 8px rgba(0,200,83,0); } }
    .item-route { font-size: 17px; color: var(--text-primary); margin-bottom: 6px; }
    .arrow { color: var(--text-muted); margin: 0 6px; }
    .item-meta { display: flex; gap: 16px; font-size: 13px; color: var(--text-muted); flex-wrap: wrap; }
    .item-meta > span { display: inline-flex; align-items: center; gap: 4px; }
    .item-meta .material-icons { font-size: 15px; }
    .item-right .btn { display: inline-flex; align-items: center; gap: 4px; }
    .item-right .btn .material-icons { font-size: 18px; }
    .empty-icon { font-size: 56px; color: var(--primary); }
    .item-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; flex-wrap: wrap; }
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: var(--primary); }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-secondary { background: var(--bg-primary); color: var(--text-muted); }
    .btn-sm { padding: 8px 14px; font-size: 13px; border-radius: 10px; }
    .btn-success { background: #00c853; color: #fff; border: none; cursor: pointer; font-weight: 600; }
    .btn-success:hover { background: #00a844; }
    .btn-danger { background: #f44336; color: #fff; border: none; cursor: pointer; font-weight: 600; }
    .btn-danger:hover { background: #d32f2f; }
    .empty-state { text-align: center; padding: 80px 20px; }
    .empty-state h3 { color: var(--text-primary); margin: 12px 0 6px; }
    .empty-state p { color: var(--text-secondary); }
    .shimmer-list { display: flex; flex-direction: column; gap: 16px; }
    .shimmer-card { border-radius: 16px; background: linear-gradient(90deg, var(--bg-card,#f0f0f0) 25%, rgba(0,0,0,0.06) 50%, var(--bg-card,#f0f0f0) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
    @media (max-width: 640px) { .trajet-item { flex-direction: column; align-items: flex-start; gap: 12px; } .item-right { align-self: flex-end; } }
  `],
})
export class MesTrajetsComponent implements OnInit {
  private api = inject(ApiService);
  private notify = inject(NotificationService);
  private router = inject(Router);

  loading = signal(true);
  trajets = signal<Trajet[]>([]);

  ngOnInit(): void {
    this.loadTrajets();
  }

  private loadTrajets(): void {
    this.api.get<Trajet[]>('/chauffeur/mes-trajets').subscribe({
      next: (data) => { this.trajets.set(data || []); this.loading.set(false); },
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
      next: () => { this.notify.success('Simulation arrêtée'); this.loadTrajets(); },
      error: () => this.notify.error('Erreur'),
    });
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

  getDotClass(s: string): string {
    if (s === 'EN_COURS') return 'dot-encours';
    if (s === 'PLANIFIE') return 'dot-planifie';
    return 'dot-termine';
  }
}