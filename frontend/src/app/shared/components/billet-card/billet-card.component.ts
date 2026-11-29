import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

// Les informations d'un billet à afficher (code, passager, trajet, siège, prix, compagnie, statut,
// et éventuellement l'image du QR code).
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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Composant réutilisable « carte de billet » : il affiche un billet (ex. Awa Diop,
 * Dakar -> Saint-Louis, siège 12, 5 000 FCFA) avec un badge de couleur selon son statut.
 * Le gabarit est dans billet-card.component.html.
 * APPELLE LE SERVEUR : aucune adresse d'API. Le billet lui est donné par l'écran parent.
 * DANS LE PARCOURS : état actuel du code, aucun écran TypeScript n'importe ce composant
 * (l'écran billet du passager, features/passager/billet, a son propre gabarit inline).
 *
 * Vocabulaire :
 *   - Composant : un morceau d'écran = une classe TypeScript + un gabarit HTML + un style.
 *   - @Input() : une valeur donnée par le parent, ex. <app-billet-card [billet]="monBillet">.
 */
@Component({
  selector: 'app-billet-card',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './billet-card.component.html',
  styleUrls: ['./billet-card.component.scss'],
})
export class BilletCardComponent {
  @Input() billet: BilletData | null = null;

  // Couleur du badge selon le statut : vert (CONFIRMEE, VALIDEE), rouge (ANNULEE),
  // orange (EN_ATTENTE), bleu pour les autres. « get » = se lit comme une propriété (statutClass).
  get statutClass(): string {
    const s = this.billet?.statut?.toUpperCase();
    if (s === 'CONFIRMEE' || s === 'VALIDEE') return 'badge-success';
    if (s === 'ANNULEE') return 'badge-danger';
    if (s === 'EN_ATTENTE') return 'badge-warning';
    return 'badge-info';
  }
}
