import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est l'écran « Gestion des trajets » de la compagnie, à l'adresse /compagnie/trajets (rôle COMPAGNIE).
 * La compagnie y voit la liste de ses trajets (recherche + 10 par page), et peut :
 * en créer un ou plusieurs d'un coup, en modifier un, en supprimer un, voir ses détails
 * et voir le plan de ses places (libres / réservées / occupées).
 * Exemple : la compagnie crée le trajet Dakar → Saint-Louis du 14/06 à 08:00, durée 4 h, prix 5 000 FCFA,
 * avec le bus DK-1234-A et le chauffeur Moussa Ndiaye.
 * APPELLE LE SERVEUR :
 *   GET    /api/compagnie/trajets            → la liste des trajets de la compagnie
 *   GET    /api/gares                        → les gares pour les listes déroulantes
 *   GET    /api/compagnie/vehicules          → les véhicules de la compagnie (avec leur disponibilité)
 *   GET    /api/compagnie/chauffeurs         → les chauffeurs de la compagnie (avec leur disponibilité)
 *   POST   /api/compagnie/trajets            → créer un trajet (une requête par trajet)
 *   PUT    /api/compagnie/trajets/{id}       → modifier un trajet
 *   DELETE /api/compagnie/trajets/{id}       → supprimer un trajet
 *   GET    /api/trajets/{id}/places          → les places d'un trajet
 * DANS LE PARCOURS : après avoir enregistré ses véhicules et ses chauffeurs, la compagnie planifie ses trajets ;
 * ce sont ces trajets que les passagers trouvent ensuite dans la recherche et réservent.
 *
 * RÈGLES APPLIQUÉES PAR LE SERVEUR (le frontend ne fait que guider, le serveur a le dernier mot) :
 *  - gares, date de départ, durée (> 0), prix et véhicule sont obligatoires ;
 *  - le véhicule et le chauffeur doivent appartenir à la compagnie ;
 *  - refus si le véhicule ou le chauffeur est déjà affecté à un autre trajet non terminé ;
 *  - refus si le permis du chauffeur est expiré, ou si le chauffeur est marqué indisponible ;
 *  - un trajet qui a déjà des réservations ne peut plus être modifié (erreur 409 « Conflit ») ;
 *  - le nombre de places du trajet = le nombre de places du véhicule choisi ; le statut de départ est PLANIFIE.
 * Le message d'erreur renvoyé par le serveur est affiché tel quel dans la fenêtre (voir getErrorMessage).
 */

// Forme d'un trajet reçu du serveur. dureeEstimee est en MINUTES côté serveur.
interface Trajet {
  id: number; code: string; villeDepart: string; villeArrivee: string;
  dateDepart: string; dateArrivee?: string; dureeEstimee?: number; prix: number; statut: string;
  gareDepart?: { id: number; nom: string; ville: string; };
  gareArrivee?: { id: number; nom: string; ville: string; };
  vehicule?: { id: number; immatriculation: string; marque: string; modele?: string; nbPlaces: number; type?: string; };
  chauffeur?: { id: number; nom: string; prenom: string; telephone?: string; adresse?: string; };
  places?: { numero: string; reservee: boolean; statut?: string; }[];
}

// Gare, véhicule et chauffeur : utilisés pour remplir les listes déroulantes du formulaire.
// « disponible » / « statutDisponibilite » sont calculés par le serveur (ex. véhicule déjà pris par un trajet en cours).
interface Gare { id: number; nom: string; ville: string; }
interface Vehicule {
  id: number; immatriculation: string; marque: string; modele?: string; nbPlaces: number;
  type?: string; statutDisponibilite: string; disponible: boolean;
}
interface Chauffeur {
  id: number; nom: string; prenom: string; telephone?: string; adresse?: string;
  numeroPermis?: string; statutDisponibilite: string; disponible: boolean;
}

/*
 * @Component : déclare un « composant » Angular, c'est-à-dire un morceau d'écran qui regroupe
 * un gabarit HTML (ce qu'on voit), des styles et une classe TypeScript (la logique).
 */
