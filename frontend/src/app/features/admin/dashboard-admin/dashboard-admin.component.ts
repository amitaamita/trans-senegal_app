import { Component, OnInit, AfterViewInit, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService, PositionMessage } from '../../../core/services/websocket.service';
import { NotificationService } from '../../../core/services/notification.service';
import L from 'leaflet';

interface AdminDashboard {
  totalUtilisateurs: number;
  totalTrajets: number;
  totalReservations: number;
  revenus: number;
}

interface Activity {
  id: number; type: string; message: string; date: string;
}

@Component({
  selector: 'app-dashboard-admin',
  standalone: true,
  imports: [CommonModule, DatePipe],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🏛️ Administration</h1>
          <p class="page-subtitle">Vue d'ensemble du système Trans Sénégal</p>
        </div>
      </div>

      <!-- Stat Cards -->
      <div class="stats-grid">
        <div class="stat-card stagger-2 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(26,115,232,0.1);color:#1a73e8;">👥</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalUtilisateurs }}</div>
            <div class="stat-label">Utilisateurs</div>
          </div>
          <div class="stat-trend up">↑ 12%</div>
        </div>
        <div class="stat-card stagger-3 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(0,200,83,0.1);color:#00c853;">🛣️</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalTrajets }}</div>
            <div class="stat-label">Trajets</div>
          </div>
          <div class="stat-trend up">↑ 8%</div>
        </div>
        <div class="stat-card stagger-4 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(255,152,0,0.1);color:#ff9800;">🎫</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().totalReservations }}</div>
            <div class="stat-label">Réservations</div>
          </div>
          <div class="stat-trend up">↑ 24%</div>
        </div>
        <div class="stat-card stagger-5 animate-fade-in-up" style="opacity:0">
          <div class="stat-icon-wrap" style="background:rgba(156,39,176,0.1);color:#9c27b0;">💰</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats().revenus | number:'1.0-0' }}</div>
            <div class="stat-label">Revenus (F CFA)</div>
          </div>
          <div class="stat-trend up">↑ 15%</div>
        </div>
      </div>

      <!-- Charts + Map Row -->
      <div class="main-grid">
        <!-- Live Map -->
        <div class="card map-card stagger-6 animate-fade-in-up" style="opacity:0">
          <div class="card-title-row">
            <h3 class="card-title">🚌 Bus en temps réel</h3>
            <div class="live-dot"></div>
            <span class="live-text">LIVE</span>
          </div>
          <div class="admin-map" id="admin-map"></div>
        </div>

        <!-- Bar Chart (CSS) -->
        <div class="card chart-card stagger-7 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Réservations par mois</h3>
          <div class="bar-chart">
            <div class="bar-row" *ngFor="let m of monthlyData">
              <span class="bar-label">{{ m.label }}</span>
              <div class="bar-track"><div class="bar-fill" [style.width]="m.pct + '%'" [style.background]="m.pct > 70 ? '#1a73e8' : m.pct > 40 ? '#ff9800' : '#00c853'"></div></div>
              <span class="bar-value">{{ m.value }}</span>
            </div>
          </div>

          <h3 class="card-title" style="margin-top:28px;">Utilisateurs par rôle</h3>
          <div class="pie-chart">
            <div class="pie-segment seg-admin" [style.flex]="roleData[0] + ' 0 0'"></div>
            <div class="pie-segment seg-compagnie" [style.flex]="roleData[1] + ' 0 0'"></div>
            <div class="pie-segment seg-chauffeur" [style.flex]="roleData[2] + ' 0 0'"></div>
            <div class="pie-segment seg-passager" [style.flex]="roleData[3] + ' 0 0'"></div>
          </div>
          <div class="pie-legend">
            <div class="legend-item"><span class="dot" style="background:#9c27b0;"></span> Admin ({{ roleData[0] }}%)</div>
            <div class="legend-item"><span class="dot" style="background:#1a73e8;"></span> Compagnie ({{ roleData[1] }}%)</div>
            <div class="legend-item"><span class="dot" style="background:#ff9800;"></span> Chauffeur ({{ roleData[2] }}%)</div>
            <div class="legend-item"><span class="dot" style="background:#00c853;"></span> Passager ({{ roleData[3] }}%)</div>
          </div>
        </div>
      </div>

      <!-- Recent Activity -->
      <div class="card activity-card stagger-8 animate-fade-in-up" style="opacity:0">
        <h3 class="card-title">📋 Activité récente</h3>
        <div class="activity-list">
          <div class="activity-item" *ngFor="let a of activities">
            <div class="activity-icon">{{ getActivityIcon(a.type) }}</div>
            <div class="activity-info">
              <span class="activity-msg">{{ a.message }}</span>
              <span class="activity-time">{{ a.date | date:'dd/MM/yyyy HH:mm' }}</span>
            </div>
          </div>
          <div *ngIf="activities.length === 0" class="empty-cell">Aucune activité récente</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1400px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 28px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 28px; }
    .stat-card { background: var(--bg-card, #fff); border-radius: 18px; padding: 24px; display: flex; align-items: center; gap: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); transition: all 0.25s; position: relative; }
    .stat-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .stat-icon-wrap { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0; }
    .stat-value { font-size: 26px; font-weight: 800; color: var(--text-primary); line-height: 1.1; }
    .stat-label { font-size: 13px; color: var(--text-muted); margin-top: 4px; }
    .stat-trend { position: absolute; top: 20px; right: 20px; font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: 6px; }
    .stat-trend.up { background: rgba(0,200,83,0.1); color: #00c853; }
    .main-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 28px; }
    .map-card { padding: 20px; }
    .card-title-row { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
    .card-title { font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .card-title-row .card-title { margin-bottom: 0; }
    .live-dot { width: 8px; height: 8px; border-radius: 50%; background: #f44336; animation: blink 1s ease infinite; }
    .live-text { font-size: 11px; font-weight: 800; color: #f44336; letter-spacing: 1px; }
    @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
    .admin-map { height: 340px; border-radius: 14px; overflow: hidden; }
    .chart-card { padding: 28px; }
    .bar-chart { display: flex; flex-direction: column; gap: 12px; }
    .bar-row { display: flex; align-items: center; gap: 10px; }
    .bar-label { width: 34px; font-size: 13px; color: var(--text-muted); font-weight: 600; }
    .bar-track { flex: 1; height: 10px; background: var(--bg-body, #f0f0f0); border-radius: 5px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 5px; transition: width 1s ease; }
    .bar-value { width: 30px; font-size: 13px; font-weight: 700; color: var(--text-primary); text-align: right; }
    .pie-chart { width: 180px; height: 180px; border-radius: 50%; display: flex; overflow: hidden; box-shadow: inset 0 0 0 36px var(--bg-card, #fff); margin: 16px auto; }
    .pie-segment { height: 100%; transition: flex 0.8s ease; }
    .seg-admin { background: #9c27b0; }
    .seg-compagnie { background: #1a73e8; }
    .seg-chauffeur { background: #ff9800; }
    .seg-passager { background: #00c853; }
    .pie-legend { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-secondary); }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .activity-card { padding: 24px; }
    .activity-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
    .activity-item { display: flex; align-items: center; gap: 14px; padding: 12px; border-radius: 12px; transition: background 0.2s; }
    .activity-item:hover { background: var(--bg-body, #f5f5f5); }
    .activity-icon { font-size: 24px; flex-shrink: 0; }
    .activity-info { display: flex; flex-direction: column; gap: 2px; }
    .activity-msg { font-size: 14px; color: var(--text-primary); }
    .activity-time { font-size: 12px; color: var(--text-muted); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 32px; }
    @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } .main-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: 1fr; } }
  `],
})
export class DashboardAdminComponent implements OnInit, AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  stats = signal<AdminDashboard>({ totalUtilisateurs: 0, totalTrajets: 0, totalReservations: 0, revenus: 0 });
  activities: Activity[] = [];
  roleData = [5, 15, 20, 60];
  monthlyData = [
    { label: 'Jan', value: 45, pct: 56 }, { label: 'Fév', value: 62, pct: 78 },
    { label: 'Mar', value: 38, pct: 48 }, { label: 'Avr', value: 55, pct: 69 },
    { label: 'Mai', value: 80, pct: 100 }, { label: 'Jun', value: 68, pct: 85 },
  ];

  private map: L.Map | null = null;
  private busMarkers: Map<number, L.Marker> = new Map();

  ngOnInit(): void {
    this.api.get<AdminDashboard>('/admin/dashboard').subscribe({
      next: (data) => { if (data) this.stats.set(data); },
      error: () => {},
    });
    this.ws.connect();
    this.loadActiveBuses();
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 200);
  }

  private initMap(): void {
    if (this.map) return;
    this.map = L.map('admin-map').setView([14.5, -14.5], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OSM' }).addTo(this.map);
  }

  private loadActiveBuses(): void {
    this.api.get<any[]>('/trajets?statut=EN_COURS').subscribe({
      next: (data) => {
        (data || []).forEach(t => {
          if (t.dernierePosition) this.addBusMarker(t.id, t.dernierePosition.latitude, t.dernierePosition.longitude, t);
        });
      },
      error: () => {},
    });
  }

  private addBusMarker(id: number, lat: number, lng: number, data: any): void {
    if (!this.map) return;
    const icon = L.divIcon({
      className: 'admin-bus-icon',
      html: '<div style="font-size:24px;text-shadow:0 2px 6px rgba(0,0,0,0.3);">🚌</div>',
      iconSize: [32, 32], iconAnchor: [16, 16],
    });
    const marker = L.marker([lat, lng], { icon }).addTo(this.map);
    marker.bindPopup(`<b>${data.villeDepart || ''} → ${data.villeArrivee || ''}</b><br/>Chauffeur: ${data.chauffeur?.nom || '-'}<br/>Compagnie: ${data.compagnie?.nom || '-'}`);
    this.busMarkers.set(id, marker);
  }

  getActivityIcon(type: string): string {
    if (type === 'RESERVATION') return '🎫';
    if (type === 'INSCRIPTION') return '👤';
    if (type === 'TRAJET') return '🛣️';
    return '📋';
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }
}
