import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationComponent } from './shared/components/notification/notification.component';
import { ThemeService } from './core/services/theme.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le composant racine (« app-root ») : la boîte qui contient toute l'application.
 * Un composant = un morceau d'écran avec son code TypeScript et son gabarit HTML.
 * « standalone: true » veut dire qu'il se suffit à lui-même : il déclare lui-même ce qu'il
 * utilise dans « imports » (pas besoin d'un module Angular à part).
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : toujours présent, sur toutes les pages.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NotificationComponent],
  // Le gabarit inline (template) contient seulement deux choses :
  // - <app-notification> : la zone des petits messages (toasts) « Paiement réussi », « Erreur »…
  // - <router-outlet> : l'emplacement où le Router affiche la page de l'adresse courante
  //   (ex. /login affiche LoginComponent, /passager/recherche affiche RechercheComponent).
  template: `
    <app-notification></app-notification>
    <router-outlet></router-outlet>
  `,
  styles: []
})
export class AppComponent implements OnInit {
  // On reçoit le ThemeService par injection de dépendances : Angular le crée et nous le donne.
  constructor(private themeService: ThemeService) {}

  // ngOnInit est appelé automatiquement par Angular une fois, quand le composant s'affiche.
  // Ici on applique au démarrage le thème (clair ou sombre) choisi la dernière fois.
  ngOnInit(): void {
    this.themeService.initTheme();
  }
}
