import { Component, AfterViewInit, inject, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService } from '../../../core/services/websocket.service';
import L from 'leaflet';
import { Subscription } from 'rxjs';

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

@Component({
  selector: 'app-bus-carte',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="map-page">
      <div class="map-full" id="bus-carte-map"></div>

      <!-- Live Legend Panel -->
      <div class="legend stagger-1 animate-fade-in-up">
        <div class="legend-header">
          <div class="legend-title-group">
            <h4 class="legend-title"><span class="material-icons legend-title-icon">directions_bus</span>Bus actifs</h4>
            <span class="live-badge"><span class="live-dot"></span> DIRECT</span>
          </div>
          <button class="btn-refresh" (click)="loadBuses()" title="Actualiser la carte" aria-label="Actualiser la carte"><span class="material-icons">refresh</span></button>
        </div>

        <div class="legend-count">
          <strong>{{ busCount() }}</strong> bus en circulation
        </div>

        <div class="legend-stats">
          <div class="stat-pill moving">
            <span class="dot pulse-blue"></span>
            <span><strong>{{ movingCount() }}</strong> en mouvement</span>
          </div>
          <div class="stat-pill stopped">
            <span class="dot dot-orange"></span>
            <span><strong>{{ stoppedCount() }}</strong> à l'arrêt</span>
          </div>
        </div>

        <!-- Bus Items List -->
        <div class="bus-list-container" *ngIf="buses().length > 0">
          <div class="bus-list-title">Flotte en temps réel</div>
          <div class="bus-items">
            <div
              *ngFor="let b of buses()"
              class="bus-item-card"
              [class.selected]="selectedBus()?.trajetId === b.trajetId"
              (click)="focusBus(b)"
            >
              <div class="bus-item-icon" [class.is-moving]="b.enMouvement">
                <span class="material-icons">directions_bus</span>
              </div>
              <div class="bus-item-content">
                <div class="bus-item-route">{{ b.villeDepart }} → {{ b.villeArrivee }}</div>
                <div class="bus-item-meta">
                  <span class="compagnie-tag">{{ b.compagnie || 'Trans-Sénégal' }}</span>
                  <span *ngIf="b.chauffeur"> • {{ b.chauffeur }}</span>
                </div>
                <div class="bus-item-vehicule" *ngIf="b.vehicule">
                  <span class="material-icons inline-icon">airport_shuttle</span> {{ b.vehicule }}
                </div>
              </div>
              <div class="bus-item-status">
                <span class="status-chip" [class.chip-moving]="b.enMouvement" [class.chip-stopped]="!b.enMouvement">
                  {{ b.enMouvement ? 'En route' : 'À l’arrêt' }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div class="empty-state" *ngIf="buses().length === 0 && !loading()">
          <span class="material-icons empty-icon">location_off</span>
          <p>Aucun bus n'émet de signal pour le moment.<br/>Les bus apparaîtront dès que les chauffeurs activeront leur GPS.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .map-page { position: relative; height: calc(100vh - var(--navbar-height)); overflow: hidden; }
    .map-full { width: 100%; height: 100%; z-index: 1; }
    .legend {
      position: absolute; top: 20px; right: 20px; z-index: 1000;
      background: var(--bg-card, #ffffff); border-radius: 18px; padding: 20px;
      box-shadow: 0 10px 35px rgba(0,0,0,0.15); width: 330px; max-height: calc(100vh - 120px);
      display: flex; flex-direction: column; gap: 14px; backdrop-filter: blur(12px);
      border: 1px solid var(--border-light);
    }
    .legend-header { display: flex; align-items: center; justify-content: space-between; }
    .legend-title-group { display: flex; align-items: center; gap: 8px; }
    .legend-title { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 17px; font-weight: 800; color: var(--text-primary, #1e293b); }
    .legend-title-icon { font-size: 20px; color: var(--primary); }
    .btn-refresh { display: inline-flex; background: none; border: none; cursor: pointer; color: var(--text-secondary); opacity: 0.8; transition: transform 0.2s; padding: 4px; border-radius: 8px; }
    .btn-refresh .material-icons { font-size: 20px; }
    .btn-refresh:hover { opacity: 1; transform: rotate(45deg); }
    .live-badge {
      display: inline-flex; align-items: center; gap: 5px;
      font-size: 10px; font-weight: 800; color: var(--success-text); background: var(--success-light);
      padding: 3px 8px; border-radius: 12px; letter-spacing: 0.5px;
    }
    .live-dot { width: 6px; height: 6px; border-radius: 50%; background: #16a34a; animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%, 100% { opacity: 0.4; transform: scale(0.9); } 50% { opacity: 1; transform: scale(1.2); } }
    @keyframes pulse-ring {
      0% { box-shadow: 0 0 0 0 rgba(37,99,235,0.7); }
      70% { box-shadow: 0 0 0 12px rgba(37,99,235,0); }
      100% { box-shadow: 0 0 0 0 rgba(37,99,235,0); }
    }
    .legend-count { font-size: 14px; color: var(--text-secondary, #64748b); font-weight: 500; }
    .legend-count strong { color: var(--text-primary, #1e293b); font-size: 18px; font-weight: 800; }
    .legend-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .stat-pill {
      display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 10px;
      font-size: 12px; font-weight: 500;
    }
    .stat-pill.moving { background: var(--primary-light); color: var(--primary); }
    .stat-pill.stopped { background: var(--secondary-light); color: var(--secondary-text); }
    .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .dot.pulse-blue { background: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.25); }
    .dot.dot-orange { background: #f97316; }
    .bus-list-container { display: flex; flex-direction: column; gap: 8px; overflow: hidden; flex: 1; }
    .bus-list-title { font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--text-muted, #94a3b8); letter-spacing: 0.5px; }
    .bus-items { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; max-height: 280px; padding-right: 4px; }
    .bus-items::-webkit-scrollbar { width: 4px; }
    .bus-items::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }
    .bus-item-card {
      display: flex; align-items: center; gap: 10px; padding: 10px 12px;
      border-radius: 12px; border: 1.5px solid var(--border-light, #f1f5f9);
      background: var(--bg-primary, #f8fafc); cursor: pointer; transition: all 0.2s;
    }
    .bus-item-card:hover { border-color: var(--primary); background: var(--primary-light); transform: translateY(-1px); }
    .bus-item-card.selected { border-color: var(--primary); background: var(--primary-light); box-shadow: 0 2px 8px rgba(37,99,235,0.15); }
    .bus-item-icon {
      width: 34px; height: 34px; border-radius: 10px; background: var(--bg-elevated); color: var(--text-secondary);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .bus-item-icon .material-icons { font-size: 18px; }
    .bus-item-icon.is-moving { background: var(--primary-light); color: var(--primary); }
    .bus-item-content { flex: 1; min-width: 0; }
    .bus-item-route { font-size: 13px; font-weight: 700; color: var(--text-primary, #0f172a); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bus-item-meta { font-size: 11px; color: var(--text-secondary, #64748b); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }
    .bus-item-vehicule { display: flex; align-items: center; gap: 3px; font-size: 10px; font-weight: 600; color: var(--text-secondary); margin-top: 2px; }
    .inline-icon { font-size: 13px; }
    .status-chip { font-size: 10px; font-weight: 700; padding: 3px 6px; border-radius: 6px; white-space: nowrap; }
    .status-chip.chip-moving { background: var(--success-light); color: var(--success-text); }
    .status-chip.chip-stopped { background: var(--danger-light); color: var(--danger); }
    .empty-state { text-align: center; padding: 18px 12px; color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
    .empty-icon { font-size: 28px; display: block; margin-bottom: 6px; opacity: 0.8; color: var(--text-muted); }
    @media (max-width: 768px) {
      .legend { top: auto; bottom: 10px; left: 10px; right: 10px; width: auto; max-height: 250px; }
    }
  `],
})
export class BusCarteComponent implements AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  loading = signal(true);
  buses = signal<BusActif[]>([]);
  busCount = computed(() => this.buses().length);
  movingCount = computed(() => this.buses().filter(b => b.enMouvement).length);
  stoppedCount = computed(() => this.buses().filter(b => !b.enMouvement).length);
  selectedBus = signal<BusActif | null>(null);

  private map: L.Map | null = null;
  private markers: Map<number, L.Marker> = new Map();
  /** Bus cadrés lors du dernier ajustement : on ne recadre que si la liste change. */
  private busCadres = '';
  private wsSub: Subscription | null = null;
  private pollInterval: any = null;

  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 150);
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
  }

  private initMap(): void {
    if (this.map) return;
    if (!document.getElementById('bus-carte-map')) {
      setTimeout(() => this.initMap(), 100);
      return;
    }
    // Centre du Sénégal (près de Thiès/Diourbel)
    this.map = L.map('bus-carte-map').setView([14.5, -15.5], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap - Trans-Sénégal'
    }).addTo(this.map);
  }

  loadBuses(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.api.get<BusActif[]>('/position/actives').subscribe({
      next: (data) => {
        const list = data || [];
        this.buses.set(list);
        this.loading.set(false);
        this.syncMarkers(list);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  private syncMarkers(list: BusActif[]): void {
    if (!this.map) return;
    const currentIds = new Set(list.map(b => b.trajetId));

    // Supprimer les marqueurs obsolètes
    for (const [id, marker] of this.markers) {
      if (!currentIds.has(id)) {
        marker.remove();
        this.markers.delete(id);
      }
    }

    // Ajouter ou mettre à jour les marqueurs
    list.forEach(b => this.updateOrAddMarker(b));

    // Cadrage seulement au premier affichage ou quand la liste des bus change :
    // l'actualisation périodique ne doit pas annuler le déplacement de la carte par l'utilisateur
    const ids = Array.from(this.markers.keys()).sort((a, b) => a - b).join(',');
    if (list.length > 0 && this.markers.size > 0 && !this.selectedBus() && ids !== this.busCadres) {
      this.busCadres = ids;
      const group = L.featureGroup(Array.from(this.markers.values()));
      // Le panneau « Bus actifs » recouvre une partie de la carte : les bus sont cadrés dans la zone restée visible
      const panneau = document.querySelector('.map-page .legend') as HTMLElement | null;
      const carte = this.map.getContainer().getBoundingClientRect();
      const p = panneau?.getBoundingClientRect();
      const masqueBas = p && p.width > carte.width * 0.6 ? Math.min(Math.max(0, carte.bottom - p.top), carte.height - 200) : 0;
      const masqueDroite = p && p.width <= carte.width * 0.6 ? Math.min(Math.max(0, carte.right - p.left), carte.width - 200) : 0;
      // Zoom limité : avec un seul bus, on garde la région autour au lieu de zoomer au maximum sur lui
      this.map.fitBounds(group.getBounds().pad(0.2), {
        maxZoom: 10,
        paddingTopLeft: [40, 40],
        paddingBottomRight: [40 + masqueDroite, 40 + masqueBas],
      });
    }
  }

  private updateOrAddMarker(b: BusActif): void {
    if (!this.map || typeof b.latitude !== 'number' || typeof b.longitude !== 'number') return;
    const existingMarker = this.markers.get(b.trajetId);

    const iconHtml = `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
        <div style="
          width: 40px; height: 40px; border-radius: 50%;
          background: ${b.enMouvement ? '#2563eb' : '#f97316'};
          display: flex; align-items: center; justify-content: center;
          font-size: 20px; color: #fff;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          border: 3px solid #ffffff;
          ${b.enMouvement ? 'animation: pulse-ring 2s infinite;' : ''}
        ">🚌</div>
        <div style="
          background: rgba(15,23,42,0.85); color: #fff;
          font-size: 10px; font-weight: 700; padding: 2px 6px;
          border-radius: 6px; margin-top: 3px; white-space: nowrap;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        ">${b.trajetCode || b.villeDepart}</div>
      </div>
    `;

    const icon = L.divIcon({
      className: 'live-bus-marker',
      html: iconHtml,
      iconSize: [44, 60],
      iconAnchor: [22, 30]
    });

    const popupContent = `
      <div style="min-width: 200px; padding: 4px; font-family: system-ui, sans-serif;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <strong style="font-size:14px;color:#0f172a;">${b.villeDepart} → ${b.villeArrivee}</strong>
          <span style="font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;background:${b.enMouvement ? '#dcfce7;color:#15803d' : '#fee2e2;color:#b91c1c'}">
            ${b.enMouvement ? 'EN ROUTE' : 'À L’ARRÊT'}
          </span>
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:3px;">
          🏢 <b>${b.compagnie || 'Trans-Sénégal'}</b>
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:3px;">
          🧑‍✈️ Chauffeur: <b>${b.chauffeur || '-'}</b>
        </div>
        <div style="font-size:12px;color:#475569;margin-bottom:3px;">
          🚐 Véhicule: <b>${b.vehicule || '-'}</b>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:6px;border-top:1px solid #f1f5f9;padding-top:4px;">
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
      marker.on('click', () => this.selectedBus.set(b));
      this.markers.set(b.trajetId, marker);
    }
  }

  private handleLivePosition(pos: any): void {
    if (pos.type === 'STOPPED') {
      const updated = this.buses().map(b => b.trajetId === pos.trajetId ? { ...b, enMouvement: false } : b);
      this.buses.set(updated);
      const marker = this.markers.get(pos.trajetId);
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
  }

  focusBus(b: BusActif): void {
    this.selectedBus.set(b);
    if (!this.map) return;
    this.map.flyTo([b.latitude, b.longitude], 12, { duration: 1.2 });
    const marker = this.markers.get(b.trajetId);
    marker?.openPopup();
  }

  ngOnDestroy(): void {
    if (this.pollInterval) clearInterval(this.pollInterval);
    if (this.wsSub) this.wsSub.unsubscribe();
    this.map?.remove();
    this.map = null;
  }
}
