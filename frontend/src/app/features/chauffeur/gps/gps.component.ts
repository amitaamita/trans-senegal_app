import { Component, OnInit, AfterViewInit, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService } from '../../../core/services/websocket.service';
import L from 'leaflet';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Écran « Suivi GPS » du CHAUFFEUR, adresse /chauffeur/gps/:trajetId (ex. /chauffeur/gps/12).
 * Il affiche une carte avec les gares de départ et d'arrivée et l'icône du bus,
 * et il ENVOIE la position du bus au serveur (à la main ou toutes les 5 secondes).
 * Le serveur la rediffuse ensuite aux passagers (/passager/suivi) et à l'admin (/admin/bus-carte).
 * APPELLE LE SERVEUR :
 *   - GET  /api/trajets/{id}           : infos du trajet (villes, gares avec latitude/longitude, statut)
 *   - GET  /api/position/trajet/{id}   : positions déjà envoyées (pour reprendre là où on en était)
 *   - POST /api/position               : envoi d'une position { trajetId, latitude, longitude }
 *     (via WebsocketService.sendPosition, qui fait un simple POST HTTP)
 *   - connexion WebSocket http://localhost:8080/ws (ws.connect())
 * DANS LE PARCOURS : le chauffeur clique « Démarrer » sur son tableau de bord (le trajet passe
 * EN_COURS), il arrive ici et active l'envoi automatique ; plus tard il clique « Arrêter » sur le
 * tableau de bord (le trajet passe TERMINE). Démarrer/terminer ne se fait PAS dans ce fichier.
 * IMPORTANT : c'est le serveur qui décide. Il refuse la position si le trajet n'est pas attribué
 * à ce chauffeur ou s'il n'est pas EN_COURS (message « Le suivi GPS est arrêté pour ce trajet »).
 *
 * Vocabulaire :
 *   - Composant : un morceau d'écran Angular = une classe TypeScript + un gabarit HTML + du style.
 *   - Leaflet (L) : bibliothèque qui dessine une carte interactive (fonds OpenStreetMap),
 *     avec des marqueurs (L.marker) et des lignes (L.polyline).
 */
