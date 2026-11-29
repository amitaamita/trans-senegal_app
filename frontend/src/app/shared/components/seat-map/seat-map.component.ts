import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

// Une place : son numéro et son état. Attention, ici les états sont en minuscules
// ('libre', 'reservee', 'occupe'), alors que le serveur renvoie LIBRE / RESERVEE / OCCUPEE.
export interface Seat {
  numero: string;
  statut: 'libre' | 'reservee' | 'occupe';
}

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Composant réutilisable « plan des sièges » d'un bus : le poste du chauffeur à l'avant, puis les
 * places numérotées 1, 2, 3... rangées par 4 avec une allée au milieu (2 places | allée | 2 places).
 * Couleurs : disponible, sélectionnée, réservée, occupée (voir seat-map.component.html).
 * APPELLE LE SERVEUR : aucune adresse d'API. Il reçoit les places de son parent.
 * DANS LE PARCOURS : état actuel du code, aucun écran n'importe ce composant. Le vrai choix de
 * place du passager (LIBRE / RESERVEE / OCCUPEE) est codé directement dans
 * features/passager/reservation/reservation.component.ts, et le plan des places de la compagnie
 * dans features/compagnie/gestion-trajets. Ce fichier ne gère pas de notion « côté fenêtre ».
 * Même si l'écran empêche de cliquer une place prise, c'est le serveur qui vérifie vraiment
 * qu'une place est libre au moment de la réservation.
 *
 * Vocabulaire :
 *   - Composant : un morceau d'écran = une classe TypeScript + un gabarit HTML + un style.
 *   - @Input() : une valeur donnée par le composant parent, ex. <app-seat-map [seats]="...">.
 *   - @Output() : un événement envoyé AU parent, ex. (seatSelected)="choisir($event)".
 */
@Component({
  selector: 'app-seat-map',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './seat-map.component.html',
  styleUrls: ['./seat-map.component.scss'],
})
export class SeatMapComponent {
  // seats : les places connues (avec leur état) ; selectedSeat : le numéro choisi ;
  // nbPlaces : nombre de places du bus (40 par défaut) ; seatSelected : prévient le parent
  // quand on clique une place libre (EventEmitter = l'objet qui envoie l'événement).
  @Input() seats: any[] = [];
  @Input() selectedSeat: string | null = null;
  @Input() nbPlaces = 40;
  @Output() seatSelected = new EventEmitter<string>();

  // Nombre de places par rangée.
  get seatsPerRow(): number { return 4; }

  /**
   * Construit la grille à afficher, case par case : d'abord le chauffeur, une allée, puis les
   * places de 1 à nbPlaces. Une place absente de « seats » est considérée libre.
   * Une case 'aisle' (allée) est insérée au milieu de chaque rangée de 4 (après la 2e place).
   */
  get seatGrid(): any[] {
    const grid: any[] = [{ numero: 'CHAUFFEUR', statut: 'occupe' }];
    grid.push('aisle');
    const allSeats: any[] = [];
    for (let i = 1; i <= this.nbPlaces; i++) {
      const existing = this.seats.find((s: any) => s.numero === String(i));
      allSeats.push(existing || { numero: String(i), statut: 'libre' });
    }
    allSeats.forEach((seat: any, idx: number) => {
      if (idx > 0 && idx % this.seatsPerRow === 2) grid.push('aisle');
      grid.push(seat);
    });
    return grid;
  }

  // Aides pour le gabarit : est-ce une place, une allée, ou le poste du chauffeur ?
  isSeat(item: any): boolean { return item && typeof item === 'object' && item.numero !== 'CHAUFFEUR'; }
  isAisle(item: any): boolean { return item === 'aisle'; }
  isDriver(item: any): boolean { return item && typeof item === 'object' && item.numero === 'CHAUFFEUR'; }
  // Classe CSS (donc couleur) d'une place : réservée, occupée (grisée), sélectionnée ou disponible.
  getSeatClass(seat: any): string {
    const base = 'seat';
    if (seat.statut === 'reservee') return base + ' reserved';
    if (seat.statut === 'occupe') return base + ' disabled';
    if (this.selectedSeat === seat.numero) return base + ' selected';
    return base + ' available';
  }
  // Clic sur une place : seulement si elle est libre, on envoie son numéro au parent (emit).
  onSelect(seat: any): void {
    if (seat.statut !== 'libre') return;
    this.seatSelected.emit(seat.numero);
  }
}
