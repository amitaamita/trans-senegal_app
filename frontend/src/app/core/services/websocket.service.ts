import { SERVER_URL } from '../constants/api-url';
import { Injectable, OnDestroy } from '@angular/core';
import { Client, Message } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Observable, Subject } from 'rxjs';
import { ApiService } from './api.service';

// Forme d'un message reçu : type 'POSITION' (nouvelle position du bus, avec latitude/longitude)
// ou 'STOPPED' (le chauffeur a terminé le trajet), plus le numéro du trajet et l'heure.
export interface PositionMessage { type?: 'POSITION' | 'STOPPED'; latitude?: number; longitude?: number; trajetId: number; timestamp: string; }

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Service du temps réel pour le suivi GPS des bus.
 * WebSocket = une connexion qui reste ouverte entre le navigateur et le serveur : le serveur
 * peut POUSSER des messages sans qu'on les demande (au lieu de redemander toutes les secondes).
 * STOMP = un petit protocole par-dessus le WebSocket qui organise les messages en « canaux »
 * (topics). SockJS = une bibliothèque qui assure la connexion même si le WebSocket pur est bloqué.
 * Canaux écoutés : /topic/positions/{trajetId} (un bus) et /topic/positions (tous les bus, admin).
 * APPELLE LE SERVEUR : connexion WebSocket http://localhost:8080/ws ; POST /api/position (chauffeur).
 * DANS LE PARCOURS : utilisé par /passager/suivi/:trajetId, l'écran GPS chauffeur et la carte admin.
 */
@Injectable({ providedIn: 'root' })
export class WebsocketService implements OnDestroy {
  constructor(private api: ApiService) {}

  // client = la connexion STOMP. positionSubjects = pour chaque trajet suivi, un Subject
  // (un « tuyau » dans lequel on pousse les messages reçus et que l'écran écoute).
  private client: Client | null = null;
  private positionSubjects: Map<number, Subject<PositionMessage>> = new Map();

  // Ouvre la connexion WebSocket (une seule fois : si elle est déjà active, on ne fait rien).
  // Le jeton est envoyé dans les en-têtes de connexion pour que le serveur sache qui se connecte.
  connect(): void {
    if (this.client?.active) return;
    const token = localStorage.getItem('ts_token');
    this.client = new Client({
      webSocketFactory: () => new SockJS(`${SERVER_URL}/ws`),
      connectHeaders: { Authorization: `Bearer ${token ?? ''}` },
      // onConnect : appelé quand la connexion est établie (et à chaque reconnexion).
      // On (ré)abonne alors tous les canaux demandés avant que la connexion soit prête.
      onConnect: () => {
        console.log('WebSocket connecté');
        for (const [trajetId, subject] of this.positionSubjects) {
          this.subscribe(trajetId, subject);
        }
        if (this.allPositionsSubject) {
          this.client?.subscribe('/topic/positions', (message: Message) => {
            this.allPositionsSubject?.next(JSON.parse(message.body));
          });
        }
      },
      onDisconnect: () => console.log('WebSocket déconnecté')
    });
    // activate() lance réellement la connexion.
    this.client.activate();
  }

  private allPositionsSubject: Subject<any> | null = null;

  // Utilisé par la carte admin : écoute le canal /topic/positions (les positions de TOUS les bus).
  // Si la connexion n'est pas encore prête, l'abonnement se fera dans onConnect.
  subscribeToAllPositions(): Subject<any> {
    if (!this.allPositionsSubject) {
      this.allPositionsSubject = new Subject<any>();
      if (this.client?.connected) {
        this.client.subscribe('/topic/positions', (message: Message) => {
          this.allPositionsSubject?.next(JSON.parse(message.body));
        });
      }
    }
    return this.allPositionsSubject;
  }

  // Utilisé par l'écran de suivi passager : renvoie le tuyau des messages d'UN trajet
  // (canal /topic/positions/{trajetId}). On le crée une seule fois par trajet ; si la connexion
  // est déjà prête on s'abonne tout de suite, sinon ce sera fait dans onConnect.
  subscribeToTrajet(trajetId: number): Subject<PositionMessage> {
    if (!this.positionSubjects.has(trajetId)) {
      const sub = new Subject<PositionMessage>();
      this.positionSubjects.set(trajetId, sub);
      if (this.client?.connected) this.subscribe(trajetId, sub);
    }
    return this.positionSubjects.get(trajetId)!;
  }

  // Utilisé par le chauffeur : envoie sa position actuelle au serveur (POST /api/position).
  // C'est le serveur qui la rediffuse ensuite aux passagers sur le canal du trajet.
  sendPosition(trajetId: number, latitude: number, longitude: number): Observable<{ latitude: number; longitude: number }> {
    return this.api.post<{ latitude: number; longitude: number }>('/position', { trajetId, latitude, longitude });
  }

  // Abonnement STOMP à un canal : chaque message reçu (texte JSON) est transformé en objet
  // et poussé dans le tuyau du trajet, que l'écran écoute avec subscribe().
  private subscribe(trajetId: number, subject: Subject<PositionMessage>): void {
    this.client?.subscribe(`/topic/positions/${trajetId}`, (message: Message) => {
      subject.next(JSON.parse(message.body));
    });
  }

  // À la destruction du service, on ferme proprement la connexion.
  ngOnDestroy(): void {
    this.client?.deactivate();
  }
}