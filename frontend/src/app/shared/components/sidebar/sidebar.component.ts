import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';

// Un lien du menu latéral : texte, icône Material, adresse de la page, et un petit nombre optionnel.
export interface SidebarItem {
  label: string;
  icon: string;
  route: string;
  badge?: number;
}

// Un groupe de liens avec un titre (ex. « Gestion » : Trajets, Véhicules, Chauffeurs).
export interface SidebarSection {
  title: string;
  items: SidebarItem[];
}

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Composant réutilisable « menu latéral » : une colonne de liens groupés en sections, qui peut
 * se replier avec la flèche (voir sidebar.component.html). Le lien de la page ouverte est mis en
 * valeur (classe active).
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : état actuel du code, aucun écran n'utilise ce composant : la navigation se
 * fait par la barre du haut (shared/components/navbar).
 *
 * Vocabulaire :
 *   - Composant : un morceau d'écran = une classe TypeScript + un gabarit HTML + un style.
 *   - @Input() : valeur donnée par le parent ; @Output() : événement envoyé au parent.
 *   - Router : le service Angular qui gère les pages ; router.url = l'adresse actuelle.
 */
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent {
  // sections : les liens à afficher ; collapsed : menu replié ou non ;
  // collapsedChange : prévient le parent quand on replie/déplie (permet [(collapsed)]="...").
  @Input() sections: SidebarSection[] = [];
  @Input() collapsed = false;
  @Output() collapsedChange = new EventEmitter<boolean>();

  router = inject(Router);

  // Adresse de la page actuelle (ex. /compagnie/trajets), comparée à chaque lien pour l'activer.
  get currentRoute(): string {
    return this.router.url;
  }

  // Clic sur la flèche ou sur le fond gris : replie ou déplie le menu et prévient le parent.
  toggle(): void {
    this.collapsed = !this.collapsed;
    this.collapsedChange.emit(this.collapsed);
  }
}
