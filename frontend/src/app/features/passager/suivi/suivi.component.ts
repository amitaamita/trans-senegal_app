import { Component, OnInit, AfterViewInit, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService, PositionMessage } from '../../../core/services/websocket.service';
import L from 'leaflet';

const VILLES_SENEGAL_COORDS: Record<string, { latitude: number; longitude: number }> = {
  'dakar': { latitude: 14.6937, longitude: -17.4441 },
  'pikine': { latitude: 14.7645, longitude: -17.3904 },
  'rufisque': { latitude: 14.7160, longitude: -17.2701 },
  'mbour': { latitude: 14.4207, longitude: -16.9715 },
  'touba': { latitude: 14.8525, longitude: -15.8797 },
  'thies': { latitude: 14.7936, longitude: -16.9261 },
  'thiès': { latitude: 14.7936, longitude: -16.9261 },
  'saint-louis': { latitude: 16.0288, longitude: -16.4833 },
  'kaolack': { latitude: 14.1819, longitude: -16.0736 },
  'diourbel': { latitude: 14.6506, longitude: -16.2367 },
  'ziguinchor': { latitude: 12.5833, longitude: -16.2667 },
  'louga': { latitude: 15.6171, longitude: -16.2226 },
  'tamba': { latitude: 13.7707, longitude: -13.6673 },
  'tambacounda': { latitude: 13.7707, longitude: -13.6673 },
  'fatick': { latitude: 14.3286, longitude: -16.4089 },
  'kolda': { latitude: 12.8833, longitude: -14.9500 },
  'darou mousty': { latitude: 15.0407, longitude: -16.0482 },
  'tivaouane': { latitude: 14.9500, longitude: -16.8167 },
};

interface TrajetInfo {
  id: number;
  villeDepart: string;
  villeArrivee: string;
  dateDepart: string;
  dureeEstimee?: number;
  statut: string;
  nomCompagnie: string;
  gareDepart: { ville?: string; latitude: number; longitude: number; };
  gareArrivee: { ville?: string; latitude: number; longitude: number; };
  compagnie?: { nomCompagnie?: string; nom?: string };
  chauffeur: { nom: string; prenom: string; };
}

