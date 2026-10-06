import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

export interface BilletData {
  code: string;
  nomPassager: string;
  villeDepart: string;
  villeArrivee: string;
  dateDepart: string;
  heureDepart: string;
  numeroSiege: string;
  prix: number;
  nomCompagnie: string;
  statut: string;
  qrCode?: string;
}

@Component({
  selector: 'app-billet-card',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './billet-card.component.html',
  styleUrls: ['./billet-card.component.scss'],
})
export class BilletCardComponent {
  @Input() billet: BilletData | null = null;

  get statutClass(): string {
    const s = this.billet?.statut?.toUpperCase();
    if (s === 'CONFIRMEE' || s === 'VALIDEE') return 'badge-success';
    if (s === 'ANNULEE') return 'badge-danger';
    if (s === 'EN_ATTENTE') return 'badge-warning';
    return 'badge-info';
  }
}
