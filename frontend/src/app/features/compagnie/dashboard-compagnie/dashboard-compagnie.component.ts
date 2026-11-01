import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface DashboardStats {
  totalTrajets: number;
  totalReservations: number;
  revenus: number;
  vehiculesActifs: number;
  reservationsParMois?: { label: string; value: number }[];
  paiementWave?: number;
  paiementOrangeMoney?: number;
}

interface RecentReservation {
  id: number;
  code: string;
  passager: string;
  trajet: string;
  montant: number;
  dateDepartTrajet: string;
  heureDepartTrajet: string;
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
        <h1 class="page-title"><span class="material-icons page-title-icon">dashboard</span>Tableau de bord</h1>
        <p class="page-subtitle">Vue d'ensemble de votre activité</p>
      </div>

      <!-- Stat Cards -->
      <div class="stats-grid">
        <div class="stat-card stagger-2 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(26,115,232,0.1);color:#1a73e8;"><span class="material-icons">route</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalTrajets }}</div>
            <div class="stat-label">Total Trajets</div>
          </div>
        </div>
        <div class="stat-card stagger-3 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(0,200,83,.1);color:#00c853;"><span class="material-icons">confirmation_number</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalReservations }}</div>
            <div class="stat-label">Réservations</div>
          </div>
        </div>
        <div class="stat-card stagger-4 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(255,152,0,0.1);color:#ff9800;"><span class="material-icons">payments</span></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().revenus | number:'1.0-0' }} <span class="stat-unit">FCFA</span></div>
            <div class="stat-label">Revenus</div>
          </div>
        </div>
        <div class="stat-card stagger-5 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon" style="background:rgba(156,39,176,0.1);color:var(--purple);"><span class="material-icons">directions_bus</span></div>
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
          <!-- Un seul moyen utilisé : un disque plein n'apporte rien, on affiche un résumé -->
          <div class="pay-single" *ngIf="moyenUnique as m">
            <span class="pay-single-dot" [style.background]="m.couleur"></span>
            <div>
              <div class="pay-single-value">100 %</div>
              <div class="pay-single-label">des paiements via {{ m.nom }}</div>
            </div>
          </div>
          <div class="pay-empty" *ngIf="!hasPayments">
            <span class="material-icons">account_balance_wallet</span>
            <span>Aucun paiement enregistré pour le moment</span>
          </div>
          <div class="donut-container" *ngIf="hasPayments && !moyenUnique">
            <div class="donut-chart">
              <div class="donut-segment wave" [style.flex]="payData[0] + ' 0 0'"></div>
              <div class="donut-segment orange" [style.flex]="payData[1] + ' 0 0'"></div>
            </div>
            <div class="donut-legend">
              <div class="legend-item"><span class="dot" style="background:#1dc3e0;"></span> Wave ({{ payData[0] }} %)</div>
              <div class="legend-item"><span class="dot" style="background:#ff6600;"></span> Orange Money ({{ payData[1] }} %)</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Reservations -->
      <div class="card recent-card stagger-8 animate-fade-in-up" style="opacity:0; margin-top: 24px;">
        <h3 class="card-title">Réservations récentes</h3>
        <div class="table-wrap">
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Code</th><th>Passager</th><th>Trajet</th><th>Départ du trajet</th><th>Montant</th><th>Date et heure d'achat</th><th>Statut</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of recentReservations">
                <td data-label="Code"><strong>{{ r.code }}</strong></td>
                <td data-label="Passager">{{ r.passager }}</td>
                <td data-label="Trajet">{{ r.trajet }}</td>
                <td data-label="Départ du trajet">{{ formatDepartTrajet(r.dateDepartTrajet, r.heureDepartTrajet) }}</td>
                <td data-label="Montant">{{ formatMontant(r.montant) }}</td>
                <td data-label="Date et heure d'achat">{{ r.dateCreation | date:'dd/MM/yyyy à HH:mm' }}</td>
                <td data-label="Statut"><span class="badge" [ngClass]="getStatutClass(r.statut)">{{ getStatutLabel(r.statut) }}</span></td>
              </tr>
              <tr *ngIf="recentReservations.length === 0"><td colspan="7" class="empty-cell">Aucune réservation récente</td></tr>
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
    .stat-unit { font-size: 14px; font-weight: 600; color: var(--text-secondary); }
    .stat-icon .material-icons { font-size: 26px; }
    .stat-label { font-size: 13px; color: var(--text-secondary); margin-top: 4px; }
    .charts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .chart-card { padding: 28px; }
    .card-title { font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .bar-chart { display: flex; flex-direction: column; gap: 14px; }
    .bar-row { display: flex; align-items: center; gap: 12px; }
    .bar-track { flex: 1; height: 10px; background: var(--chart-track-bg, #e2e8f0); border-radius: 5px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 5px; transition: width 1s ease; }
    .bar-value { width: 30px; font-size: 13px; font-weight: 700; color: var(--text-primary); text-align: right; }
    .donut-container { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 10px 0; }
    .donut-chart { width: 160px; height: 160px; border-radius: 50%; display: flex; position: relative; overflow: hidden; box-shadow: inset 0 0 0 30px var(--bg-card, #fff); background: var(--chart-track-bg, #e2e8f0); }
    .donut-segment { height: 100%; transition: flex 0.8s ease; }
    .donut-segment.wave { background: #1dc3e0; }
    .donut-segment.orange { background: #ff6600; }
    .donut-chart.donut-empty { background: var(--chart-track-bg, #141922); }
    .recent-card { padding: 0; }
    .recent-card .card-title { padding: 24px 28px 4px; margin: 0 0 12px 0; }
    .pay-single { display: flex; align-items: center; justify-content: center; gap: 18px; padding: 36px 0; }
    .pay-single-dot { width: 56px; height: 56px; border-radius: 50%; flex-shrink: 0; box-shadow: inset 0 0 0 14px var(--bg-card); }
    .pay-single-value { font-size: 32px; font-weight: 800; color: var(--text-primary); line-height: 1.1; }
    .pay-single-label { font-size: 14px; color: var(--text-secondary); margin-top: 4px; }
    .pay-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 40px 0; color: var(--text-muted); font-size: 14px; }
    .pay-empty .material-icons { font-size: 40px; }
    .donut-legend { display: flex; gap: 20px; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-secondary); }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 12px 16px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-secondary, #f8f8f8); }
    .data-table td { padding: 14px 16px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: var(--primary-light); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 32px !important; }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-warning { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } .charts-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: 1fr; } }
  `],
})
export class DashboardCompagnieComponent implements OnInit {
  private api = inject(ApiService);

  loading = signal(true);
  stats = signal<DashboardStats>({ totalTrajets: 0, totalReservations: 0, revenus: 0, vehiculesActifs: 0 });
  recentReservations: RecentReservation[] = [];
  payData = [0, 0];
  hasPayments = false;
  monthlyData: { label: string; value: number; pct: number }[] = [];

  /** Moyen de paiement utilisé seul (100 %), sinon null. */
  get moyenUnique(): { nom: string; couleur: string } | null {
    if (!this.hasPayments) return null;
    if (this.payData[0] === 100) return { nom: 'Wave', couleur: '#1dc3e0' };
    if (this.payData[1] === 100) return { nom: 'Orange Money', couleur: '#ff6600' };
    return null;
  }

  ngOnInit(): void {
    this.api.get<DashboardStats>('/compagnie/dashboard').subscribe({
      next: (data) => {
        if (data) {
          this.stats.set(data);
          const mois = data.reservationsParMois || [];
          const max = Math.max(1, ...mois.map(m => m.value));
          this.monthlyData = mois.map(m => ({ ...m, pct: Math.round((m.value / max) * 100) }));
          const wave = data.paiementWave || 0;
          const orange = data.paiementOrangeMoney || 0;
          const total = wave + orange;
          this.hasPayments = total > 0;
          this.payData = total > 0 ? [Math.round((wave / total) * 100), Math.round((orange / total) * 100)] : [0, 0];
        }
        this.loading.set(false);
      },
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
          dateDepartTrajet: r.dateDepart || '', heureDepartTrajet: r.heureDepart || '',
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

  formatDepartTrajet(dateDepart: string, heureDepart?: string): string {
    if (!dateDepart) return 'Horaire non renseigné';
    const [date, time] = dateDepart.split('T');
    const [year, month, day] = (date || '').split('-');
    if (!year || !month || !day) return 'Horaire non renseigné';
    const heure = (heureDepart || time || '').slice(0, 5);
    return `${day}/${month}/${year}${heure ? ` à ${heure}` : ''}`;
  }

  getStatutClass(s: string): string {
    if (s === 'CONFIRMEE') return 'badge-success';
    if (s === 'EN_ATTENTE' || s === 'EN_COURS') return 'badge-warning';
    if (s === 'ANNULEE') return 'badge-danger';
    return 'badge-info';
  }

  getStatutLabel(s: string): string {
    const m: Record<string, string> = { CONFIRMEE: 'Confirmée', EN_ATTENTE: 'En attente', EN_COURS: 'En cours', TERMINE: 'Terminé', ANNULEE: 'Annulée' };
    return m[s] || s;
  }
}