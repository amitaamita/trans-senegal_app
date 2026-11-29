import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Composant réutilisable d'attente : pendant qu'une liste se charge, il montre soit un cercle
 * qui tourne (spinner), soit des blocs gris « squelettes » en forme de cartes, de lignes de
 * tableau ou de texte (voir loading.component.html).
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : état actuel du code, aucun écran TypeScript n'importe ce composant ; les
 * écrans affichent leur propre animation de chargement dans leur gabarit inline.
 *
 * Vocabulaire :
 *   - Composant : un morceau d'écran = une classe TypeScript + un gabarit HTML + un style.
 *   - @Input() : une valeur donnée par le parent, ex. <app-loading type="table" [count]="5">.
 */
@Component({
  selector: 'app-loading',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './loading.component.html',
  styleUrls: ['./loading.component.scss'],
})
export class LoadingComponent {
  // type : la forme de l'animation ; count : combien de blocs gris afficher.
  @Input() type: 'spinner' | 'skeleton' | 'cards' | 'table' | 'text' = 'spinner';
  @Input() count = 3;

  // Fabrique un tableau [0, 1, 2, ...] de n éléments, pour que *ngFor répète n blocs.
  arr(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }
}