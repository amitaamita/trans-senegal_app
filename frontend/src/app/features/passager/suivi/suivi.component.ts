import { Component, OnInit, AfterViewInit, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService, PositionMessage } from '../../../core/services/websocket.service';
import L from 'leaflet';

interface TrajetInfo {
  id: number;
  villeDepart: string;
  villeArrivee: string;
  dateDepart: string;
  nomCompagnie: string;
  gareDepart: { latitude: number; longitude: number; };
  gareArrivee: { latitude: number; longitude: number; };
  chauffeur: { nom: string; prenom: string; };
}

@Component({
  selector: 'app-suivi',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <a routerLink="/passager/dashboard" class="back-link">← Retour</a>
        <h1 class="page-title">📍 Suivi en temps réel</h1>
        <p class="page-subtitle">{{ trajet()?.villeDepart }} → {{ trajet()?.villeArrivee }}</p>
      </div>

      <div class="map-wrapper stagger-2 animate-fade-in-up" style="opacity:0">
        <div #mapEl class="map" id="suivi-map"></div>

        <!-- Bus Info Card -->
        <div class="bus-info-card" *ngIf="busPosition()">
          <div class="bus-info-header">
            <div class="bus-icon">🚌</div>
            <div>
              <div class="bus-company">{{ trajet()?.nomCompagnie }}</div>
              <div class="bus-route">{{ trajet()?.villeDepart }} → {{ trajet()?.villeArrivee }}</div>
            </div>
          </div>
          <div class="bus-info-details">
            <div class="info-row">
              <span class="info-label">🧑‍✈️ Chauffeur</span>
              <span class="info-value">{{ trajet()?.chauffeur?.nom }} {{ trajet()?.chauffeur?.prenom }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">📍 Position</span>
              <span class="info-value">{{ busPosition()!.latitude.toFixed(4) }}, {{ busPosition()!.longitude.toFixed(4) }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">🕐 Dernière mise à jour</span>
              <span class="info-value">{{ lastUpdate() }}</span>
            </div>
          </div>
        </div>

        <!-- Waiting State -->
        <div class="waiting-overlay" *ngIf="!loading() && !busPosition()">
          <div class="waiting-pulse"></div>
          <p>En attente du signal GPS...</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 32px 24px; display: flex; flex-direction: column; height: calc(100vh - 80px); max-width: 1400px; margin: 0 auto; }
    .page-header { margin-bottom: 20px; flex-shrink: 0; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .back-link { font-size: 13px; color: var(--primary, #1a73e8); text-decoration: none; font-weight: 600; display: inline-block; margin-bottom: 8px; }
    .map-wrapper { flex: 1; position: relative; border-radius: 20px; overflow: hidden; min-height: 400px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .map { width: 100%; height: 100%; min-height: 400px; z-index: 1; }
    .bus-info-card {
      position: absolute; bottom: 20px; left: 20px; right: 20px; z-index: 1000;
      background: var(--bg-card, #fff); border-radius: 16px; padding: 18px 22px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.15); max-width: 360px;
    }
    .bus-info-header { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    .bus-icon { font-size: 28px; }
    .bus-company { font-size: 16px; font-weight: 800; color: var(--text-primary); }
    .bus-route { font-size: 13px; color: var(--text-muted); }
    .info-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; border-bottom: 1px solid var(--border-light, #e8eaed); }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: var(--text-muted); }
    .info-value { color: var(--text-primary); font-weight: 600; }
    .waiting-overlay {
      position: absolute; inset: 0; z-index: 999; display: flex; flex-direction: column;
      align-items: center; justify-content: center; background: rgba(255,255,255,0.85);
    }
    .waiting-overlay p { color: var(--text-secondary); font-size: 15px; margin-top: 16px; font-weight: 500; }
    .waiting-pulse { width: 48px; height: 48px; border-radius: 50%; background: var(--primary, #1a73e8); animation: pulse 1.5s ease infinite; }
    @keyframes pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.5; } }
    @media (max-width: 768px) {
      .bus-info-card { left: 10px; right: 10px; bottom: 10px; max-width: none; }
    }
  `],
})
export class SuiviComponent implements OnInit, AfterViewInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  loading = signal(true);
  trajet = signal<TrajetInfo | null>(null);
  busPosition = signal<PositionMessage | null>(null);
  lastUpdate = signal('En attente...');

  private map: L.Map | null = null;
  private busMarker: L.Marker | null = null;
  private trajetId = 0;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('trajetId');
    if (!id) return;
    this.trajetId = Number(id);
    this.ws.connect();

    this.api.get<TrajetInfo>(`/trajets/${this.trajetId}`).subscribe({
      next: (data) => {
        this.trajet.set(data);
        this.loading.set(false);
        setTimeout(() => this.initMap(data), 100);
      },
      error: () => { this.loading.set(false); },
    });

    this.ws.subscribeToTrajet(this.trajetId).subscribe({
      next: (pos) => {
        this.busPosition.set(pos);
        this.lastUpdate.set(new Date(pos.timestamp).toLocaleTimeString('fr-FR'));
        this.updateBusMarker(pos.latitude, pos.longitude);
      },
    });
  }

  ngAfterViewInit(): void { }

  private initMap(data: TrajetInfo): void {
    if (this.map) return;
    const dep = data.gareDepart || { latitude: 14.6937, longitude: -17.4441 };
    const arr = data.gareArrivee || { latitude: 12.5833, longitude: -16.2719 };

    this.map = L.map('suivi-map').setView([14.5, -14.5], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(this.map);

    const routeLine = L.polyline([
      [dep.latitude, dep.longitude],
      [arr.latitude, arr.longitude]
    ], { color: '#1a73e8', weight: 4, dashArray: '10 6', opacity: 0.7 }).addTo(this.map);

    L.marker([dep.latitude, dep.longitude]).addTo(this.map).bindPopup(`<b>Départ</b><br/>${data.villeDepart}`);
    L.marker([arr.latitude, arr.longitude]).addTo(this.map).bindPopup(`<b>Arrivée</b><br/>${data.villeArrivee}`);

    this.map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

    const busIcon = L.divIcon({
      className: 'bus-marker-icon',
      html: '<div style="font-size:28px;text-shadow:0 2px 6px rgba(0,0,0,0.3);">🚌</div>',
      iconSize: [36, 36], iconAnchor: [18, 18],
    });
    this.busMarker = L.marker([dep.latitude, dep.longitude], { icon: busIcon }).addTo(this.map);
  }

  private updateBusMarker(lat: number, lng: number): void {
    if (!this.busMarker || !this.map) return;
    this.busMarker.setLatLng([lat, lng]);
    this.map.panTo([lat, lng], { animate: true, duration: 0.5 });
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }
}