@Component({
  selector: 'app-gestion-trajets',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  // Gabarit HTML inline. Il contient :
  //  - le bouton « Ajouter un trajet », la barre de recherche et le tableau des trajets (4 boutons par ligne :
  //    modifier, supprimer, détails, places) avec la pagination ;
  //  - la fenêtre « Détails du trajet » (affichée quand selectedDetails n'est pas vide) ;
  //  - la fenêtre « Réservations du trajet » avec les places : Libre, Réservée (en attente de paiement),
  //    Occupée (payée) ;
  //  - la fenêtre du formulaire : en modification, un seul formulaire (trajetForm) ;
  //    en création, une ou plusieurs « lignes » (trajetRows) pour créer plusieurs trajets d'un coup.
  //    Les véhicules et chauffeurs indisponibles sont grisés grâce à isVehiculeUnavailable / isChauffeurUnavailable.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">route</span>Gestion des trajets</h1>
          <p class="page-subtitle">Planifiez et gérez vos trajets</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openModal()">
            <span class="material-icons btn-leading-icon">add</span> Ajouter un trajet
          </button>
        </div>
      </div>

      <div class="search-bar stagger-2 animate-fade-in-up" style="opacity:0">
        <input type="text" class="form-control" placeholder="Rechercher un trajet..." [formControl]="searchCtrl" />
      </div>

      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Code</th><th>Départ</th><th>Arrivée</th><th>Date</th><th>Prix</th><th>Statut</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <ng-container *ngFor="let t of pageItems(); let i = index">
                <tr [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                  <td data-label="Code"><strong>{{ t.code }}</strong></td>
                  <td data-label="Départ">{{ t.gareDepart?.ville || t.villeDepart }}</td>
                  <td data-label="Arrivée">{{ t.gareArrivee?.ville || t.villeArrivee }}</td>
                  <td data-label="Date">{{ t.dateDepart | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td data-label="Prix">{{ t.prix | number:'1.0-0' }} FCFA</td>
                  <td data-label="Statut"><span class="badge" [ngClass]="getStatutClass(t.statut)">{{ getStatutLabel(t.statut) }}</span></td>
                  <td class="actions-cell" data-label="Actions">
                    <div class="action-pair">
                      <button class="btn-icon icon-edit" (click)="openModal(t)" title="Modifier le trajet" aria-label="Modifier le trajet">
                        <span class="material-icons">edit</span>
                      </button>
                      <button class="btn-icon icon-delete" (click)="deleteTrajet(t.id)" title="Supprimer le trajet" aria-label="Supprimer le trajet">
                        <span class="material-icons">delete</span>
                      </button>
                      <button class="btn-icon" (click)="openDetails(t)" title="Voir les détails du trajet" aria-label="Voir les détails du trajet">
                        <span class="material-icons">visibility</span>
                      </button>
                      <button class="btn-icon" (click)="openReservations(t)" title="Voir les places réservées" aria-label="Voir les places réservées">
                        <span class="material-icons">event_seat</span>
                      </button>
                    </div>
                  </td>
                </tr>
              </ng-container>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucun trajet trouvé</td></tr>
            </tbody>
          </table>
        </div>
        <div class="pagination" *ngIf="totalPages() > 1">
          <button class="btn-page" (click)="goToPage(currentPage() - 1)" [disabled]="currentPage() === 1">
            <span class="material-icons">chevron_left</span>Précédent
          </button>
          <span class="page-info">Page {{ currentPage() }} / {{ totalPages() }}</span>
          <button class="btn-page" (click)="goToPage(currentPage() + 1)" [disabled]="currentPage() === totalPages()">
            Suivant<span class="material-icons">chevron_right</span>
          </button>
        </div>
      </div>

      <div class="modal-overlay" *ngIf="selectedDetails" (click)="closeTripDialog()">
        <div class="modal-content trip-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Détails du trajet</h3>
            <button class="btn-close" (click)="closeTripDialog()" aria-label="Fermer">&#10005;</button>
          </div>
          <div class="dialog-body" *ngIf="selectedDetails as t">
            <div class="detail-heading"><strong>{{ t.code }}</strong><span class="badge" [ngClass]="getStatutClass(t.statut)">{{ getStatutLabel(t.statut) }}</span></div>
            <div class="detail-grid">
              <div><span>Itinéraire</span><strong>{{ t.gareDepart?.ville || t.villeDepart }} → {{ t.gareArrivee?.ville || t.villeArrivee }}</strong></div>
              <div><span>Départ</span><strong>{{ t.dateDepart | date:'dd/MM/yyyy HH:mm' }}</strong></div>
              <div><span>Arrivée</span><strong>{{ t.dateArrivee ? (t.dateArrivee | date:'dd/MM/yyyy HH:mm') : 'Non renseignée' }}</strong></div>
              <div><span>Prix</span><strong>{{ t.prix | number:'1.0-0' }} FCFA</strong></div>
              <div><span>Véhicule</span><strong>{{ formatVehicule(t.vehicule) }}</strong></div>
              <div><span>Chauffeur</span><strong>{{ t.chauffeur ? (t.chauffeur.prenom + ' ' + t.chauffeur.nom) : 'Non affecté' }}</strong></div>
              <div *ngIf="t.chauffeur?.telephone"><span>Téléphone</span><strong>{{ t.chauffeur?.telephone }}</strong></div>
              <div *ngIf="t.chauffeur?.adresse"><span>Adresse</span><strong>{{ t.chauffeur?.adresse }}</strong></div>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-overlay" *ngIf="selectedReservations" (click)="closeTripDialog()">
        <div class="modal-content trip-dialog" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Réservations du trajet</h3>
            <button class="btn-close" (click)="closeTripDialog()" aria-label="Fermer">&#10005;</button>
          </div>
          <div class="dialog-body" *ngIf="selectedReservations as t">
            <div class="detail-heading"><strong>{{ t.code }}</strong><span>{{ t.gareDepart?.ville || t.villeDepart }} → {{ t.gareArrivee?.ville || t.villeArrivee }}</span></div>
            <div class="reservation-driver">
              <strong>Chauffeur</strong>
              <span *ngIf="t.chauffeur; else noReservationDriver">{{ t.chauffeur.prenom }} {{ t.chauffeur.nom }}</span>
              <ng-template #noReservationDriver>Aucun chauffeur affecté à ce trajet</ng-template>
            </div>
            <div class="places-summary"><strong>Places du trajet</strong><span class="place-legend"><i class="seat-free"></i> Libre</span><span class="place-legend" title="En attente de paiement"><i class="seat-pending"></i> Réservée</span><span class="place-legend" title="Payée"><i class="seat-reserved"></i> Occupée</span></div>
            <div class="places-list">
              <span *ngFor="let place of t.places" class="seat-number" [class.reserved]="place.statut === 'OCCUPEE' || (place.reservee && place.statut !== 'RESERVEE')" [class.pending]="place.statut === 'RESERVEE'" [title]="place.statut === 'OCCUPEE' ? 'Place ' + place.numero + ' : payée' : place.statut === 'RESERVEE' ? 'Place ' + place.numero + ' : en attente de paiement' : 'Place ' + place.numero + ' : libre'">{{ place.numero }}</span>
              <span *ngIf="!t.places?.length" class="empty-places">Aucune place disponible</span>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le trajet' : 'Nouveau trajet' }}</h3>
            <button class="btn-close" (click)="closeModal()">&#10005;</button>
          </div>
          <form (submit)="$event.preventDefault(); saveTrajet()" class="modal-form">
            <div class="save-error" *ngIf="saveError()" role="alert">{{ saveError() }}</div>
            <div [formGroup]="trajetForm" *ngIf="editId">
              <div class="form-row">
                <div class="form-group">
                  <label>Gare de départ</label>
                  <select formControlName="gareDepartId" class="form-control">
                    <option value="">Sélectionner...</option>
                    <option *ngFor="let g of gares()" [value]="g.id">{{ g.nom }} ({{ g.ville }})</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Gare d'arrivée</label>
                  <select formControlName="gareArriveeId" class="form-control">
                    <option value="">Sélectionner...</option>
                    <option *ngFor="let g of gares()" [value]="g.id">{{ g.nom }} ({{ g.ville }})</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label>Date et heure de départ</label>
                <input type="datetime-local" formControlName="dateDepart" class="form-control" />
              </div>
              <div class="form-group">
                <label>Durée estimée (heures)</label>
                <input type="number" min="0.5" step="0.5" formControlName="dureeHeures" class="form-control" />
              </div>
              <div class="form-group">
                <label>Prix (FCFA)</label>
                <input type="number" formControlName="prix" class="form-control" placeholder="Ex: 5000" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Véhicule</label>
                  <select formControlName="vehiculeId" class="form-control">
                    <option value="">Sélectionner...</option>
                    <option *ngFor="let v of vehicules()" [value]="v.id"
                      [disabled]="isVehiculeUnavailable(v, trajetForm.value.vehiculeId)">{{ formatVehiculeOption(v) }}</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Chauffeur</label>
                  <select formControlName="chauffeurId" class="form-control">
                    <option value="">Sélectionner...</option>
                    <option *ngFor="let c of chauffeurs()" [value]="c.id"
                      [disabled]="isChauffeurUnavailable(c, trajetForm.value.chauffeurId)">{{ formatChauffeurOption(c) }}</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of trajetRows.controls; let i = index" [formGroup]="row">
                <div class="batch-row-header">
                  <span class="batch-row-title">Trajet {{ i + 1 }}</span>
                  <button type="button" class="row-remove" *ngIf="trajetRows.length > 1" (click)="removeRow(i)" title="Supprimer ce trajet" aria-label="Supprimer ce trajet"><span class="material-icons">delete_outline</span></button>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Gare de départ</label>
                    <select formControlName="gareDepartId" class="form-control">
                      <option value="">Sélectionner...</option>
                      <option *ngFor="let g of gares()" [value]="g.id">{{ g.nom }} ({{ g.ville }})</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>Gare d'arrivée</label>
                    <select formControlName="gareArriveeId" class="form-control">
                      <option value="">Sélectionner...</option>
                      <option *ngFor="let g of gares()" [value]="g.id">{{ g.nom }} ({{ g.ville }})</option>
                    </select>
                  </div>
                </div>
                <div class="form-group">
                  <label>Date et heure de départ</label>
                  <input type="datetime-local" formControlName="dateDepart" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Durée estimée (heures)</label>
                  <input type="number" min="0.5" step="0.5" formControlName="dureeHeures" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Prix (FCFA)</label>
                  <input type="number" formControlName="prix" class="form-control" placeholder="Ex: 5000" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Véhicule</label>
                    <select formControlName="vehiculeId" class="form-control">
                      <option value="">Sélectionner...</option>
                      <option *ngFor="let v of vehicules()" [value]="v.id"
                        [disabled]="isVehiculeUnavailable(v, row.get('vehiculeId')?.value, i)">{{ formatVehiculeOption(v) }}</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label>Chauffeur</label>
                    <select formControlName="chauffeurId" class="form-control">
                      <option value="">Sélectionner...</option>
                      <option *ngFor="let c of chauffeurs()" [value]="c.id"
                        [disabled]="isChauffeurUnavailable(c, row.get('chauffeurId')?.value, i)">{{ formatChauffeurOption(c) }}</option>
                    </select>
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-outline add-row-btn" (click)="addRow()">+ Ajouter un autre trajet</button>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving()">
                <span *ngIf="saving()" class="mini-spinner"></span>
                {{ editId ? 'Modifier' : (trajetRows.length > 1 ? 'Créer ' + trajetRows.length + ' trajets' : 'Créer') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .header-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; }
    .search-bar { margin-bottom: 20px; }
    .search-bar .form-control { max-width: 400px; padding: 12px 18px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-card, #fff); color: var(--text-primary); font-size: 14px; outline: none; width: 100%; }
    .search-bar .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .table-card { padding: 0; overflow: hidden; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-secondary, #f8f8f8); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: var(--primary-light); }
    .actions-cell { white-space: nowrap; }
    .action-pair { display: inline-flex; align-items: center; gap: 4px; vertical-align: middle; }
    .btn-leading-icon { font-size: 20px; vertical-align: middle; margin-right: 4px; }
    .btn-places { border: 1px solid var(--primary, #1a73e8); background: transparent; color: var(--primary, #1a73e8); border-radius: 8px; padding: 7px 10px; cursor: pointer; font-size: 12px; font-weight: 700; margin-left: 16px; }
    .btn-places:hover { background: rgba(26,115,232,0.08); }
    .trip-dialog { max-width: 720px; animation: dialog-rise 0.22s ease-out; border: 1px solid var(--border-light); box-shadow: 0 28px 80px rgba(15,23,42,0.28); }
    @keyframes dialog-rise { from { opacity: 0; transform: translateY(12px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
    .dialog-body { padding: 24px 28px 28px; }
    .detail-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 22px; color: var(--text-secondary); }
    .detail-heading strong { color: var(--text-primary); font-size: 18px; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .detail-grid > div { display: flex; flex-direction: column; gap: 5px; padding: 14px; border: 1px solid var(--border-light, #e8eaed); border-radius: 10px; background: var(--bg-elevated, #f8f8f8); }
    .detail-grid span { color: var(--text-secondary); font-size: 12px; }
    .detail-grid strong { color: var(--text-primary); font-size: 14px; }
    .btn-icon { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; min-width: 36px; min-height: 36px; padding: 0; background: transparent; border: none; cursor: pointer; border-radius: 8px; color: var(--text-secondary); line-height: 1; transition: background 0.2s; }
    .btn-icon .material-icons { font-size: 20px; color: var(--text-secondary); }
    .btn-icon:hover { background: var(--primary-light); }
    .btn-icon.icon-edit .material-icons { color: var(--primary); }
    .btn-icon.icon-delete .material-icons { color: var(--danger); }
    .btn-icon.icon-delete:hover { background: var(--danger-light); }
    .batch-row-header { display: flex; align-items: center; justify-content: space-between; margin: 8px 0 12px; }
    .batch-row-title { font-size: 15px; font-weight: 700; }
    .row-remove { display: inline-flex; padding: 5px; border: 0; border-radius: 8px; background: none; cursor: pointer; }
    .row-remove .material-icons { font-size: 18px; color: var(--danger); }
    .row-remove:hover { background: var(--danger-light); }
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: var(--primary); }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-secondary { background: var(--bg-primary); color: var(--text-muted); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px 18px; border-top: 1px solid var(--border-light); }
    .btn-page { display: inline-flex; align-items: center; gap: 2px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-page .material-icons { font-size: 18px; }
    .btn-page:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
    .btn-page:disabled { opacity: 0.45; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    .reservation-driver { display: flex; align-items: center; gap: 8px; margin-bottom: 20px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; color: var(--text-secondary); font-size: 13px; }
    .reservation-driver strong { color: var(--text-primary); }
    .places-summary { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 8px; color: var(--text-secondary); font-size: 12px; }
    .place-legend { display: inline-flex; align-items: center; gap: 5px; }
    .place-legend i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
    .seat-free { background: var(--success-light); border: 1px solid var(--success); }
    .seat-reserved { background: var(--danger); }
    .seat-pending { background: var(--warning); }
    .places-list { display: flex; flex-wrap: wrap; gap: 6px; }
    .seat-number { position: relative; min-width: 42px; height: 36px; padding: 0 8px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--success); border-radius: 11px 11px 7px 7px; background: var(--success-light); color: var(--success-text); font-size: 12px; font-weight: 700; box-shadow: inset 0 -5px 0 rgba(0,0,0,0.12), 0 2px 4px rgba(0,0,0,0.08); }
    .seat-number::before { content: ''; position: absolute; top: 4px; left: 6px; right: 6px; height: 6px; border-radius: 5px; background: rgba(255,255,255,0.16); pointer-events: none; }
    .seat-number::after { content: ''; position: absolute; left: 6px; right: 6px; bottom: 4px; height: 3px; border-radius: 3px; background: rgba(0,0,0,0.14); pointer-events: none; }
    .seat-number.reserved { background: var(--danger); border-color: var(--danger); color: #fff; box-shadow: inset 0 -5px 0 rgba(160,0,0,0.2), 0 2px 4px rgba(0,0,0,0.12); }
    .seat-number.reserved::after { background: rgba(120,0,0,0.2); }
    .seat-number.pending { background: var(--warning); border-color: var(--warning); color: #1a1a2e; box-shadow: inset 0 -5px 0 rgba(120,70,0,0.2), 0 2px 4px rgba(0,0,0,0.12); }
    .empty-places { color: var(--text-muted); font-size: 12px; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1500; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 600px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 24px 28px; border-bottom: 1px solid var(--border-light, #e8eaed); }
    .modal-header h3 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text-primary); }
    .btn-close { background: none; border: none; font-size: 20px; cursor: pointer; color: var(--text-muted); padding: 4px 8px; border-radius: 8px; }
    .btn-close:hover { background: var(--bg-body, #f0f0f0); }
    .modal-form { padding: 24px 28px; display: flex; flex-direction: column; gap: 16px; }
    .save-error { padding: 12px 14px; border: 1px solid #d93025; border-radius: 8px; background: rgba(217,48,37,0.08); color: #b3261e; font-size: 13px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-elevated, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row, .detail-grid { grid-template-columns: 1fr; } .dialog-body { padding: 20px; } }
  `],
})
export class GestionTrajetsComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // Champ de recherche du haut de la page.
  searchCtrl = this.fb.control('');
  // signal() : variable « réactive » ; quand on change sa valeur avec .set(), Angular met l'écran à jour tout seul.
  // trajets = tous les trajets reçus ; gares / vehicules / chauffeurs = contenu des listes déroulantes.
  trajets = signal<Trajet[]>([]);
  gares = signal<Gare[]>([]);
  vehicules = signal<Vehicule[]>([]);
  chauffeurs = signal<Chauffeur[]>([]);
  // showModal : la fenêtre du formulaire est-elle ouverte ? editId : id du trajet modifié (null = création).
  showModal = false;
  editId: number | null = null;
  // saving : enregistrement en cours (bouton désactivé) ; saveError : message d'erreur affiché en haut du formulaire.
  saving = signal(false);
  saveError = signal('');
  // Trajet affiché dans la fenêtre « Détails » ou dans la fenêtre « Réservations » (null = fenêtre fermée).
  selectedDetails: Trajet | null = null;
  selectedReservations: Trajet | null = null;

  /*
   * FormGroup : un formulaire « réactif » décrit en TypeScript, champ par champ.
   * Validators : les règles de saisie vérifiées dans le navigateur (required = obligatoire,
   * min(1) = au moins 1). Le prix doit être au moins 1 FCFA, la durée au moins 0,5 heure.
   * Ce formulaire sert pour la MODIFICATION d'un trajet existant.
   * La durée est saisie en heures (dureeHeures) puis convertie en minutes avant l'envoi (voir toApiPayload).
   */
  trajetForm = this.fb.group({
    gareDepartId: ['', Validators.required],
    gareArriveeId: ['', Validators.required],
    dateDepart: ['', Validators.required],
    prix: [0, [Validators.required, Validators.min(1)]],
    dureeHeures: [4, [Validators.required, Validators.min(0.5)]],
    vehiculeId: ['', Validators.required],
    chauffeurId: ['', Validators.required],
  });

  // FormArray : une liste de formulaires. Pour la CRÉATION, chaque élément est un trajet à créer
  // (bouton « + Ajouter un autre trajet »). Au départ il y a une seule ligne.
  trajetRows = this.fb.array([this.createRow()]);

  // Liste après recherche et tri (c'est elle qu'on pagine).
  filtered = signal<Trajet[]>([]);

  // Pagination dans le navigateur : 10 trajets par page. computed() recalcule tout seul quand filtered ou page change.
  readonly pageSize = 10;
  page = signal(1);
  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  pageItems = computed(() => this.filtered().slice((this.currentPage() - 1) * this.pageSize, this.currentPage() * this.pageSize));

  // Clic sur Précédent / Suivant : change de page en restant entre 1 et le nombre de pages.
  goToPage(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  /*
   * ngOnInit : méthode appelée automatiquement par Angular une fois, à l'ouverture de l'écran.
   * On charge les trajets et les listes (gares, véhicules, chauffeurs).
   * valueChanges est un Observable (un flux de valeurs) : à chaque frappe dans la recherche,
   * subscribe() exécute notre code → retour à la page 1 et nouveau filtrage.
   */
  ngOnInit(): void {
    this.loadTrajets();
    this.loadResources();
    this.searchCtrl.valueChanges.subscribe(() => { this.page.set(1); this.applyFilter(); });
  }

  /*
   * Charge les 3 listes du formulaire : GET /api/gares, GET /api/compagnie/vehicules, GET /api/compagnie/chauffeurs.
   * Appelée au chargement, à chaque ouverture du formulaire et après chaque enregistrement,
   * pour que la disponibilité des véhicules et chauffeurs soit à jour. Les erreurs sont ignorées (listes vides).
   */
  private loadResources(): void {
    this.api.get<Gare[]>('/gares').subscribe({ next: (d) => this.gares.set(d || []), error: () => {} });
    this.api.get<Vehicule[]>('/compagnie/vehicules').subscribe({ next: (d) => this.vehicules.set(d || []), error: () => {} });
    this.api.get<Chauffeur[]>('/compagnie/chauffeurs').subscribe({ next: (d) => this.chauffeurs.set(d || []), error: () => {} });
  }

  // Charge les trajets de la compagnie (GET /api/compagnie/trajets), puis applique la recherche.
  // En cas d'erreur, notification « Erreur de chargement ».
  private loadTrajets(): void {
    this.api.get<Trajet[]>('/compagnie/trajets').subscribe({
      next: (d) => { this.trajets.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  /*
   * Filtre les trajets selon le texte recherché (dans le code, la ville de départ ou d'arrivée),
   * puis les trie : d'abord par statut (Planifié, En cours, Terminé, Annulé), puis par date de départ
   * (le plus proche en premier). Ex. taper « thiès » garde tous les trajets qui partent de / vont à Thiès.
   */
  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    const statutOrder: Record<string, number> = { PLANIFIE: 0, EN_COURS: 1, TERMINE: 2, ANNULE: 3 };
    const filtered = this.trajets().filter(t =>
      t.code.toLowerCase().includes(q) ||
      (t.gareDepart?.ville || t.villeDepart || '').toLowerCase().includes(q) ||
      (t.gareArrivee?.ville || t.villeArrivee || '').toLowerCase().includes(q)
    );
    filtered.sort((a, b) => {
      const statusDifference = (statutOrder[a.statut] ?? 9) - (statutOrder[b.statut] ?? 9);
      if (statusDifference !== 0) return statusDifference;
      return new Date(a.dateDepart).getTime() - new Date(b.dateDepart).getTime();
    });
    this.filtered.set(filtered);
  }

  // Clic sur l'œil : ouvre la fenêtre « Détails du trajet » (aucune requête, on a déjà les données).
  openDetails(trajet: Trajet): void {
    this.selectedReservations = null;
    this.selectedDetails = trajet;
  }

  /*
   * Clic sur l'icône siège : ouvre la fenêtre « Réservations du trajet » et demande les places
   * au serveur (GET /api/trajets/{id}/places). Chaque place a un statut : LIBRE, RESERVEE
   * (réservée mais pas encore payée) ou OCCUPEE (payée).
   * Si le serveur n'envoie pas le champ « reservee », on le déduit du statut.
   * On vérifie que la fenêtre affiche toujours le même trajet avant de mettre à jour
   * (au cas où l'utilisateur aurait ouvert un autre trajet entre-temps).
   * En cas d'erreur : notification « Impossible de charger les places du trajet ».
   */
  openReservations(trajet: Trajet): void {
    this.selectedDetails = null;
    this.selectedReservations = { ...trajet, places: [] };
    this.api.get<Trajet['places']>(`/trajets/${trajet.id}/places`).subscribe({
      next: (places) => {
        if (this.selectedReservations?.id === trajet.id) {
          this.selectedReservations = {
            ...trajet,
            places: (places || []).map((place: any) => ({
              ...place,
              reservee: place.reservee ?? (place.statut === 'RESERVEE' || place.statut === 'OCCUPEE'),
            })),
          };
        }
      },
      error: () => {
        if (this.selectedReservations?.id === trajet.id) this.selectedReservations = trajet;
        this.notify.error('Impossible de charger les places du trajet');
      },
    });
  }

  // Ferme la fenêtre Détails ou Réservations (clic sur la croix ou à côté de la fenêtre).
  closeTripDialog(): void {
    this.selectedDetails = null;
    this.selectedReservations = null;
  }

  // Texte d'un véhicule dans la liste déroulante, ex. « DK-1234-A — Mercedes — Sprinter — 30 places — Disponible ».
  formatVehiculeOption(vehicule: Vehicule): string {
    const details = [vehicule.immatriculation, vehicule.marque, vehicule.modele, vehicule.type]
      .filter((value) => !!value?.trim());
    details.push(`${vehicule.nbPlaces} places`, vehicule.statutDisponibilite || 'Disponible');
    return details.join(' — ');
  }

  // Texte du véhicule dans la fenêtre Détails (« Non affecté » s'il n'y en a pas).
  formatVehicule(vehicule?: Trajet['vehicule']): string {
    if (!vehicule) return 'Non affecté';
    return [vehicule.immatriculation, vehicule.marque, vehicule.modele, `${vehicule.nbPlaces} places`]
      .filter((value) => !!value?.toString().trim()).join(' — ');
  }

  // Texte d'un chauffeur dans la liste déroulante, ex. « Moussa Ndiaye — Pikine — Disponible ».
  formatChauffeurOption(chauffeur: Chauffeur): string {
    const details = [`${chauffeur.prenom} ${chauffeur.nom}`];
    if (chauffeur.adresse?.trim()) details.push(chauffeur.adresse.trim());
    details.push(chauffeur.statutDisponibilite || (chauffeur.disponible ? 'Disponible' : 'Indisponible'));
    return details.join(' — ');
  }

  /*
   * Dit si un véhicule doit être grisé (non sélectionnable) dans la liste déroulante.
   * Grisé si : le serveur l'indique comme non disponible, OU s'il est déjà choisi dans une autre ligne
   * du formulaire de création (on ne peut pas mettre le même bus sur deux nouveaux trajets).
   * Exception : en modification, le véhicule déjà affecté à ce trajet reste sélectionnable.
   * C'est une aide visuelle : le serveur refait de toute façon la vérification (verifierDisponibilite).
   * La méthode suivante fait exactement la même chose pour les chauffeurs.
   */
  isVehiculeUnavailable(vehicule: Vehicule, selectedId: unknown, rowIndex?: number): boolean {
    if (this.editId && Number(selectedId) === vehicule.id) return false;
    const usedInAnotherRow = rowIndex !== undefined && this.trajetRows.controls.some((row, index) =>
      index !== rowIndex && Number(row.get('vehiculeId')?.value) === vehicule.id);
    return !vehicule.disponible || usedInAnotherRow;
  }

  isChauffeurUnavailable(chauffeur: Chauffeur, selectedId: unknown, rowIndex?: number): boolean {
    if (this.editId && Number(selectedId) === chauffeur.id) return false;
    const usedInAnotherRow = rowIndex !== undefined && this.trajetRows.controls.some((row, index) =>
      index !== rowIndex && Number(row.get('chauffeurId')?.value) === chauffeur.id);
    return !chauffeur.disponible || usedInAnotherRow;
  }

  /*
   * Ouvre la fenêtre du formulaire. Appelée par « Ajouter un trajet » (sans paramètre)
   * ou par le crayon « Modifier » (avec le trajet t).
   * - On recharge d'abord gares / véhicules / chauffeurs pour avoir les disponibilités à jour.
   * - Modification : on pré-remplit trajetForm (patchValue) avec les valeurs du trajet ;
   *   la durée reçue en minutes est convertie en heures (ex. 240 min → 4 h).
   * - Création : on repart d'une seule ligne vide.
   */
  openModal(t?: Trajet): void {
    this.loadResources();
    this.editId = t?.id || null;
    this.saveError.set('');
    if (t) {
      this.trajetForm.patchValue({
        gareDepartId: t.gareDepart?.id ? String(t.gareDepart.id) : '',
        gareArriveeId: t.gareArrivee?.id ? String(t.gareArrivee.id) : '',
        dateDepart: this.formatDatetimeLocal(t.dateDepart),
        prix: t.prix,
        dureeHeures: t.dureeEstimee ? t.dureeEstimee / 60 : 4,
        vehiculeId: t.vehicule?.id ? String(t.vehicule.id) : '',
        chauffeurId: t.chauffeur?.id ? String(t.chauffeur.id) : '',
      });
    } else {
      this.trajetRows = this.fb.array([this.createRow()]);
    }
    this.showModal = true;
  }

  // Fabrique une ligne vide du formulaire de création, avec les mêmes champs et règles que trajetForm
  // (durée proposée par défaut : 4 heures).
  private createRow(): FormGroup {
    return this.fb.group({
      gareDepartId: ['', Validators.required],
      gareArriveeId: ['', Validators.required],
      dateDepart: ['', Validators.required],
      prix: [0, [Validators.required, Validators.min(1)]],
      dureeHeures: [4, [Validators.required, Validators.min(0.5)]],
      vehiculeId: ['', Validators.required],
      chauffeurId: ['', Validators.required],
    });
  }

  // Boutons « + Ajouter un autre trajet » et corbeille d'une ligne : ajoutent / retirent une ligne de création.
  addRow(): void { this.trajetRows.push(this.createRow()); }

  removeRow(index: number): void { this.trajetRows.removeAt(index); }

  // Convertit la date du serveur au format attendu par le champ <input type="datetime-local">
  // (« 2025-06-14T08:00 »), en tenant compte du fuseau horaire du navigateur.
  private formatDatetimeLocal(dt: string): string {
    if (!dt) return '';
    const d = new Date(dt);
    const offset = d.getTimezoneOffset() * 60000;
    const local = new Date(d.getTime() - offset);
    return local.toISOString().slice(0, 16);
  }

  // Ferme la fenêtre du formulaire (bouton Annuler, croix, clic à côté ou après un enregistrement réussi).
  closeModal(): void { this.showModal = false; this.editId = null; }

  /*
   * Appelée quand on valide le formulaire (bouton « Créer » / « Modifier »).
   * 1. MODIFICATION (editId rempli) :
   *    - si le formulaire est invalide (champ vide, prix à 0...), on affiche un message et on n'envoie rien ;
   *    - sinon PUT /api/compagnie/trajets/{id}. Succès : on ferme, on recharge la liste, notification « Trajet modifié ».
   *      Erreur : on affiche le message du serveur, par ex. « Ce trajet possède déjà des réservations
   *      et ne peut plus être modifié » ou « Ce véhicule est déjà affecté à un trajet non terminé ».
   * 2. CRÉATION (une ou plusieurs lignes) :
   *    - vérification des lignes, puis UNE requête POST /api/compagnie/trajets PAR ligne ;
   *    - on compte les réussites (done) et les échecs (errors) ; quand toutes les réponses sont arrivées
   *      (done + errors.length === nombre de lignes), on appelle finishBatch pour faire le bilan.
   *    Le serveur peut refuser une ligne (ex. « Le permis de ce chauffeur est expiré ») et accepter les autres.
   */
  saveTrajet(): void {
    this.saveError.set('');
    if (this.editId) {
      if (this.trajetForm.invalid) {
        this.trajetForm.markAllAsTouched();
        this.saveError.set('Veuillez remplir tous les champs obligatoires et saisir un prix supérieur à zéro.');
        return;
      }
      this.saving.set(true);
      this.api.put(`/compagnie/trajets/${this.editId}`, this.toApiPayload(this.trajetForm.value)).subscribe({
        next: () => { this.saving.set(false); this.closeModal(); this.loadTrajets(); this.loadResources(); this.notify.success('Trajet modifié'); },
        error: (error) => {
          this.saving.set(false);
          const message = this.getErrorMessage(error);
          this.saveError.set(message);
          this.notify.error(message);
        },
      });
      return;
    }

    if (this.trajetRows.invalid) {
      this.trajetRows.markAllAsTouched();
      this.saveError.set('Veuillez remplir les gares, la date et le véhicule, et saisir un prix supérieur à zéro.');
      return;
    }

    this.saving.set(true);
    const items = this.trajetRows.controls.map((c) => this.toApiPayload(c.value));
    let done = 0;
    const errors: string[] = [];
    items.forEach((item) => {
      this.api.post('/compagnie/trajets', item).subscribe({
        next: () => { done += 1; if (done + errors.length === items.length) this.finishBatch(items.length, errors); },
        error: (error) => {
          errors.push(this.getErrorMessage(error));
          if (done + errors.length === items.length) this.finishBatch(items.length, errors);
        },
      });
    });
  }

  // Prépare les données envoyées au serveur : on retire dureeHeures et on envoie dureeEstimee en minutes
  // (ex. 4,5 h → 270 min). Les autres champs (gares, date, prix, véhicule, chauffeur) sont envoyés tels quels.
  private toApiPayload(value: any): any {
    const { dureeHeures, ...trajet } = value;
    return { ...trajet, dureeEstimee: Math.round(Number(dureeHeures) * 60) };
  }

  /*
   * Bilan de la création en lot, une fois toutes les réponses reçues : on recharge les listes.
   * Tout a marché → on ferme la fenêtre et on affiche « 3 trajet(s) créé(s) avec succès ».
   * Sinon → la fenêtre reste ouverte avec par ex. « 2 trajet(s) créé(s), 1 échec(s). » + le premier message d'erreur.
   */
  private finishBatch(total: number, errors: string[]): void {
    this.saving.set(false);
    this.loadTrajets();
    this.loadResources();
    const success = total - errors.length;
    if (errors.length === 0) {
      this.closeModal();
      this.notify.success(`${success} trajet(s) créé(s) avec succès`);
    } else {
      const message = `${success} trajet(s) créé(s), ${errors.length} échec(s). ${errors[0]}`;
      this.saveError.set(message);
      this.notify.error(message);
    }
  }

  // Récupère le message d'erreur envoyé par le serveur (champ message, ou détails de validation),
  // sinon un message générique.
  private getErrorMessage(error: any): string {
    const body = error?.error;
    if (body?.message) return body.message;
    if (body?.details && typeof body.details === 'object') {
      return Object.values(body.details).join(' ');
    }
    return body?.error || 'Erreur lors de la création du trajet. Vérifiez les informations saisies et réessayez.';
  }

  // Clic sur la corbeille : demande confirmation (fenêtre confirm du navigateur),
  // puis DELETE /api/compagnie/trajets/{id}. Le serveur vérifie que le trajet appartient bien à la compagnie.
  // Succès : liste rechargée + « Trajet supprimé » ; échec : « Erreur de suppression ».
  deleteTrajet(id: number): void {
    if (!confirm('Supprimer ce trajet ?')) return;
    this.api.delete(`/compagnie/trajets/${id}`).subscribe({
      next: () => { this.loadTrajets(); this.notify.success('Trajet supprimé'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }

  // Couleur du badge de statut (bleu = Planifié, vert = En cours, gris sinon), puis texte lisible du statut.
  getStatutClass(s: string): string {
    if (s === 'PLANIFIE') return 'badge-info';
    if (s === 'EN_COURS') return 'badge-success';
    return 'badge-secondary';
  }

  getStatutLabel(s: string): string {
    const m: Record<string, string> = { PLANIFIE: 'Planifié', EN_COURS: 'En cours', TERMINE: 'Terminé' };
    return m[s] || s;
  }
}