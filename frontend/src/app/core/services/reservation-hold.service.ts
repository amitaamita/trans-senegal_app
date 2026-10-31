import { Injectable } from '@angular/core';

const API_BASE_URL = 'http://localhost:8080/api';
const HOLD_STORAGE_KEY = 'ts_pending_reservation_id';

@Injectable({ providedIn: 'root' })
export class ReservationHoldService {
  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.releaseOnPageExit);
    }
  }

  remember(reservationId: number): void {
    sessionStorage.setItem(HOLD_STORAGE_KEY, String(reservationId));
  }

  currentReservationId(): number | null {
    const reservationId = Number(sessionStorage.getItem(HOLD_STORAGE_KEY));
    return Number.isInteger(reservationId) && reservationId > 0 ? reservationId : null;
  }

  clear(): void {
    sessionStorage.removeItem(HOLD_STORAGE_KEY);
  }

  private releaseOnPageExit = (): void => {
    const reservationId = sessionStorage.getItem(HOLD_STORAGE_KEY);
    const token = localStorage.getItem('ts_token');
    if (!reservationId || !token) return;

    sessionStorage.removeItem(HOLD_STORAGE_KEY);
    const payload = new Blob([token], { type: 'text/plain' });
    navigator.sendBeacon(`${API_BASE_URL}/reservations/${reservationId}/abandon`, payload);
  };
}