import { Component, Input, OnChanges, SimpleChanges, ElementRef, ViewChild, afterNextRender, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Composant réutilisable « carte de statistique » : une icône, un grand nombre et un libellé
 * (ex. « 128 Réservations »). Le nombre monte de 0 jusqu'à sa valeur en 1,5 seconde (compteur animé).
 * Le gabarit est dans stat-card.component.html.
 * APPELLE LE SERVEUR : aucune adresse d'API. La valeur est donnée par l'écran parent.
 * DANS LE PARCOURS : état actuel du code, aucun écran TypeScript n'importe ce composant ; les
 * tableaux de bord (admin, compagnie, chauffeur) dessinent leurs propres cartes dans leur gabarit inline.
 *
 * Vocabulaire :
 *   - Composant : un morceau d'écran = une classe TypeScript + un gabarit HTML + un style.
 *   - @Input() : une valeur donnée par le parent, ex. <app-stat-card [value]="128" label="Réservations">.
 */
@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stat-card.component.html',
  styleUrls: ['./stat-card.component.scss'],
})
export class StatCardComponent implements OnChanges {
  // Valeurs reçues du parent : icône, valeur, libellé, couleur, texte avant/après le nombre
  // (ex. suffix=" FCFA") et délai avant de lancer l'animation (en millisecondes).
  @Input() icon = 'analytics';
  @Input() value = 0;
  @Input() label = '';
  @Input() color: 'primary' | 'secondary' | 'accent' | 'info' = 'primary';
  @Input() prefix = '';
  @Input() suffix = '';
  @Input() delay = 0;

  // Le texte réellement affiché, mis à jour pendant l'animation (« 0 », « 37 », ..., « 128 »).
  displayValue = '0';
  private el = inject(ElementRef);

  // ngOnChanges : Angular l'appelle quand un @Input change. On relance alors l'animation,
  // après le prochain affichage de l'écran (afterNextRender).
  ngOnChanges(_changes: SimpleChanges): void {
    afterNextRender(() => {
      this.animateCounter(this.value);
    });
  }

  /**
   * Compteur animé : à chaque image de l'écran (requestAnimationFrame, environ 60 fois par
   * seconde), on calcule l'avancement (de 0 à 1) et on affiche la valeur correspondante.
   * La formule « eased » ralentit la fin pour un effet doux. toLocaleString('fr-FR') écrit
   * 12500 sous la forme « 12 500 ».
   */
  private animateCounter(target: number): void {
    const duration = 1500;
    const startTime = performance.now() + this.delay;
    const startVal = 0;

    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      if (elapsed < 0) {
        requestAnimationFrame(step);
        return;
      }
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (target - startVal) * eased);
      this.displayValue = this.prefix + current.toLocaleString('fr-FR') + this.suffix;

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  }
}
