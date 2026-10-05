import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface DashboardStats {
  totalTrajets: number;
  reservationsAujourdhui: number;
  revenus: number;
  vehiculesActifs: number;
}

interface RecentReservation {
  id: number;
  code: string;
  passager: string;
  trajet: string;
  montant: number;
  dateCreation: string;
  statut: string;
}

@Component({
  selector: 'app-dashboard-compagnie',
  standalone: true,
  imports: [CommonModule, DatePipe],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title">📊 Tableau de bord</h1>
        <p class="page-subtitle">Vue d'ensemble de votre activité</p>
      </div>

      <!-- Stat Cards -->
      <div class="stats-grid">
        <div class="stat-card stagger-2 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(26,115,232,0.1);color:#1a73e8;">🛣️</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalTrajets }}</div>
            <div class="stat-label">Total Trajets</div>
          </div>
        </div>
        <div class="stat-card stagger-3 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(0,200,83,.1);color:#00c853;">🎫</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().reservationsAujourdhui }}</div>
            <div class="stat-label">Réservations</div>
          </div>
        </div>
        <div class="stat-card stagger-4 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(255,152,0,0.1);color:#ff9800;">💰</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().revenus | number:'1.0-0' }}</div>
            <div class="stat-label">Revenus (F CFA)</div>
          </div>
        </div>
        <div class="stat-card stagger-5 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(156,39,176,0.1);color:#9c27b0;">🚌</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().vehiculesActifs }}</div>
            <div class="stat-label">Véhicules</div>
          </div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="charts-grid">
        <!-- Bar Chart (CSS-based) -->
        <div class="card chart-card stagger-6 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Réservations par mois</h3>
          <div class="bar-chart">
            <div class="bar-row" *ngFor="let m of monthlyData">
              <span class="bar-label">{{ m.label }}</span>
              <div class="bar-track"><div class="bar-fill" [style.width]="m.pct + '%'" [style.background]="m.pct > 70 ? '#1a73e8' : m.pct > 40 ? '#ff9800' : '#00c853'"></div></div>
              <span class="bar-value">{{ m.value }}</span>
            </div>
          </div>
        </div>

        <!-- Payment Distribution -->
        <div class="card chart-card stagger-7 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Répartition moyens de paiement</h3>
          <div class="donut-container">
            <div class="donut-chart">
              <div class="donut-segment wave" [style.flex]="payData[0] + ' 0 0'"></div>
              <div class="donut-segment orange" [style.flex]="payData[1] + ' 0 0'"></div>
              <div class="donut-segment cash" [style.flex]="payData[2] + ' 0 0'"></div>
            </div>
            <div class="donut-legend">
              <div class="legend-item"><span class="dot" style="background:#1dc3e0;"></span> Wave ({{ payData[0] }}%)</div>
              <div class="legend-item"><span class="dot" style="background:#ff6600;"></span> Orange Money ({{ payData[1] }}%)</div>
              <div class="legend-item"><span class="dot" style="background:#00c853;"></span> Espèces ({{ payData[2] }}%)</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Reservations -->
      <div class="card stagger-8 animate-fade-in-up" style="opacity:0; margin-top: 24px;">
        <h3 class="card-title">Réservations récentes</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Code</th><th>Passager</th><th>Trajet</th><th>Montant</th><th>Date</th><th>Statut</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of recentReservations">
                <td><strong>{{ r.code }}</strong></td>
                <td>{{ r.passager }}</td>
                <td>{{ r.trajet }}</td>
                <td>{{ formatMontant(r.montant) }}</td>
                <td>{{ r.dateCreation | date:'dd/MM/yyyy' }}</td>
                <td><span class="badge" [ngClass]="getStatutClass(r.statut)">{{ r.statut }}</span></td>
              </tr>
              <tr *ngIf="recentReservations.length === 0"><td colspan="6" class="empty-cell">Aucune réservation récente</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 32px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 28px; }
    .stat-card { background: var(--bg-card, #fff); border-radius: 18px; padding: 24px; display: flex; align-items: center; gap: 18px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); transition: all 0.25s; }
    .stat-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .stat-icon { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0; }
    .stat-value { font-size: 28px; font-weight: 800; color: var(--text-primary); line-height: 1.1; }
    .stat-label { font-size: 13px; color: var(--text-secondary); margin-top: 4px; }
    .charts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .chart-card { padding: 28px; }
    .card-title { font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .bar-chart { display: flex; flex-direction: column; gap: 14px; }
    .bar-row { display: flex; align-items: center; gap: 12px; }
    .bar-label { width: 36px; font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    .bar-track { flex: 1; height: 10px; background: var(--bg-body, #f0f0f0); border-radius: 5px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 5px; transition: width 1s ease; }
    .bar-value { width: 30px; font-size: 13px; font-weight: 700; color: var(--text-primary); text-align: right; }
    .donut-container { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 10px 0; }
    .donut-chart { width: 160px; height: 160px; border-radius: 50%; display: flex; position: relative; overflow: hidden; box-shadow: inset 0 0 0 30px var(--bg-card, #fff); }
    .donut-segment { height: 100%; transition: flex 0.8s ease; }
    .donut-segment.wave { background: #1dc3e0; }
    .donut-segment.orange { background: #ff6600; }
    .donut-segment.cash { background: #00c853; }
    .donut-legend { display: flex; gap: 20px; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-secondary); }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 12px 16px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); }
    .data-table td { padding: 14px 16px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: rgba(26,115,232,0.02); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 32px !important; }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: #00c853; }
    .badge-warning { background: rgba(255,152,0,0.12); color: #ff9800; }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } .charts-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: 1fr; } }
  `],
})
export class DashboardCompagnieComponent implements OnInit {
  private api = inject(ApiService);

  loading = signal(true);
  stats = signal<DashboardStats>({ totalTrajets: 0, reservationsAujourdhui: 0, revenus: 0, vehiculesActifs: 0 });
  recentReservations: RecentReservation[] = [];
  payData = [45, 35, 20];

  monthlyData = [
    { label: 'Jan', value: 12, pct: 40 },
    { label: 'Fév', value: 19, pct: 63 },
    { label: 'Mar', value: 8, pct: 27 },
    { label: 'Avr', value: 15, pct: 50 },
    { label: 'Mai', value: 22, pct: 73 },
    { label: 'Jun', value: 17, pct: 57 },
  ];

  ngOnInit(): void {
    this.api.get<DashboardStats>('/compagnie/dashboard').subscribe({
      next: (data) => { this.stats.set(data || this.stats()); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
    this.loadRecent();
  }

  private loadRecent(): void {
    this.api.get<any[]>('/compagnie/reservations').subscribe({
      next: (data) => {
        this.recentReservations = (data || []).slice(0, 5).map((r: any) => ({
          id: r.id, code: r.code || '-', passager: r.passager || '-', trajet: r.trajet || '-',
          montant: this.parseMontant(r.montant, r.montantTotal, r.prix),
          dateCreation: r.dateReservation, statut: r.statut || 'CONFIRMEE',
        }));
      },
      error: () => {},
    });
  }

  private parseMontant(...values: unknown[]): number {
    const value = values.find((item) => item !== null && item !== undefined && item !== '');
    const montant = Number(value);
    return Number.isFinite(montant) ? montant : 0;
  }

  formatMontant(montant: number): string {
    return `${montant.toLocaleString('fr-FR')} FCFA`;
  }

  getStatutClass(s: string): string {
    if (s === 'CONFIRMEE') return 'badge-success';
    if (s === 'EN_ATTENTE') return 'badge-warning';
    if (s === 'ANNULEE') return 'badge-danger';
    return 'badge-info';
  }
}