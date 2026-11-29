import { Injectable } from '@angular/core';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Service du thème clair / sombre. Il pose l'attribut data-theme="clair" ou "sombre" sur la
 * balise <html> ; les fichiers CSS changent alors les couleurs selon cet attribut.
 * Le choix est gardé dans le localStorage (clé « ts_theme ») pour le retrouver à la prochaine visite.
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : appliqué au démarrage par app.component ; basculé par le bouton du menu (navbar)
 * ou par les cartes « Clair / Sombre » de la page profil.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
	private theme: 'clair' | 'sombre' = 'clair';

	// Appelée au démarrage : relit le choix enregistré (clair par défaut) et l'applique.
	initTheme(): void {
		this.theme = localStorage.getItem('ts_theme') === 'sombre' ? 'sombre' : 'clair';
		document.documentElement.setAttribute('data-theme', this.theme);
	}

	// Renvoie le thème actuel.
	getTheme(): 'clair' | 'sombre' {
		return this.theme;
	}

	// true si le thème sombre est actif (utile pour afficher la bonne icône).
	isDark(): boolean {
		return this.theme === 'sombre';
	}

	// Appelée au clic sur le bouton de thème : inverse, enregistre et applique tout de suite.
	toggleTheme(): void {
		this.theme = this.isDark() ? 'clair' : 'sombre';
		localStorage.setItem('ts_theme', this.theme);
		document.documentElement.setAttribute('data-theme', this.theme);
	}
}
