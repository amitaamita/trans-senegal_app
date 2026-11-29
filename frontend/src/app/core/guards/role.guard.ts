import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Un guard est une fonction que le Router appelle avant d'ouvrir une page.
 * roleGuard('PASSAGER') vérifie que l'utilisateur connecté a bien le rôle demandé.
 * Ex. un chauffeur qui tape /passager/recherche est renvoyé vers /chauffeur.
 * APPELLE LE SERVEUR : aucune adresse d'API (le rôle est lu dans le localStorage).
 * DANS LE PARCOURS : juste après authGuard, avant chaque page d'un espace.
 * Ce n'est qu'un confort d'affichage : le serveur vérifie lui-même le rôle à chaque requête.
 */

// C'est une « fabrique » : on lui donne le rôle attendu et elle fabrique le guard.
// Résultat : true si le rôle correspond ; sinon un createUrlTree = une redirection
// vers l'espace de son vrai rôle s'il est connecté, ou vers /login s'il ne l'est pas.
export function roleGuard(role: string): CanActivateChildFn {
	return () => {
		const auth = inject(AuthService);
		return auth.getRole() === role
			? true
			: inject(Router).createUrlTree([auth.isAuthenticated() ? auth.getRoleRoute() : '/login']);
	};
}
