// Petite astuce technique : la bibliothèque SockJS (utilisée pour le WebSocket du suivi GPS)
// cherche une variable « global » qui n'existe que dans Node.js, pas dans le navigateur.
// On lui fait donc croire que « global » = « window » pour qu'elle ne plante pas.
(window as any).global = window;

import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le point de départ de toute l'application Angular : le premier code exécuté
 * quand le navigateur ouvre le site. Il n'affiche aucun écran lui-même.
 * Il démarre le composant racine AppComponent avec la configuration de app.config.ts.
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : tout au début, avant même l'écran de connexion (/login).
 */

// On charge les règles françaises (noms des mois, séparateur des milliers…)
// pour que les dates s'affichent « 26 oct. 2026 » et les prix « 5 000 ».
registerLocaleData(localeFr, 'fr-FR');

// bootstrapApplication = « démarre l'application ». Un composant est un morceau d'écran
// (code + gabarit HTML). Ici on démarre le composant racine qui contient tous les autres.
// Si le démarrage échoue, l'erreur est affichée dans la console du navigateur.
bootstrapApplication(AppComponent, appConfig).catch(err => console.error(err));
