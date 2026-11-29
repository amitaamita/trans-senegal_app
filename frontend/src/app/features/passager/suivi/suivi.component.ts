import { Component, OnInit, AfterViewInit, inject, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { WebsocketService, PositionMessage } from '../../../core/services/websocket.service';
import L from 'leaflet';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran « Suivi en temps réel », à l'adresse /passager/suivi/:trajetId (ex. /passager/suivi/7).
 * Awa voit sur une carte la gare de départ, la gare d'arrivée, la ligne du trajet et l'icône
 * du bus qui avance au fur et à mesure que le téléphone du chauffeur envoie sa position GPS.
 * Un bandeau indique l'état : « En attente du signal GPS », « En direct »,
 * « Dernière position il y a 5 min » (GPS coupé) ou « Trajet terminé ».
 * Leaflet = bibliothèque JavaScript gratuite pour afficher des cartes interactives ;
 * les images de la carte (tuiles) viennent d'OpenStreetMap.
 * WebSocket/STOMP = connexion qui reste ouverte : le serveur POUSSE chaque nouvelle position
 * sur le canal /topic/positions/{trajetId} sans qu'on la redemande (voir websocket.service.ts).
 * APPELLE LE SERVEUR : GET /api/trajets/{id}, GET /api/position/trajet/{id} (toutes les 5 s),
 *                      WebSocket http://localhost:8080/ws, canal /topic/positions/{trajetId}
 * DANS LE PARCOURS : après le billet (bouton « Suivre mon bus »). « Retour » → /passager.
 */

// Coordonnées GPS de secours des principales villes : utilisées pour placer une gare sur la
// carte quand le serveur ne fournit pas de coordonnées valables pour elle.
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

// Forme des infos du trajet utilisées par l'écran (villes, gares avec coordonnées, chauffeur…).
interface TrajetInfo {
  id: number;
  villeDepart: string;
  villeArrivee: string;
  dateDepart: string;
  dureeEstimee?: number;
  statut: string;
  nomCompagnie: string;
  gareDepart: { nom?: string; ville?: string; latitude: number; longitude: number; };
  gareArrivee: { nom?: string; ville?: string; latitude: number; longitude: number; };
  compagnie?: { nomCompagnie?: string; nom?: string };
  chauffeur: { nom: string; prenom: string; };
}

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports.
@Component({
  selector: 'app-suivi',
  standalone: true,
  imports: [CommonModule, RouterModule],
  // Gabarit inline : la carte Leaflet (div id="suivi-map", dessinée par initMap), une carte
  // d'infos (compagnie, chauffeur, position, dernière mise à jour) et le bandeau d'état
  // dont la couleur et le texte viennent de etat() et messageEtat().
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <a routerLink="/passager" class="back-link">← Retour</a>
        <h1 class="page-title"><span class="material-icons page-title-icon">my_location</span>Suivi en temps réel</h1>
        <p class="page-subtitle">{{ trajet()?.villeDepart }} → {{ trajet()?.villeArrivee }}</p>
      </div>

      <div class="map-wrapper stagger-2 animate-fade-in-up" style="opacity:0">
        <div #mapEl *ngIf="trajet()" class="map" id="suivi-map"></div>

        <!-- Bus Info Card : toujours visible pour savoir quel trajet on suit -->
        <div class="bus-info-card" *ngIf="trajet()">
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
              <span class="info-value">{{ trajet()?.chauffeur ? trajet()!.chauffeur.prenom + ' ' + trajet()!.chauffeur.nom : '—' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label"><span class="material-icons">location_on</span>Position</span>
              <span class="info-value">{{ busPosition() ? busPosition()!.latitude.toFixed(4) + ', ' + busPosition()!.longitude.toFixed(4) : 'En attente' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label"><span class="material-icons">schedule</span>Dernière mise à jour</span>
              <span class="info-value">{{ lastUpdate() }}</span>
            </div>
          </div>
        </div>

        <!-- Bandeau d'état -->
        <div class="status-banner" *ngIf="!loading() && trajet()" [ngClass]="'status-' + etat()">
          <span class="status-dot"></span>
          <p>{{ messageEtat() }}</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 32px 24px; display: flex; flex-direction: column; height: calc(100vh - 70px); max-width: 1400px; margin: 0 auto; }
    .page-header { margin-bottom: 20px; flex-shrink: 0; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .back-link { font-size: 13px; color: var(--primary, #1a73e8); text-decoration: none; font-weight: 600; display: inline-block; margin-bottom: 8px; }
    .map-wrapper { flex: 1; position: relative; border-radius: 20px; overflow: hidden; min-height: 340px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .map { position: absolute; inset: 0; z-index: 1; }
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
    .status-banner {
      position: absolute; top: 16px; right: 16px; z-index: 999; display: flex; align-items: center;
      gap: 10px; padding: 9px 14px; border-radius: 24px; background: var(--bg-card); border: 1px solid var(--border);
      box-shadow: var(--shadow-md); pointer-events: none; max-width: calc(100% - 90px);
    }
    .status-banner p { color: var(--text-primary); font-size: 13px; margin: 0; font-weight: 600; }
    .status-dot { width: 12px; height: 12px; flex: 0 0 12px; border-radius: 50%; background: var(--primary); animation: pulse 1.5s ease infinite; }
    .status-direct .status-dot { background: var(--success); }
    .status-perdu .status-dot { background: var(--warning); animation: none; }
    .status-termine .status-dot { background: var(--text-muted); animation: none; }
    @keyframes pulse { 0%, 100% { transform: scale(0.85); opacity: 0.7; } 50% { transform: scale(1.15); opacity: 1; } }
    @media (max-width: 768px) {
      .bus-info-card { left: 10px; right: 10px; bottom: 10px; max-width: none; }
      .status-banner { left: 60px; right: 10px; top: 10px; max-width: none; }
    }
    :host ::ng-deep .gare-label { font-weight: 600; font-size: 11px; line-height: 1.3; padding: 2px 7px; border-radius: 6px; box-shadow: 0 1px 4px rgba(0,0,0,0.2); }
    :host ::ng-deep .gare-label.depart { font-weight: 700; color: var(--primary-dark, #1557b0); }
  `],
})
export class SuiviComponent implements OnInit, AfterViewInit, OnDestroy {
  // inject() récupère les services : ActivatedRoute (lire l'adresse), ApiService, WebsocketService.
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private ws = inject(WebsocketService);

  // signal() = valeur surveillée par Angular : quand elle change (.set), l'écran se met à jour.
  // busPosition = dernière position du bus ; lastGpsTime = heure de cette position ;
  // trackingStopped = le chauffeur a arrêté son GPS ; tripFinished = trajet terminé ;
  // notStarted = départ pas encore arrivé ; now = « horloge » rafraîchie toutes les 30 s.
  loading = signal(true);
  trajet = signal<TrajetInfo | null>(null);
  busPosition = signal<PositionMessage | null>(null);
  gpsActivated = signal(false);
  trackingStopped = signal(false);
  tripFinished = signal(false);
  notStarted = signal(false);
  private lastGpsTime = signal<number | null>(null);
  private now = signal(Date.now());
  private clockId: any = null;

  // Aucune position depuis plus de 2 minutes : on considère que le GPS est coupé
  private static readonly DELAI_GPS_COUPE_MS = 2 * 60_000;

  // computed() = valeur recalculée automatiquement dès qu'un signal utilisé change.
  // L'état du suivi : 'termine', 'attente' (aucune position reçue), 'perdu' (chauffeur arrêté
  // ou plus rien depuis 2 minutes) ou 'direct' (position récente).
  etat = computed<'attente' | 'direct' | 'perdu' | 'termine'>(() => {
    if (this.tripFinished()) return 'termine';
    const last = this.lastGpsTime();
    if (last === null) return 'attente';
    if (this.trackingStopped() || this.now() - last > SuiviComponent.DELAI_GPS_COUPE_MS) return 'perdu';
    return 'direct';
  });

  // Texte du bandeau selon l'état (avec l'heure de départ prévue si le trajet n'a pas commencé).
  messageEtat = computed(() => {
    switch (this.etat()) {
      case 'termine': return 'Trajet terminé';
      case 'direct': return 'En direct';
      case 'perdu': return `Dernière position ${this.depuis()}`;
      default: {
        const depart = this.trajet()?.dateDepart ? new Date(this.trajet()!.dateDepart) : null;
        return this.notStarted() && depart
          ? `En attente du signal GPS du chauffeur · Départ prévu le ${depart.toLocaleDateString('fr-FR')} à ${depart.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
          : 'En attente du signal GPS du chauffeur';
      }
    }
  });

  // Texte « Dernière mise à jour » : l'heure exacte si en direct, sinon « il y a … ».
  lastUpdate = computed(() => {
    const last = this.lastGpsTime();
    if (last === null) return 'Aucune position GPS reçue';
    return this.etat() === 'direct' ? new Date(last).toLocaleTimeString('fr-FR') : this.depuis();
  });

  // Transforme l'âge de la dernière position en texte lisible : « il y a 5 min », « il y a 1 h 05 »…
  private depuis(): string {
    const last = this.lastGpsTime();
    if (last === null) return '';
    const min = Math.max(0, Math.floor((this.now() - last) / 60_000));
    if (min < 1) return "il y a moins d'une minute";
    if (min < 60) return `il y a ${min} min`;
    if (min < 24 * 60) return `il y a ${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
    return `le ${new Date(last).toLocaleDateString('fr-FR')} à ${new Date(last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  }

  // map = la carte Leaflet ; busMarker = l'icône du bus posée sur la carte.
  private map: L.Map | null = null;
  private busMarker: L.Marker | null = null;
  private trajetId = 0;

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // 1) On lit le numéro du trajet dans l'adresse et on ouvre la connexion WebSocket (ws.connect).
  // 2) GET /api/trajets/{id} (subscribe = on écoute la réponse) : on prépare les infos,
  //    on calcule si le trajet est terminé (statut TERMINE ou durée estimée écoulée)
  //    ou pas encore commencé, puis on dessine la carte (initMap) et on lance l'horloge.
  //    On lit aussi la dernière position connue, puis toutes les 5 secondes tant que le trajet
  //    n'est pas fini (filet de sécurité si un message WebSocket est manqué).
  // 3) Abonnement au canal WebSocket /topic/positions/{trajetId} :
  //    - message STOPPED = message de fin de trajet, envoyé par le serveur quand le chauffeur
  //      passe son trajet à TERMINE : le suivi s'arrête, le bus reste affiché
  //      à sa dernière position et le bandeau passe à « Dernière position… » ;
  //    - sinon c'est une nouvelle position : on déplace le bus (setBusPosition).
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

        // Pas de bus tant qu'aucune vraie position GPS n'est reçue : seulement les gares et le tracé
        setTimeout(() => this.initMap(data), 50);
        this.clockId = setInterval(() => this.now.set(Date.now()), 30_000);

        // Trajet terminé : une seule lecture pour afficher la dernière position connue
        this.fetchLatestPosition(true);
        if (!termine) this.pollId = setInterval(() => this.fetchLatestPosition(), 5000);
      },
      error: () => { this.loading.set(false); },
    });

    this.ws.subscribeToTrajet(this.trajetId).subscribe({
      next: (pos) => {
        if (pos.type === 'STOPPED') {
          // Le bus reste affiché à sa dernière position
          this.trackingStopped.set(true);
          return;
        }
        this.setBusPosition(pos);
      },
    });
  }

  // Méthode prévue par Angular après l'affichage ; vide ici (la carte est créée dans initMap).
  ngAfterViewInit(): void { }

  private pollId: any = null;

  // Demande au serveur les positions enregistrées du trajet (GET /api/position/trajet/{id})
  // et affiche la plus récente (la première de la liste). Ne fait rien si le trajet est fini,
  // sauf si force = true (une seule lecture au chargement pour montrer la dernière position).
  private fetchLatestPosition(force = false): void {
    if (!force && this.tripFinished()) return;
    this.api.get<PositionMessage[]>(`/position/trajet/${this.trajetId}`).subscribe({
      next: (positions) => {
        if (positions.length > 0) this.setBusPosition(positions[0]);
      },
    });
  }

  // Reçoit une position (WebSocket ou lecture régulière) et met à jour l'écran.
  // Corrige les coordonnées dont le signe est inversé (au Sénégal la latitude est positive
  // et la longitude négative), ignore une position identique ou plus ancienne que la dernière,
  // puis met à jour les signals et déplace l'icône du bus.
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

    const time = position.timestamp ? new Date(position.timestamp).getTime() : Date.now();
    const last = this.lastGpsTime();
    // La même position (relue toutes les 5 s) ou une plus ancienne ne change rien
    if (last !== null && time <= last) return;

    this.gpsActivated.set(true);
    this.trackingStopped.set(false);
    this.busPosition.set(normPosition);
    this.lastGpsTime.set(time);
    this.now.set(Date.now());
    this.updateBusMarker(lat, lng, last === null);
  }


  // Trouve les coordonnées d'une gare : celles envoyées par le serveur si elles sont bien au
  // Sénégal, sinon celles de la ville dans VILLES_SENEGAL_COORDS, sinon une valeur par défaut.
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

  // Dessine la carte Leaflet (appelée une fois, quand le trajet est chargé).
  // Si la zone de la carte n'est pas encore dans la page, on réessaie 100 ms plus tard.
  // L.map crée la carte, L.tileLayer ajoute le fond OpenStreetMap, L.polyline trace la ligne
  // pointillée entre les deux gares, L.marker pose les marqueurs des gares avec leur nom.
  // Pas d'icône de bus tant qu'aucune vraie position GPS n'est reçue.
  private initMap(data: TrajetInfo): void {
    if (this.map) return;
    if (!document.getElementById('suivi-map')) { setTimeout(() => this.initMap(data), 100); return; }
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

    // Gare de départ mise en avant (au premier plan, nom en gras)
    L.marker([arr.latitude, arr.longitude]).addTo(this.map)
      .bindTooltip(`Arrivée · ${data.gareArrivee?.nom || 'Gare de ' + data.villeArrivee}`, { permanent: true, direction: 'top', offset: [-15, -10], className: 'gare-label' });
    L.marker([dep.latitude, dep.longitude], { zIndexOffset: 500 }).addTo(this.map)
      .bindTooltip(`Départ · ${data.gareDepart?.nom || 'Gare de ' + data.villeDepart}`, { permanent: true, direction: 'top', offset: [-15, -10], className: 'gare-label depart' });

    this.routeBounds = routeLine.getBounds();
    this.cadrer();

    // Dès que le passager déplace ou zoome la carte, on ne la recadre plus automatiquement
    this.map.getContainer().addEventListener('pointerdown', () => this.carteManipulee = true);
    this.map.getContainer().addEventListener('wheel', () => this.carteManipulee = true);

    // La zone de la carte peut changer de taille (affichage de la page, fenêtre redimensionnée) :
    // on recalcule sa taille pour éviter les zones grises, et on recadre tant que personne n'y a touché
    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize();
      if (!this.carteManipulee) this.cadrer();
    });
    this.resizeObserver.observe(this.map.getContainer());

    this.busIcon = L.divIcon({
      className: 'bus-marker-icon',
      html: '<div style="font-size:28px;text-shadow:0 2px 6px rgba(0,0,0,0.3);">🚌</div>',
      iconSize: [36, 36], iconAnchor: [18, 18],
    });
    // Position reçue avant la création de la carte
    const pos = this.busPosition();
    if (pos) this.updateBusMarker(pos.latitude, pos.longitude, true);
  }

  private busIcon: L.DivIcon | null = null;
  private routeBounds: L.LatLngBounds | null = null;
  private carteManipulee = false;
  private resizeObserver: ResizeObserver | null = null;

  // Cadrage sur les deux gares, avec des marges pour que le bandeau (en haut)
  // et, sur mobile, la carte d'infos (en bas) ne cachent pas les gares
  private cadrer(): void {
    // Les lignes ci-dessous calculent les marges puis fitBounds zoome la carte pour tout montrer.
    if (!this.map || !this.routeBounds) return;
    const carteInfos = document.querySelector('.bus-info-card') as HTMLElement | null;
    const bandeau = document.querySelector('.status-banner') as HTMLElement | null;
    const margeBas = window.innerWidth <= 768 && carteInfos ? carteInfos.offsetHeight + 30 : 50;
    // Hauteur du bandeau + place pour le marqueur et le nom de la gare au-dessus
    const margeHaut = bandeau ? bandeau.offsetTop + bandeau.offsetHeight + 65 : 100;
    // Les deux gares et, s'il est connu, le bus restent visibles
    const bounds = L.latLngBounds(this.routeBounds.getSouthWest(), this.routeBounds.getNorthEast());
    const bus = this.busPosition();
    if (bus) bounds.extend([bus.latitude, bus.longitude]);
    this.map.fitBounds(bounds, { paddingTopLeft: [60, margeHaut], paddingBottomRight: [60, margeBas], animate: false });
  }

  // Pose l'icône du bus à la première position, puis la déplace (setLatLng) aux suivantes.
  private updateBusMarker(lat: number, lng: number, recentrer = false): void {
    if (!this.map || !this.busIcon) return;
    if (!this.busMarker) {
      this.busMarker = L.marker([lat, lng], { icon: this.busIcon, zIndexOffset: 1000 }).addTo(this.map);
    } else {
      this.busMarker.setLatLng([lat, lng]);
    }
    // Première position reçue : cadrage sur les gares et le bus (une seule fois, comme sur la carte du chauffeur)
    if (recentrer && !this.carteManipulee) this.cadrer();
  }

  // Appelée automatiquement quand on quitte l'écran : on arrête les minuteries (lecture toutes
  // les 5 s, horloge), l'observation de taille, et on supprime la carte pour libérer la mémoire.
  ngOnDestroy(): void {
    if (this.pollId) clearInterval(this.pollId);
    if (this.clockId) clearInterval(this.clockId);
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }
}
