import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

// Un toast = un petit message temporaire en coin d'écran (« Réservation confirmée », « Erreur »…).
export interface Toast {
	id: number;
	type: 'success' | 'error' | 'warning' | 'info';
	message: string;
}

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Service qui gère la liste des toasts affichés à l'écran. N'importe quel écran peut appeler
 * notif.success('…') ou notif.error('…'). Le composant <app-notification> (dans app.component)
 * écoute toasts$ et affiche les messages.
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : utilisé partout (connexion, réservation, paiement…).
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
	private nextId = 0;
	// BehaviorSubject = liste « écoutable » des messages en cours ; toasts$ est la version
	// en lecture seule (Observable) à laquelle l'affichage s'abonne.
	private readonly toastSubject = new BehaviorSubject<Toast[]>([]);
	readonly toasts$ = this.toastSubject.asObservable();

	// Raccourcis pour chaque type de message (vert, rouge, orange, bleu).
	success(message: string): void { this.add('success', message); }
	error(message: string): void { this.add('error', message); }
	warning(message: string): void { this.add('warning', message); }
	info(message: string): void { this.add('info', message); }

	// Retire un message de la liste (après le délai, ou si l'utilisateur le ferme).
	dismiss(id: number): void {
		this.toastSubject.next(this.toastSubject.value.filter(t => t.id !== id));
	}

	// Ajoute un message avec un numéro unique, puis programme sa disparition
	// automatique après 4 secondes (setTimeout).
	private add(type: Toast['type'], message: string, duration = 4000): void {
		const id = ++this.nextId;
		this.toastSubject.next([...this.toastSubject.value, { id, type, message }]);
		setTimeout(() => this.dismiss(id), duration);
	}
}