@Component({
  selector: 'app-gps',
  standalone: true,
  imports: [CommonModule, RouterModule],
  // Gabarit HTML inline (écrit directement ici, entre backticks) : à gauche la carte (div id="gps-map"
  // que Leaflet remplit), à droite un panneau : état Connecté/Déconnecté, latitude/longitude actuelles,
  // interrupteur « Envoi automatique (5s) » -> toggleAutoSend(), bouton « Envoyer la position »
  // -> sendPosition(), nombre de positions envoyées et nombre de points du parcours.
  // Les {{ ... }} affichent la valeur des signaux, (click) branche un clic sur une méthode.
  template: `
    <div class="gps-page">
      <div class="gps-header">
        <a routerLink="/chauffeur" class="back-link"><span class="material-icons">arrow_back</span>Retour</a>
        <h1><span class="material-icons page-title-icon">my_location</span>Suivi GPS</h1>
      </div>

      <div class="gps-body">
        <div class="map-area">
          <div #mapEl class="gps-map" id="gps-map"></div>
        </div>

        <div class="gps-panel">
          <!-- Connection Status -->
          <div class="panel-card stagger-1 animate-fade-in-up" style="opacity:0">
            <div class="conn-status">
              <div class="conn-dot" [class.connected]="connected()" [class.disconnected]="!connected()"></div>
              <span>{{ connected() ? 'Connecté' : 'Déconnecté' }}</span>
            </div>
          </div>

          <!-- Coordinates -->
          <div class="panel-card stagger-2 animate-fade-in-up" style="opacity:0">
            <h4><span class="material-icons">place</span>Coordonnées actuelles</h4>
            <div class="coords">
              <div class="coord-item">
                <span class="coord-label">Latitude</span>
                <span class="coord-value">{{ currentLat().toFixed(6) }}</span>
              </div>
              <div class="coord-item">
                <span class="coord-label">Longitude</span>
                <span class="coord-value">{{ currentLng().toFixed(6) }}</span>
              </div>
            </div>
          </div>

          <!-- Auto Send Toggle -->
          <div class="panel-card stagger-3 animate-fade-in-up" style="opacity:0">
            <div class="toggle-row">
              <span>Envoi automatique (5s)</span>
              <button class="toggle-btn" [class.active]="autoSend()" (click)="toggleAutoSend()">
                <div class="toggle-knob"></div>
              </button>
            </div>
          </div>

          <!-- Manual Send -->
          <div class="panel-card stagger-4 animate-fade-in-up" style="opacity:0">
            <div class="gps-error" *ngIf="sendError()">{{ sendError() }}</div>
            <button class="btn btn-primary btn-block" (click)="sendPosition()" [disabled]="sending()">
              <span class="material-icons" *ngIf="!sending()">send</span>
              {{ sending() ? 'Envoi en cours...' : 'Envoyer la position' }}
            </button>
            <div class="send-count">{{ sentCount() }} positions envoyées</div>
          </div>

          <!-- Trail -->
          <div class="panel-card stagger-5 animate-fade-in-up" style="opacity:0">
            <h4><span class="material-icons">timeline</span>Parcours</h4>
            <div class="trail-info">
              <span>{{ trail().length }} points enregistrés</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .gps-page { display: flex; flex-direction: column; height: calc(100vh - 80px); padding: 20px 24px; }
    .gps-header { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; flex-shrink: 0; }
    .gps-header h1 { font-size: 22px; font-weight: 800; color: var(--text-primary); margin: 0; }
    .back-link { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; color: var(--primary, #1a73e8); text-decoration: none; font-weight: 600; }
    .back-link .material-icons { font-size: 18px; }
    .gps-header h1 { display: flex; align-items: center; }
    .gps-body { flex: 1; display: grid; grid-template-columns: 1fr 320px; gap: 20px; min-height: 0; }
    .map-area { border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); min-height: 400px; }
    .gps-map { width: 100%; height: 100%; min-height: 400px; }
    .gps-panel { display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
    .panel-card { background: var(--bg-card, #fff); border-radius: 16px; padding: 18px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
    .panel-card h4 { display: flex; align-items: center; gap: 6px; margin: 0 0 12px 0; font-size: 14px; font-weight: 700; color: var(--text-primary); }
    .panel-card h4 .material-icons { font-size: 18px; color: var(--primary); }
    .panel-card .btn-block { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
    .panel-card .btn-block .material-icons { font-size: 18px; }
    .conn-status { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .conn-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
    .conn-dot.connected { background: #00c853; box-shadow: 0 0 0 4px rgba(0,200,83,0.2); }
    .conn-dot.disconnected { background: #f44336; box-shadow: 0 0 0 4px rgba(244,67,54,0.2); }
    .coords { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .coord-item { display: flex; flex-direction: column; gap: 4px; background: var(--bg-primary); padding: 12px; border-radius: 10px; }
    .coord-label { font-size: 11px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px; }
    .coord-value { font-size: 15px; font-weight: 700; color: var(--text-primary); font-family: monospace; }
    .toggle-row { display: flex; justify-content: space-between; align-items: center; font-size: 14px; font-weight: 600; color: var(--text-primary); }
    .toggle-btn { width: 48px; height: 26px; border-radius: 13px; border: none; background: var(--border-light, #e8eaed); cursor: pointer; position: relative; transition: all 0.3s; }
    .toggle-btn.active { background: var(--primary, #1a73e8); }
    .toggle-knob { width: 22px; height: 22px; border-radius: 50%; background: #fff; position: absolute; top: 2px; left: 2px; transition: all 0.3s; box-shadow: 0 2px 4px rgba(0,0,0,0.15); }
    .toggle-btn.active .toggle-knob { left: 24px; }
    .send-count { text-align: center; font-size: 12px; color: var(--text-muted); margin-top: 8px; }
    .trail-info { font-size: 13px; color: var(--text-muted); }
    .gps-error { margin-bottom: 10px; color: var(--danger); font-size: 13px; }
    @media (max-width: 768px) { .gps-body { grid-template-columns: 1fr; } .map-area { min-height: 300px; } }
    :host ::ng-deep .gare-label { font-weight: 600; font-size: 11px; line-height: 1.3; padding: 2px 7px; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,0.2); }
  `],
})
// La classe du composant. OnInit / OnDestroy : Angular appelle ngOnInit() quand l'écran s'ouvre
// et ngOnDestroy() quand on le quitte (on y arrête minuterie, GPS et carte).
// inject(...) récupère les services : ActivatedRoute (lire l'id dans l'adresse),
// ApiService (requêtes HTTP vers http://localhost:8080/api), WebsocketService (temps réel).
export class GpsComponent implements OnInit, AfterViewInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  // signal(valeur) : une « boîte » réactive. On lit avec connected(), on change avec .set(...)
  // ou .update(...), et l'écran se met à jour tout seul. Position par défaut : Dakar (14.69, -17.44).
  // trail = la liste des points envoyés, qui forme la ligne bleue du parcours sur la carte.
  trajetId = 0;
  connected = signal(false);
  autoSend = signal(false);
  currentLat = signal(14.6937);
  currentLng = signal(-17.4441);
  villeDepart = signal('');
  villeArrivee = signal('');
  sentCount = signal(0);
  sending = signal(false);
  sendError = signal('');
  trail = signal<{lat: number; lng: number}[]>([]);

  // Objets de la carte Leaflet et état interne (pas affichés directement) :
  // intervalId = minuterie d'envoi automatique ; geoWatchId = suivi du vrai GPS de l'appareil ;
  // realPosition = dernière vraie position GPS ; destLat/destLng = gare d'arrivée ;
  // carteManipulee = vrai dès que le chauffeur a bougé ou zoomé la carte lui-même.
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private polyline: L.Polyline | null = null;
  private intervalId: any = null;
  private routeLoaded = false;
  private geoWatchId: number | null = null;
  private realPosition: { lat: number; lng: number } | null = null;
  private destLat: number | null = null;
  private gareDepart: { lat: number; lng: number; nom: string } | null = null;
  private routeBounds: L.LatLngBounds | null = null;
  private carteManipulee = false;
  private resizeObserver: ResizeObserver | null = null;
  private destLng: number | null = null;

  /**
   * Appelée à l'ouverture de l'écran.
   * 1. Lit le numéro du trajet dans l'adresse (/chauffeur/gps/12 -> 12).
   * 2. Ouvre la connexion WebSocket et lance l'écoute du vrai GPS (startGeolocation).
   * 3. GET /api/trajets/{id} : place le bus sur la gare de départ, retient la gare d'arrivée,
   *    puis dessine la carte (initMap).
   * 4. GET /api/position/trajet/{id} : si des positions existent déjà (ex. le chauffeur a
   *    rechargé la page), on repart de la plus récente (positions[0]) et on redessine le parcours
   *    (on inverse la liste pour l'avoir de la plus ancienne à la plus récente).
   * subscribe({ next, error }) : une requête HTTP est un Observable, elle ne part que quand
   * on s'y abonne ; next reçoit la réponse, error reçoit l'échec.
   * Si le trajet ne se charge pas, on affiche quand même une carte (centrée sur Dakar).
   */
  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('trajetId');
    if (id) this.trajetId = Number(id);
    this.ws.connect();
    this.connected.set(false);
    this.startGeolocation();
    this.api.get<any>(`/trajets/${this.trajetId}`).subscribe({
      next: (data) => {
        this.villeDepart.set(data.villeDepart ?? data.gareDepart?.ville ?? '');
        this.villeArrivee.set(data.villeArrivee ?? data.gareArrivee?.ville ?? '');
        if (data.gareDepart && this.hasCoordinates(data.gareDepart)) {
          this.currentLat.set(data.gareDepart.latitude);
          this.currentLng.set(data.gareDepart.longitude);
          this.gareDepart = { lat: data.gareDepart.latitude, lng: data.gareDepart.longitude, nom: data.gareDepart.nom || `Gare de ${this.villeDepart()}` };
        }
        if (data.gareArrivee && this.hasCoordinates(data.gareArrivee)) {
          this.destLat = data.gareArrivee.latitude;
          this.destLng = data.gareArrivee.longitude;
        }
        this.routeLoaded = true;
        this.initMap(data.gareArrivee, data.gareArrivee?.nom || `Gare de ${this.villeArrivee()}`);

        // Restaurer la dernière position enregistrée et l'état de l'envoi automatique
        this.api.get<any[]>(`/position/trajet/${this.trajetId}`).subscribe({
          next: (positions) => {
            if (positions && positions.length > 0) {
              const latest = positions[0];
              if (this.hasCoordinates(latest)) {
                this.currentLat.set(latest.latitude);
                this.currentLng.set(latest.longitude);
                this.marker?.setLatLng([latest.latitude, latest.longitude]);
              }
              this.sentCount.set(positions.length);
              const historyTrail = positions.map(p => ({ lat: p.latitude, lng: p.longitude })).reverse();
              this.trail.set(historyTrail);
              this.polyline?.setLatLngs(historyTrail.map(p => [p.lat, p.lng]));
            }

            // Si l'envoi automatique était activé avant (mémorisé dans le navigateur, localStorage)
            // et que le trajet n'est pas TERMINE, on le relance : un 1er envoi après 1,5 s, puis
            // setInterval = répéter sendPosition() toutes les 5000 ms (5 secondes).
            const savedAutoSend = localStorage.getItem(`gps_autosend_${this.trajetId}`) === 'true';
            if (savedAutoSend && data.statut !== 'TERMINE') {
              this.autoSend.set(true);
              setTimeout(() => this.sendPosition(), 1500);
              this.intervalId = setInterval(() => this.sendPosition(), 5000);
            }
          },
          // Même si l'historique ne se charge pas, on relance l'envoi automatique s'il était actif.
          error: () => {
            const savedAutoSend = localStorage.getItem(`gps_autosend_${this.trajetId}`) === 'true';
            if (savedAutoSend && data.statut !== 'TERMINE') {
              this.autoSend.set(true);
              setTimeout(() => this.sendPosition(), 1500);
              this.intervalId = setInterval(() => this.sendPosition(), 5000);
            }
          }
        });
      },
      error: () => { this.routeLoaded = true; this.initMap(); },
    });
  }

  /**
   * Écoute le vrai GPS de l'appareil (navigator.geolocation.watchPosition) : à chaque nouvelle
   * position, on la garde dans realPosition. En cas de refus ou d'erreur, realPosition = null.
   * On ne l'envoie pas ici : c'est sendPosition() qui décide d'utiliser ou non cette position.
   */
  private startGeolocation(): void {
    if (!navigator.geolocation) return;
    this.geoWatchId = navigator.geolocation.watchPosition(
      (pos) => { this.realPosition = { lat: pos.coords.latitude, lng: pos.coords.longitude }; },
      () => { this.realPosition = null; },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  }

  // Méthode vide : la carte est créée dans initMap(), une fois le trajet chargé.
  ngAfterViewInit(): void { }

  /**
   * Vérifie qu'un point a une latitude et une longitude valides.
   * Elle corrige aussi un signe mal saisi : au Sénégal la latitude est positive (environ 12 à 17)
   * et la longitude négative (environ -11 à -18). Ex. latitude -14.7 devient 14.7.
   */
  private hasCoordinates(point: any): boolean {
    if (!Number.isFinite(point?.latitude) || !Number.isFinite(point?.longitude)) return false;
    if (point.latitude < 0 && Math.abs(point.latitude) >= 11 && Math.abs(point.latitude) <= 18) {
      point.latitude = Math.abs(point.latitude);
    }
    if (point.longitude > 0 && point.longitude >= 11 && point.longitude <= 18) {
      point.longitude = -Math.abs(point.longitude);
    }
    return true;
  }

  // Distance en km entre deux points (formule de Haversine, R = rayon de la Terre en km).
  private distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  /**
   * Dit si la vraie position GPS est « proche du trajet » : à moins de 25 km de la position
   * actuelle du bus OU de la gare d'arrivée. Sert à ignorer un GPS trop loin (ex. démo faite
   * depuis un autre endroit) : on passe alors en simulation.
   */
  private isNearTrip(lat: number, lng: number): boolean {
    if (this.distanceKm(lat, lng, this.currentLat(), this.currentLng()) < 25) return true;
    if (this.destLat !== null && this.destLng !== null && this.distanceKm(lat, lng, this.destLat, this.destLng) < 25) return true;
    return false;
  }

  /**
   * Dessine la carte Leaflet (une seule fois) : fond OpenStreetMap, marqueurs « Départ · ... » et
   * « Arrivée · ... », icône du bus, ligne bleue du parcours, puis cadrage sur les deux gares.
   * Elle surveille aussi la souris ou le doigt (pour ne plus recadrer si le chauffeur bouge la carte)
   * et la taille de la zone (ResizeObserver) pour redessiner la carte correctement.
   */
  private initMap(destination?: { latitude: number; longitude: number }, nomArrivee = 'Arrivée'): void {
    if (this.map || !this.routeLoaded) return;
    this.map = L.map('gps-map').setView([this.currentLat(), this.currentLng()], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OSM' }).addTo(this.map);

    // Gares de départ et d'arrivée à leur position réelle
    if (this.gareDepart) {
      L.marker([this.gareDepart.lat, this.gareDepart.lng]).addTo(this.map)
        .bindTooltip(`Départ · ${this.gareDepart.nom}`, { permanent: true, direction: 'top', offset: [-15, -10], className: 'gare-label' });
    }
    if (destination && this.hasCoordinates(destination)) {
      L.marker([destination.latitude, destination.longitude]).addTo(this.map)
        .bindTooltip(`Arrivée · ${nomArrivee}`, { permanent: true, direction: 'top', offset: [-15, -10], className: 'gare-label' });
    }

    const icon = L.divIcon({
      className: 'bus-gps-icon',
      html: '<div style="font-size:32px;text-shadow:0 2px 8px rgba(0,0,0,0.3);">🚌</div>',
      iconSize: [40, 40], iconAnchor: [20, 20],
    });
    this.marker = L.marker([this.currentLat(), this.currentLng()], { icon }).addTo(this.map);
    this.polyline = L.polyline([], { color: '#1a73e8', weight: 4, opacity: 0.7 }).addTo(this.map);
    if (destination && this.hasCoordinates(destination)) {
      this.routeBounds = L.latLngBounds(
        [this.gareDepart?.lat ?? this.currentLat(), this.gareDepart?.lng ?? this.currentLng()],
        [destination.latitude, destination.longitude]
      );
    }
    this.cadrer();

    // Dès que le chauffeur déplace ou zoome la carte, elle n'est plus recadrée automatiquement
    this.map.getContainer().addEventListener('pointerdown', () => this.carteManipulee = true);
    this.map.getContainer().addEventListener('wheel', () => this.carteManipulee = true);
    // La zone de la carte peut changer de taille après l'affichage : on recalcule et on recadre
    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize();
      if (!this.carteManipulee) this.cadrer();
    });
    this.resizeObserver.observe(this.map.getContainer());
  }

  // Cadrage sur les deux gares (carte du Sénégal), en incluant la position actuelle du bus
  private cadrer(): void {
    if (!this.map) return;
    if (!this.routeBounds) { this.map.setView([this.currentLat(), this.currentLng()], 12); return; }
    const bounds = L.latLngBounds(this.routeBounds.getSouthWest(), this.routeBounds.getNorthEast()).extend([this.currentLat(), this.currentLng()]);
    this.map.fitBounds(bounds, { padding: [50, 50], animate: false });
  }

  /**
   * Envoie UNE position au serveur. Appelée par le bouton « Envoyer la position » ou toutes les
   * 5 secondes par la minuterie de l'envoi automatique.
   * Choix de la position :
   *   1. vraie position GPS, si elle existe et est à moins de 25 km du trajet (isNearTrip) ;
   *   2. sinon SIMULATION : on avance d'un petit pas (0,0025 degré, environ 300 m) en ligne droite
   *      vers la gare d'arrivée, avec un léger « tremblement » aléatoire (jitter) pour faire réaliste.
   *      Quand on est presque arrivé (distance < 0,001), on n'avance plus.
   * Puis POST /api/position. Réponse OK : on met à jour coordonnées, compteur, parcours et marqueur.
   * Erreur (ex. trajet pas EN_COURS) : « Déconnecté » + message du serveur affiché.
   * sending empêche d'envoyer deux positions en même temps.
   */
  sendPosition(): void {
    if (this.sending()) return;
    this.sending.set(true);
    this.sendError.set('');

    let latitude = this.currentLat();
    let longitude = this.currentLng();

    // 1. Si le chauffeur a un GPS actif ET qu'il est physiquement proche du trajet
    if (this.realPosition && this.isNearTrip(this.realPosition.lat, this.realPosition.lng)) {
      latitude = this.realPosition.lat;
      longitude = this.realPosition.lng;
    } else if (this.destLat !== null && this.destLng !== null) {
      // 2. Progression réaliste depuis la ville de départ vers la ville d'arrivée
      const dLat = this.destLat - latitude;
      const dLng = this.destLng - longitude;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);
      if (dist > 0.001) {
        // Avancement régulier (~300m à chaque envoi de 5s)
        const step = Math.min(0.0025, dist);
        const jitter = (Math.random() - 0.5) * 0.0002;
        latitude = latitude + (dLat / dist) * step + jitter;
        longitude = longitude + (dLng / dist) * step + jitter;
      }
    }

    // POST /api/position { trajetId, latitude, longitude }. On affiche ensuite la position
    // RENVOYÉE par le serveur (celle qu'il a vraiment enregistrée).
    this.ws.sendPosition(this.trajetId, latitude, longitude).subscribe({
      next: (position) => {
        this.currentLat.set(position.latitude);
        this.currentLng.set(position.longitude);
        this.connected.set(true);
        this.sentCount.update(count => count + 1);
        const trailCopy = [...this.trail(), { lat: position.latitude, lng: position.longitude }];
        this.trail.set(trailCopy);
        this.marker?.setLatLng([position.latitude, position.longitude]);
        this.polyline?.setLatLngs(trailCopy.map(point => [point.lat, point.lng]));
        // La carte ne bouge que si le bus sort de la zone visible (les deux gares restent affichées)
        if (this.map && !this.map.getBounds().pad(-0.1).contains([position.latitude, position.longitude])) {
          this.map.panTo([position.latitude, position.longitude], { animate: true });
        }
        this.sending.set(false);
      },
      error: (error) => {
        this.connected.set(false);
        this.sendError.set(error?.error?.message || 'La position GPS n’a pas pu être envoyée. Vérifiez le trajet et réessayez.');
        this.sending.set(false);
      },
    });
  }

  /**
   * Clic sur l'interrupteur « Envoi automatique (5s) ».
   * Activé : on mémorise le choix dans localStorage (pour le retrouver si la page est rechargée),
   * on envoie tout de suite une position, puis une toutes les 5 s (setInterval).
   * Désactivé : on mémorise « false » et on arrête la minuterie (clearInterval).
   */
  toggleAutoSend(): void {
    if (this.autoSend()) {
      this.autoSend.set(false);
      localStorage.setItem(`gps_autosend_${this.trajetId}`, 'false');
      if (this.intervalId) { clearInterval(this.intervalId); this.intervalId = null; }
    } else {
      this.autoSend.set(true);
      localStorage.setItem(`gps_autosend_${this.trajetId}`, 'true');
      this.sendPosition();
      this.intervalId = setInterval(() => this.sendPosition(), 5000);
    }
  }

  // Appelée quand on quitte l'écran : on arrête la minuterie, le suivi GPS, l'observateur de taille
  // et on détruit la carte, pour ne pas laisser tourner des envois en arrière-plan.
  ngOnDestroy(): void {
    if (this.intervalId) clearInterval(this.intervalId);
    if (this.geoWatchId !== null) navigator.geolocation.clearWatch(this.geoWatchId);
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }
}
