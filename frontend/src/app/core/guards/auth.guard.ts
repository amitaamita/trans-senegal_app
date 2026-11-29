import { CanActivateChildFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Un guard (gardien) est une fonction que le Router appelle AVANT d'ouvrir une page.
 * Elle répond true (« tu peux entrer ») ou false (« accès refusé »).
 * authGuard vérifie seulement une chose : l'utilisateur est-il connecté (a-t-il un jeton) ?
 * Il protège /passager, /compagnie, /chauffeur et /admin (voir app.routes.ts).
 * APPELLE LE SERVEUR : aucune adresse d'API (il regarde seulement le jeton stocké).
 * DANS LE PARCOURS : avant chaque page d'un espace connecté ; sinon retour à /login.
 */
export const authGuard: CanActivateChildFn = (childRoute, state) => {
  // inject() permet de récupérer un service Angular dans une simple fonction.
  const auth = inject(AuthService);
  const router = inject(Router);
  // Pas de jeton dans le localStorage → pas connecté → on navigue vers /login et on bloque.
  // Le serveur, lui, refusera de toute façon toute requête sans jeton valide.
  if (!auth.getToken()) {
    router.navigate(['/login']);
    return false;
  }
  return true;
};
