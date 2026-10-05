import { Component, AfterViewInit, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService } from '../../../core/services/websocket.service';
import L from 'leaflet';

interface BusInfo {
  id: number; trajetId: number; villeDepart: string; villeArrivee: string;
  chauffeur?: { nom: string; prenom: string; };
  compagnie?: { nom: string; };
  dernierePosition?: { latitude: number; longitude: number; };
}

@Component({
  selector: 'app-bus-carte',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="map-page">
      <div class="map-full" id="bus-carte-map"></div>

      <!-- Legend -->
      <div class="legend stagger-1 animate-fade-in-up" style="opacity:0">
        <h4 class="legend-title">🚌 Bus actifs</h4>
        <div class="legend-count">{{ busCount() }} en circulation</div>
        <div class="legend-items">
          <div class="legend-item"><span class="dot" style="background:#1a73e8;"></span> En mouvement</div>
          <div class="legend-item"><span class="dot" style="background:#ff9800;"></span> Arrêté</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .map-page { position: relative; height: calc(100vh - 80px); margin: 0 -24px; }
    .map-full { width: 100%; height: 100%; }
    .legend { position: absolute; top: 24px; right: 24px; z-index: 1000; background: var(--bg-card, #fff); border-radius: 16px; padding: 20px; box-shadow: 0 8px 32px rgba(0,0,0,0.12); min-width: 200px; }
    .legend-title { margin: 0 0 4px 0; font-size: 16px; font-weight: 700; color: var(--text-primary); }
    .legend-count { font-size: 13px; color: var(--text-muted); margin-bottom: 14px; }
    .legend-items { display: flex; flex-direction: column; gap: 8px; }
    .legend-item { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-secondary); }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
  `],
})
export class BusCarteComponent implements AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  busCount = signal(0);
  private map: L.Map | null = null;
  private markers: Map<number, L.Marker> = new Map();

  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 200);
    this.ws.connect();
    this.loadBuses();
  }

  private initMap(): void {
    if (this.map) return;
    this.map = L.map('bus-carte-map').setView([14.5, -14.5], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OSM' }).addTo(this.map);
  }

  private loadBuses(): void {
    this.api.get<BusInfo[]>('/trajets?statut=EN_COURS').subscribe({
      next: (data) => {
        const buses = data || [];
        this.busCount.set(buses.length);
        buses.forEach(b => {
          if (b.dernierePosition) this.addMarker(b);
        });
      },
      error: () => {},
    });
  }

  private addMarker(b: BusInfo): void {
    if (!this.map || !b.dernierePosition) return;
    const colors = ['#1a73e8', '#ff6600', '#00c853', '#9c27b0', '#e91e63'];
    const color = colors[b.id % colors.length];
    const icon = L.divIcon({
      className: 'bus-map-marker',
      html: `<div style="width:36px;height:36px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 3px 10px rgba(0,0,0,0.25);border:3px solid #fff;">🚌</div>`,
      iconSize: [36, 36], iconAnchor: [18, 18],
    });
    const marker = L.marker([b.dernierePosition.latitude, b.dernierePosition.longitude], { icon }).addTo(this.map);
    marker.bindPopup(`
      <div style="min-width:160px;"><b>${b.villeDepart} → ${b.villeArrivee}</b><br/>
      Chauffeur: ${b.chauffeur?.prenom || ''} ${b.chauffeur?.nom || ''}<br/>
      Compagnie: ${b.compagnie?.nom || '-'}</div>
    `);
    this.markers.set(b.id, marker);
  }

  ngOnDestroy(): void { this.map?.remove(); this.map = null; }
}
