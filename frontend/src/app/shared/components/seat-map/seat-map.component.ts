import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface Seat {
  numero: string;
  statut: 'libre' | 'reservee' | 'occupe';
}

@Component({
  selector: 'app-seat-map',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './seat-map.component.html',
  styleUrls: ['./seat-map.component.scss'],
})
export class SeatMapComponent {
  @Input() seats: any[] = [];
  @Input() selectedSeat: string | null = null;
  @Input() nbPlaces = 40;
  @Output() seatSelected = new EventEmitter<string>();

  get seatsPerRow(): number { return 4; }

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

  isSeat(item: any): boolean { return item && typeof item === 'object' && item.numero !== 'CHAUFFEUR'; }
  isAisle(item: any): boolean { return item === 'aisle'; }
  isDriver(item: any): boolean { return item && typeof item === 'object' && item.numero === 'CHAUFFEUR'; }
  getSeatClass(seat: any): string {
    const base = 'seat';
    if (seat.statut === 'reservee') return base + ' reserved';
    if (seat.statut === 'occupe') return base + ' disabled';
    if (this.selectedSeat === seat.numero) return base + ' selected';
    return base + ' available';
  }
  onSelect(seat: any): void {
    if (seat.statut !== 'libre') return;
    this.seatSelected.emit(seat.numero);
  }
}