@Component({
  selector: 'app-suivi',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <a routerLink="/passager" class="back-link">← Retour</a>
        <h1 class="page-title"><span class="material-icons page-title-icon">my_location</span>Suivi en temps réel</h1>
        <p class="page-subtitle">{{ trajet()?.villeDepart }} → {{ trajet()?.villeArrivee }}</p>
      </div>

      <div class="map-wrapper stagger-2 animate-fade-in-up" style="opacity:0">
        <div #mapEl *ngIf="trajet()" class="map" id="suivi-map"></div>

        <!-- Bus Info Card -->
        <div class="bus-info-card" *ngIf="busPosition()">
          <div class="bus-info-header">
            <span class="material-icons bus-icon">directions_bus</span>
            <div>
              <div class="bus-company">{{ trajet()?.nomCompagnie }}</div>
              <div class="bus-route">{{ trajet()?.villeDepart }} → {{ trajet()?.villeArrivee }}</div>
            </div>
          </div>
          <div class="bus-info-details">
            <div class="info-row">
              <span class="info-label"><span class="material-icons">badge</span>Chauffeur</span>
              <span class="info-value">{{ trajet()?.chauffeur?.prenom }} {{ trajet()?.chauffeur?.nom }}</span>
            </div>
            <div class="info-row">
              <span class="info-label"><span class="material-icons">location_on</span>Position</span>
              <span class="info-value">{{ busPosition()!.latitude.toFixed(4) }}, {{ busPosition()!.longitude.toFixed(4) }}</span>
            </div>
            <div class="info-row">
              <span class="info-label"><span class="material-icons">schedule</span>Dernière mise à jour</span>
              <span class="info-value">{{ lastUpdate() }}</span>
            </div>
          </div>
        </div>

        <!-- Waiting / Status State -->
        <div class="waiting-overlay" *ngIf="!loading() && (!gpsActivated() || trackingStopped() || tripFinished())">
          <div class="waiting-pulse" [style.background]="trackingStopped() || tripFinished() ? '#9e9e9e' : 'var(--primary, #1a73e8)'"></div>
          <p *ngIf="tripFinished()">Trajet terminé.</p>
          <p *ngIf="!tripFinished() && trackingStopped()">Le chauffeur a arrêté le suivi GPS.</p>
          <p *ngIf="!tripFinished() && !trackingStopped() && notStarted()">Le trajet n'a pas encore commencé. Départ prévu le {{ trajet()?.dateDepart | date:'dd/MM/yyyy à HH:mm' }}</p>
          <p *ngIf="!tripFinished() && !trackingStopped() && !notStarted()">Véhicule à la gare de départ ({{ trajet()?.villeDepart || 'Départ' }})</p>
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
    .bus-icon { font-size: 28px; color: var(--primary); }
    .bus-company { font-size: 16px; font-weight: 800; color: var(--text-primary); }
    .bus-route { font-size: 13px; color: var(--text-muted); }
    .info-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; border-bottom: 1px solid var(--border-light, #e8eaed); }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px; }
    .info-label .material-icons { font-size: 15px; }
    .info-value { color: var(--text-primary); font-weight: 600; }
    .waiting-overlay {
      position: absolute; top: 16px; right: 16px; z-index: 999; display: flex; align-items: center;
      gap: 10px; padding: 9px 14px; border-radius: 24px; background: rgba(255,255,255,0.92);
      box-shadow: 0 2px 10px rgba(0,0,0,0.16); pointer-events: none;
    }
    .waiting-overlay.waiting-placeholder {
      inset: 0; top: 0; right: 0; flex-direction: column; justify-content: center;
      gap: 16px; padding: 24px; border-radius: 0; background: #dedede; box-shadow: none;
    }
    .waiting-overlay p { color: #334155; font-size: 13px; margin: 0; font-weight: 600; }
    .waiting-overlay.waiting-placeholder p { font-size: 16px; color: #89929d; }
    .waiting-pulse { width: 12px; height: 12px; flex: 0 0 12px; border-radius: 50%; background: var(--primary, #1a73e8); animation: pulse 1.5s ease infinite; }
    .waiting-placeholder .waiting-pulse { width: 72px; height: 72px; flex-basis: 72px; }
    @keyframes pulse { 0%, 100% { transform: scale(0.85); opacity: 0.7; } 50% { transform: scale(1.15); opacity: 1; } }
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
  gpsActivated = signal(false);
  trackingStopped = signal(false);
  tripFinished = signal(false);
  notStarted = signal(false);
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
      next: (raw) => {
        const data: TrajetInfo = {
          ...raw,
          villeDepart: raw.villeDepart ?? raw.gareDepart?.ville ?? '',
          villeArrivee: raw.villeArrivee ?? raw.gareArrivee?.ville ?? '',
          nomCompagnie: raw.nomCompagnie ?? raw.compagnie?.nomCompagnie ?? raw.compagnie?.nom ?? '',
        };
        this.trajet.set(data);
        // Terminé seulement quand le statut l'indique ou que la durée estimée est écoulée
        const depart = data.dateDepart ? new Date(data.dateDepart).getTime() : NaN;
        const finPrevue = depart + (data.dureeEstimee ?? 0) * 60_000;
        const termine = data.statut === 'TERMINE' || (!!data.dureeEstimee && finPrevue <= Date.now());
        this.tripFinished.set(termine);
        this.notStarted.set(!termine && depart > Date.now());
        this.trackingStopped.set(termine);
        this.loading.set(false);

        // Initialisation de la position : SUR LA VILLE DE DÉPART
        const depCoords = this.resolveCoordinates(data.villeDepart, data.gareDepart, { latitude: 14.6937, longitude: -17.4441 });
        const initialPos: PositionMessage = {
          trajetId: this.trajetId,
          latitude: depCoords.latitude,
          longitude: depCoords.longitude,
          timestamp: new Date().toISOString(),
        };
        this.busPosition.set(initialPos);
        this.lastUpdate.set('Aucune position GPS reçue');
        setTimeout(() => this.initMap(data, initialPos), 50);

        this.fetchLatestPosition();
        this.pollId = setInterval(() => this.fetchLatestPosition(), 5000);
      },
      error: () => { this.loading.set(false); },
    });

    this.ws.subscribeToTrajet(this.trajetId).subscribe({
      next: (pos) => {
        if (pos.type === 'STOPPED') {
          this.trackingStopped.set(true);
          return;
        }
        this.setBusPosition(pos);
      },
    });
  }

  ngAfterViewInit(): void { }

  private pollId: any = null;

  private fetchLatestPosition(): void {
    if (this.trackingStopped()) return;
    this.api.get<PositionMessage[]>(`/position/trajet/${this.trajetId}`).subscribe({
      next: (positions) => {
        if (positions.length > 0) this.setBusPosition(positions[0]);
      },
    });
  }

  private setBusPosition(position: PositionMessage): void {
    if (typeof position.latitude !== 'number' || typeof position.longitude !== 'number') return;
    const data = this.trajet();
    if (!data) return;

    let lat = position.latitude;
    let lng = position.longitude;
    if (lat < 0 && Math.abs(lat) >= 11 && Math.abs(lat) <= 18) lat = Math.abs(lat);
    if (lng > 0 && lng >= 11 && lng <= 18) lng = -Math.abs(lng);

    const normPosition: PositionMessage = {
      ...position,
      latitude: lat,
      longitude: lng
    };

    this.gpsActivated.set(true);
    this.trackingStopped.set(false);
    this.busPosition.set(normPosition);
    this.lastUpdate.set(new Date(position.timestamp).toLocaleTimeString('fr-FR'));
    if (this.map) {
      this.updateBusMarker(lat, lng);
    } else {
      this.initMap(data, normPosition);
    }
  }


  private resolveCoordinates(
    ville?: string,
    gare?: { latitude?: number; longitude?: number } | null,
    fallback: { latitude: number; longitude: number } = { latitude: 14.6937, longitude: -17.4441 }
  ): { latitude: number; longitude: number } {
    if (gare && typeof gare.latitude === 'number' && typeof gare.longitude === 'number' && !isNaN(gare.latitude) && !isNaN(gare.longitude)) {
      let lat = gare.latitude;
      let lng = gare.longitude;
      // Au Sénégal: latitude toujours positive (~12 à 17), longitude toujours négative (~-18 à -11)
      if (lat < 0 && Math.abs(lat) >= 11 && Math.abs(lat) <= 18) lat = Math.abs(lat);
      if (lng > 0 && lng >= 11 && lng <= 18) lng = -Math.abs(lng);

      if (lat >= 11.5 && lat <= 17.5 && lng <= -11.0 && lng >= -18.0) {
        return { latitude: lat, longitude: lng };
      }
    }
    const key = (ville || '').trim().toLowerCase();
    for (const [nom, coords] of Object.entries(VILLES_SENEGAL_COORDS)) {
      if (key && (key.includes(nom) || nom.includes(key))) {
        return coords;
      }
    }
    return fallback;
  }

  private initMap(data: TrajetInfo, position: PositionMessage): void {
    if (this.map) return;
    if (!document.getElementById('suivi-map')) { setTimeout(() => this.initMap(data, position), 100); return; }
    const dep = this.resolveCoordinates(data.villeDepart, data.gareDepart, { latitude: 14.4207, longitude: -16.9715 });
    const arr = this.resolveCoordinates(data.villeArrivee, data.gareArrivee, { latitude: 14.8525, longitude: -15.8797 });

    this.map = L.map('suivi-map');
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(this.map);

    const routeLine = L.polyline([
      [dep.latitude, dep.longitude],
      [arr.latitude, arr.longitude]
    ], { color: '#1a73e8', weight: 4, dashArray: '10 6', opacity: 0.7 }).addTo(this.map);

    L.marker([dep.latitude, dep.longitude]).addTo(this.map).bindPopup(`<b>Départ</b><br/>${data.villeDepart}`);
    L.marker([arr.latitude, arr.longitude]).addTo(this.map).bindPopup(`<b>Arrivée</b><br/>${data.villeArrivee}`);

    const bounds = routeLine.getBounds().extend([position.latitude, position.longitude]);
    this.map.fitBounds(bounds, { padding: [50, 50] });

    const busIcon = L.divIcon({
      className: 'bus-marker-icon',
      html: '<div style="font-size:28px;text-shadow:0 2px 6px rgba(0,0,0,0.3);">🚌</div>',
      iconSize: [36, 36], iconAnchor: [18, 18],
    });
    this.busMarker = L.marker([position.latitude, position.longitude], { icon: busIcon }).addTo(this.map);
    this.busIcon = busIcon;
    setTimeout(() => this.map?.invalidateSize(), 100);
  }

  private busIcon: L.DivIcon | null = null;

  private updateBusMarker(lat: number, lng: number): void {
    const data = this.trajet();
    const pos = this.busPosition();
    if (!this.map && data && pos) {
      this.initMap(data, pos);
      return;
    }
    if (!this.map || !this.busIcon) return;
    if (!this.busMarker) {
      this.busMarker = L.marker([lat, lng], { icon: this.busIcon }).addTo(this.map);
    } else {
      this.busMarker.setLatLng([lat, lng]);
    }
  }

  ngOnDestroy(): void {
    if (this.pollId) clearInterval(this.pollId);
    this.map?.remove();
    this.map = null;
  }
}
