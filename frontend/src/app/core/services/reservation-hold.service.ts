import { API_URL } from '../constants/api-url';
import { Injectable } from '@angular/core';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Service qui se souvient de la réservation PROVISOIRE en cours (siège retenu mais pas encore payé).
 * Ex. Awa a choisi le siège 12 du trajet Dakar → Saint-Louis : la réservation n° 45 est créée
 * « en attente ». Si elle ferme l'onglet sans payer, ce service prévient le serveur pour libérer
 * le siège tout de suite. Si ce signal n'arrive pas (panne, coupure), le serveur expire de
 * lui-même la réservation au bout de 10 minutes.
 * APPELLE LE SERVEUR : POST /api/reservations/{id}/abandon (via navigator.sendBeacon)
 * DANS LE PARCOURS : rempli par l'écran de réservation, vidé après le paiement ou l'abandon.
 */

// sessionStorage = mémoire du navigateur propre à l'onglet : elle disparaît quand on ferme l'onglet
// (contrairement au localStorage). Le numéro de réservation en attente est rangé sous cette clé.
const API_BASE_URL = API_URL;
const HOLD_STORAGE_KEY = 'ts_pending_reservation_id';

@Injectable({ providedIn: 'root' })
export class ReservationHoldService {
  // Au démarrage du service, on écoute l'événement « pagehide » du navigateur,
  // déclenché quand la page est fermée, rechargée ou quittée.
  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.releaseOnPageExit);
    }
  }

  // Mémorise le numéro de la réservation provisoire (appelée juste après POST /api/reservations).
  remember(reservationId: number): void {
    sessionStorage.setItem(HOLD_STORAGE_KEY, String(reservationId));
  }

  // Renvoie le numéro mémorisé s'il est valide (entier > 0), sinon null.
  currentReservationId(): number | null {
    const reservationId = Number(sessionStorage.getItem(HOLD_STORAGE_KEY));
    return Number.isInteger(reservationId) && reservationId > 0 ? reservationId : null;
  }

  // Oublie la réservation provisoire (ex. après un paiement réussi : plus rien à libérer).
  clear(): void {
    sessionStorage.removeItem(HOLD_STORAGE_KEY);
  }

  // Appelée automatiquement quand la page se ferme (pagehide).
  // S'il y a une réservation en attente et un jeton, on envoie un « signal d'abandon ».
  // navigator.sendBeacon est fait pour ce cas : le navigateur envoie la petite requête POST même
  // si la page est en train de se fermer (une requête HttpClient normale serait coupée).
  // sendBeacon ne permet pas d'ajouter l'en-tête Authorization : le jeton est donc envoyé
  // dans le corps de la requête, et le serveur le vérifie avant de libérer le siège.
  private releaseOnPageExit = (): void => {
    const reservationId = sessionStorage.getItem(HOLD_STORAGE_KEY);
    const token = localStorage.getItem('ts_token');
    if (!reservationId || !token) return;

    sessionStorage.removeItem(HOLD_STORAGE_KEY);
    const payload = new Blob([token], { type: 'text/plain' });
    navigator.sendBeacon(`${API_BASE_URL}/reservations/${reservationId}/abandon`, payload);
  };
}