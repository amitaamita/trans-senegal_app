import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService, Toast } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Zone d'affichage des « toasts » : les petits messages temporaires en coin d'écran
 * (« Trajet démarré », « Erreur de chargement »...). Il n'a pas d'adresse de page : il est placé
 * une seule fois dans app.component (<app-notification>), donc il est présent sur tous les écrans.
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : chaque fois qu'un écran appelle notify.success(...) ou notify.error(...),
 * NotificationService ajoute le message à sa liste et ce composant l'affiche.
 *
 * Vocabulaire : un composant = une classe TypeScript + son gabarit HTML + son style.
 */
@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [CommonModule],
  // Gabarit HTML inline : @for répète un bloc par message (track toast.id aide Angular à
  // reconnaître chaque message). La classe toast-success / toast-error donne la couleur,
  // la croix appelle dismiss() pour fermer le message.
  template: `
    <div class="toast-container">
      @for (toast of toasts; track toast.id) {
        <div class="toast toast-{{toast.type}}">
          <span class="material-icons toast-icon">{{getIcon(toast.type)}}</span>
          <span class="toast-message">{{toast.message}}</span>
          <span class="material-icons toast-close" (click)="dismiss(toast.id)">close</span>
        </div>
      }
    </div>
  `,
  styles: [
    `.toast-icon { font-size: 22px; flex-shrink: 0; }
    .toast-success .toast-icon { color: var(--success); }
    .toast-error .toast-icon { color: var(--danger); }
    .toast-warning .toast-icon { color: var(--warning); }
    .toast-info .toast-icon { color: var(--info); }
    .toast-message { flex: 1; font-size: 0.875rem; color: var(--text-primary); }
    .toast-close { cursor: pointer; font-size: 18px; color: var(--text-muted); transition: var(--transition-fast); }
    .toast-close:hover { color: var(--text-primary); }`
  ]
})
// La classe du composant. OnInit : Angular appelle ngOnInit() quand le composant apparaît.
export class NotificationComponent implements OnInit {
  toasts: Toast[] = [];

  constructor(private ns: NotificationService) {}

  // Au démarrage : on s'abonne (subscribe) à toasts$, un Observable = un flux de valeurs dans le
  // temps. À chaque changement de la liste des messages, on reçoit la nouvelle liste et on l'affiche.
  ngOnInit(): void {
    this.ns.toasts$.subscribe(t => this.toasts = t);
  }

  // Choisit l'icône Material selon le type du message (coche verte, erreur, avertissement, info).
  getIcon(type: string): string {
    const map: Record<string, string> = { success: 'check_circle', error: 'error', warning: 'warning', info: 'info' };
    return map[type] || 'info';
  }

  // Clic sur la croix : demande au service de retirer ce message (sinon il part seul après 4 s).
  dismiss(id: number): void {
    this.ns.dismiss(id);
  }
}

