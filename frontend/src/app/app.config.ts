import { ApplicationConfig, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { jwtInterceptor } from './core/interceptors/jwt.interceptor';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est la « boîte à outils » globale donnée à l'application au démarrage (voir main.ts).
 * On y branche : le Router (navigation entre pages), HttpClient (appels au serveur),
 * l'intercepteur JWT (ajoute le jeton de connexion) et la langue française.
 * APPELLE LE SERVEUR : aucune adresse directement.
 * DANS LE PARCOURS : chargé une seule fois, avant le premier écran.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    // Optimisation d'Angular : regroupe plusieurs événements proches pour rafraîchir l'écran moins souvent.
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Active le Router avec la liste des pages définie dans app.routes.ts.
    provideRouter(routes),
    // Active les animations Angular (chargées seulement quand on en a besoin).
    provideAnimationsAsync(),
    // HttpClient est l'outil d'Angular pour envoyer des requêtes HTTP au serveur Spring Boot.
    // withInterceptors([jwtInterceptor]) : chaque requête passe d'abord par l'intercepteur,
    // qui ajoute automatiquement « Authorization: Bearer <jeton> » (voir jwt.interceptor.ts).
    provideHttpClient(withInterceptors([jwtInterceptor])),
    // Dates et nombres au format français (ex. « 26 oct. 2026 », « 49 886 »)
    { provide: LOCALE_ID, useValue: 'fr-FR' }
  ]
};
