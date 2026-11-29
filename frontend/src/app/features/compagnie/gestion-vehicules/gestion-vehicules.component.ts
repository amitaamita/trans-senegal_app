import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';
import {
  MARQUES_VEHICULES,
  findMatchingMarque,
  findMatchingModele,
  getRecommendedSpecs
} from '../../../core/constants/vehicule-data';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est l'écran « Gestion des véhicules » de la compagnie, à l'adresse /compagnie/vehicules (rôle COMPAGNIE).
 * La compagnie y voit sa flotte sous forme de cartes (immatriculation, marque, modèle, places, année,
 * chauffeur actuellement affecté), peut chercher un véhicule, en ajouter un ou plusieurs d'un coup,
 * en modifier un ou en supprimer un.
 * Exemple : la compagnie ajoute le bus DK-1234-A, marque Mercedes, 30 places, type Bus, année 2020.
 * APPELLE LE SERVEUR :
 *   GET    /api/compagnie/vehicules        → la liste des véhicules de la compagnie
 *   POST   /api/compagnie/vehicules        → créer un véhicule (une requête par véhicule)
 *   PUT    /api/compagnie/vehicules/{id}   → modifier un véhicule
 *   DELETE /api/compagnie/vehicules/{id}   → supprimer un véhicule
 * DANS LE PARCOURS : c'est l'une des premières choses que fait la compagnie, car il faut un véhicule
 * pour créer un trajet (le nombre de places du trajet vient du véhicule).
 * Le serveur a le dernier mot : il refuse une immatriculation vide ou déjà utilisée, et refuse de supprimer
 * un véhicule affecté à un ou plusieurs trajets.
 * Les listes de marques et de modèles viennent du fichier core/constants/vehicule-data
 * (MARQUES_VEHICULES) ; il propose aussi un nombre de places et un type conseillés pour chaque modèle.
 */

// Forme d'un véhicule reçu du serveur (chauffeur = celui du trajet auquel le véhicule est affecté, s'il y en a un).
interface Vehicule {
  id: number; immatriculation: string; marque: string; modele: string;
  nbPlaces: number; type: string; annee: number;
  chauffeur?: { prenom: string; nom: string; telephone?: string; adresse?: string; trajetCode?: string; };
}

/*
 * @Component : déclare un « composant » Angular, c'est-à-dire un morceau d'écran qui regroupe
 * un gabarit HTML (ce qu'on voit), des styles et une classe TypeScript (la logique).
 */
@Component({
  selector: 'app-gestion-vehicules',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // Gabarit HTML inline : la recherche, la grille de cartes véhicules (boutons Modifier / Supprimer)
  // et la fenêtre du formulaire. En modification, un seul formulaire (form) ; en création, une ou
  // plusieurs lignes (rows). Pour la marque et le modèle, on choisit dans une liste ou « Autre… »,
  // ce qui fait apparaître un champ texte libre (marqueCustom / modeleCustom).
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">directions_bus</span>Gestion des véhicules</h1>
          <p class="page-subtitle">Gérez votre flotte de véhicules</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openModal()">
            <span class="material-icons btn-leading-icon">add</span> Ajouter un véhicule
          </button>
        </div>
      </div>

      <div class="search-bar">
        <input type="search" class="form-control" placeholder="Rechercher par immatriculation, marque ou modèle..."
          aria-label="Rechercher un véhicule" [formControl]="searchCtrl" />
      </div>

      <div class="vehicle-grid">
        <div class="card vehicle-card"
          *ngFor="let v of filteredVehicules(); let i = index"
          [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'"
          style="opacity:0"
        >
          <div class="vehicle-header">
            <div class="vehicle-icon"><span class="material-icons">directions_bus</span></div>
            <span class="badge" [ngClass]="getTypeClass(v.type)">{{ getTypeLabel(v.type) }}</span>
          </div>
          <div class="vehicle-immat">{{ v.immatriculation }}</div>
          <div class="vehicle-model">{{ v.marque }} {{ v.modele }}</div>
          <div class="vehicle-details">
            <span><span class="material-icons">event_seat</span>{{ v.nbPlaces }} places</span>
            <span><span class="material-icons">calendar_today</span>{{ v.annee }}</span>
          </div>
          <div class="vehicle-driver" *ngIf="v.chauffeur; else noDriver">
            <strong><span class="material-icons">badge</span>{{ v.chauffeur.prenom }} {{ v.chauffeur.nom }}</strong>
            <small *ngIf="v.chauffeur.trajetCode">Trajet : {{ v.chauffeur.trajetCode }}</small>
          </div>
          <ng-template #noDriver><div class="vehicle-driver empty-driver">Aucun chauffeur affecté</div></ng-template>
          <div class="vehicle-actions">
            <button class="btn btn-sm btn-outline" (click)="openModal(v)" title="Modifier le véhicule" [attr.aria-label]="'Modifier le véhicule ' + v.immatriculation"><span class="material-icons btn-leading-icon">edit</span>Modifier</button>
            <button class="btn btn-sm btn-danger btn-square" (click)="deleteVehicule(v.id)" title="Supprimer le véhicule" [attr.aria-label]="'Supprimer le véhicule ' + v.immatriculation"><span class="material-icons">delete</span></button>
          </div>
        </div>

        <div class="empty-grid" *ngIf="!loading() && filteredVehicules().length === 0">
          <span class="material-icons empty-grid-icon">directions_bus</span>
          <h3>{{ searchCtrl.value ? 'Aucun résultat' : 'Aucun véhicule' }}</h3>
          <p *ngIf="!searchCtrl.value">Commencez par ajouter un véhicule</p>
        </div>
      </div>

      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le véhicule' : 'Nouveau véhicule' }}</h3>
            <button class="btn-close" (click)="closeModal()" aria-label="Fermer">✕</button>
          </div>
          <form (submit)="$event.preventDefault(); save()" class="modal-form">
            <!-- Mode édition (un seul véhicule) -->
            <div [formGroup]="form" *ngIf="editId">
              <div class="form-group">
                <label>Immatriculation <span class="required-star">*</span></label>
                <input type="text" formControlName="immatriculation" class="form-control" placeholder="DK-1234-A" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Marque <span class="required-star">*</span></label>
                  <select formControlName="marqueSelect" class="form-control" (change)="onMarqueChange(form)">
                    <option value="" disabled>-- Sélectionner une marque --</option>
                    <option *ngFor="let m of marquesList" [value]="m.nom">{{ m.nom }}</option>
                    <option value="AUTRE">Autre marque…</option>
                  </select>
                  <input
                    *ngIf="form.get('marqueSelect')?.value === 'AUTRE'"
                    type="text"
                    formControlName="marqueCustom"
                    class="form-control custom-input"
                    placeholder="Préciser la marque (ex: Scania, Iveco...)"
                  />
                </div>
                <div class="form-group">
                  <label>Modèle <span class="required-star">*</span></label>
                  <ng-container *ngIf="form.get('marqueSelect')?.value !== 'AUTRE'">
                    <select
                      formControlName="modeleSelect"
                      class="form-control"
                      [disabled]="!form.get('marqueSelect')?.value"
                      (change)="onModeleChange(form)"
                    >
                      <option value="" disabled>-- Sélectionner un modèle --</option>
                      <option *ngFor="let mod of getModelesForMarque(form.get('marqueSelect')?.value)" [value]="mod">{{ mod }}</option>
                      <option value="AUTRE">Autre modèle…</option>
                    </select>
                    <input
                      *ngIf="form.get('modeleSelect')?.value === 'AUTRE'"
                      type="text"
                      formControlName="modeleCustom"
                      class="form-control custom-input"
                      placeholder="Préciser le modèle..."
                    />
                  </ng-container>
                  <ng-container *ngIf="form.get('marqueSelect')?.value === 'AUTRE'">
                    <input
                      type="text"
                      formControlName="modeleCustom"
                      class="form-control"
                      placeholder="Préciser le modèle..."
                    />
                  </ng-container>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Nombre de places <span class="required-star">*</span></label>
                  <input type="number" formControlName="nbPlaces" class="form-control" min="1" />
                </div>
                <div class="form-group">
                  <label>Année</label>
                  <input type="number" formControlName="annee" class="form-control" />
                </div>
              </div>
              <div class="form-group">
                <label>Type <span class="required-star">*</span></label>
                <select formControlName="type" class="form-control">
                  <option value="BUS">Bus</option>
                  <option value="MINIBUS">Minibus</option>
                  <option value="CAR">Car</option>
                </select>
              </div>
            </div>

            <!-- Mode création (un ou plusieurs véhicules) -->
            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of rows.controls; let i = index" [formGroup]="asFormGroup(row)">
                <div class="batch-row-header">
                  <span class="batch-row-title">Véhicule {{ i + 1 }}</span>
                  <button type="button" class="btn-icon btn-danger" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne" aria-label="Supprimer cette ligne"><span class="material-icons">delete</span></button>
                </div>
                <div class="form-group">
                  <label>Immatriculation <span class="required-star">*</span></label>
                  <input type="text" formControlName="immatriculation" class="form-control" placeholder="DK-1234-A" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Marque <span class="required-star">*</span></label>
                    <select formControlName="marqueSelect" class="form-control" (change)="onMarqueChange(asFormGroup(row))">
                      <option value="" disabled>-- Sélectionner une marque --</option>
                      <option *ngFor="let m of marquesList" [value]="m.nom">{{ m.nom }}</option>
                      <option value="AUTRE">Autre marque…</option>
                    </select>
                    <input
                      *ngIf="row.get('marqueSelect')?.value === 'AUTRE'"
                      type="text"
                      formControlName="marqueCustom"
                      class="form-control custom-input"
                      placeholder="Préciser la marque (ex: Scania, Iveco...)"
                    />
                  </div>
                  <div class="form-group">
                    <label>Modèle <span class="required-star">*</span></label>
                    <ng-container *ngIf="row.get('marqueSelect')?.value !== 'AUTRE'">
                      <select
                        formControlName="modeleSelect"
                        class="form-control"
                        [disabled]="!row.get('marqueSelect')?.value"
                        (change)="onModeleChange(asFormGroup(row))"
                      >
                        <option value="" disabled>-- Sélectionner un modèle --</option>
                        <option *ngFor="let mod of getModelesForMarque(row.get('marqueSelect')?.value)" [value]="mod">{{ mod }}</option>
                        <option value="AUTRE">Autre modèle…</option>
                      </select>
                      <input
                        *ngIf="row.get('modeleSelect')?.value === 'AUTRE'"
                        type="text"
                        formControlName="modeleCustom"
                        class="form-control custom-input"
                        placeholder="Préciser le modèle..."
                      />
                    </ng-container>
                    <ng-container *ngIf="row.get('marqueSelect')?.value === 'AUTRE'">
                      <input
                        type="text"
                        formControlName="modeleCustom"
                        class="form-control"
                        placeholder="Préciser le modèle..."
                      />
                    </ng-container>
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Nombre de places <span class="required-star">*</span></label>
                    <input type="number" formControlName="nbPlaces" class="form-control" min="1" />
                  </div>
                  <div class="form-group">
                    <label>Année</label>
                    <input type="number" formControlName="annee" class="form-control" />
                  </div>
                </div>
                <div class="form-group">
                  <label>Type <span class="required-star">*</span></label>
                  <select formControlName="type" class="form-control">
                    <option value="BUS">Bus</option>
                    <option value="MINIBUS">Minibus</option>
                    <option value="CAR">Car</option>
                  </select>
                </div>
              </div>
              <button type="button" class="btn btn-outline add-row-btn" (click)="addRow()">+ Ajouter un autre véhicule</button>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="button" class="btn btn-primary" (click)="save()" [disabled]="(editId ? !isGroupValid(form) : !isRowsValid()) || saving()">
                <span *ngIf="saving()" class="mini-spinner"></span>
                {{ editId ? 'Modifier' : (rows.length > 1 ? 'Créer ' + rows.length + ' véhicules' : 'Créer') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 28px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .header-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; }
    .search-bar { margin: 0 0 20px; }
    .search-bar .form-control { width: 100%; max-width: 460px; padding: 12px 16px; border-radius: 10px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-card, #fff); color: var(--text-primary); font-size: 14px; outline: none; }
    .search-bar .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .vehicle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
    .vehicle-card { padding: 16px 18px; transition: all 0.25s; }
    .vehicle-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .vehicle-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .vehicle-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: var(--primary-light); color: var(--primary); }
    .vehicle-icon .material-icons { font-size: 22px; }
    .vehicle-details > span { display: inline-flex; align-items: center; gap: 4px; }
    .vehicle-details .material-icons { font-size: 15px; color: var(--text-muted); }
    .vehicle-driver strong { display: inline-flex; align-items: center; gap: 4px; }
    .vehicle-driver strong .material-icons { font-size: 15px; color: var(--text-secondary); }
    .btn-leading-icon { font-size: 18px; vertical-align: middle; margin-right: 4px; }
    .vehicle-actions .btn { display: inline-flex; align-items: center; }
    .btn-square { padding: 8px 10px; }
    .btn-square .material-icons { font-size: 18px; }
    .btn-icon.btn-danger { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; min-width: 34px; min-height: 34px; padding: 0; border: none; border-radius: 8px; cursor: pointer; }
    .btn-icon.btn-danger .material-icons { font-size: 18px; color: #fff; }
    .empty-grid-icon { font-size: 48px; color: var(--text-muted); }
    .vehicle-immat { font-size: 18px; font-weight: 800; color: var(--text-primary); margin-bottom: 2px; }
    .vehicle-model { font-size: 13.5px; color: var(--text-secondary); margin-bottom: 8px; }
    .vehicle-details { display: flex; gap: 14px; font-size: 12.5px; color: var(--text-secondary); margin-bottom: 10px; }
    .vehicle-driver { display: flex; flex-direction: column; gap: 2px; min-height: 42px; justify-content: center; margin-bottom: 12px; padding: 6px 10px; border: 1px solid var(--border-light, #e8eaed); border-radius: 8px; color: var(--text-secondary); font-size: 11.5px; }
    .vehicle-driver strong { color: var(--text-primary); font-size: 12.5px; }
    .vehicle-driver small { color: var(--text-secondary); font-size: 11px; }
    .empty-driver { justify-content: center; color: var(--text-secondary); font-style: italic; }
    .vehicle-actions { display: flex; gap: 8px; }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: var(--primary); }
    .badge-warning { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .empty-grid { grid-column: 1 / -1; text-align: center; padding: 60px 20px; }
    .empty-grid h3 { color: var(--text-primary); margin: 10px 0 6px; }
    .empty-grid p { color: var(--text-muted); }
    .batch-rows { display: flex; flex-direction: column; gap: 18px; }
    .batch-row { border: 1.5px solid var(--border-light, #e8eaed); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .batch-row-header { display: flex; justify-content: space-between; align-items: center; }
    .batch-row-title { font-size: 13px; font-weight: 700; color: var(--text-secondary); }
    .add-row-btn { align-self: flex-start; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 24px 28px; border-bottom: 1px solid var(--border-light, #e8eaed); }
    .modal-header h3 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text-primary); }
    .btn-close { background: none; border: none; font-size: 20px; cursor: pointer; color: var(--text-muted); padding: 4px 8px; border-radius: 8px; }
    .btn-close:hover { background: var(--bg-body, #f0f0f0); }
    .modal-form { padding: 24px 28px; display: flex; flex-direction: column; gap: 16px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .required-star { color: #e53935; margin-left: 2px; }
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-elevated, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control option { background: var(--bg-card, #202b3c); color: var(--text-primary, #f1f5f9); }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .form-control:disabled { opacity: 0.6; cursor: not-allowed; }
    .custom-input { margin-top: 8px; border-left: 3px solid var(--primary, #1a73e8); }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .btn-sm { padding: 8px 14px; font-size: 13px; }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
export class GestionVehiculesComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // Liste des marques connues (chacune avec ses modèles), affichée dans la liste déroulante « Marque ».
  marquesList = MARQUES_VEHICULES;

  // signal() : variable « réactive » ; quand on change sa valeur avec .set(), Angular met l'écran à jour tout seul.
  // loading = chargement en cours ; saving = enregistrement en cours ; vehicules = la flotte reçue du serveur.
  loading = signal(true);
  saving = signal(false);
  vehicules = signal<Vehicule[]>([]);
  searchCtrl = this.fb.control('');
  showModal = false;
  editId: number | null = null;

  // FormGroup : un formulaire « réactif » décrit en TypeScript. « form » sert à la MODIFICATION d'un véhicule.
  // FormArray (rows) : une liste de formulaires, un par véhicule à CRÉER (bouton « + Ajouter un autre véhicule »).
  form: FormGroup = this.createVehicleGroup();
  rows = this.fb.array([this.createVehicleGroup()]);

  // ngOnInit : appelée automatiquement par Angular une fois, à l'ouverture de l'écran → on charge la flotte.
  ngOnInit(): void {
    this.reload();
  }

  // Petite aide pour le gabarit : indique à TypeScript qu'une ligne du FormArray est bien un FormGroup.
  asFormGroup(control: any): FormGroup {
    return control as FormGroup;
  }

  // Renvoie les modèles connus d'une marque, pour remplir la liste « Modèle » (vide si « Autre marque »).
  getModelesForMarque(marqueNom?: string | null): string[] {
    if (!marqueNom || marqueNom === 'AUTRE') return [];
    const found = this.marquesList.find(m => m.nom === marqueNom);
    return found ? found.modeles : [];
  }

  /*
   * Appelée quand on change la marque dans la liste déroulante.
   * - « Autre marque » : on vide les champs libres et on passe le modèle en « Autre » (saisie libre).
   * - Marque connue : si le modèle actuel n'appartient pas à cette marque, on choisit son premier modèle ;
   *   puis on propose automatiquement le nombre de places et le type conseillés (suggestSpecs).
   */
  onMarqueChange(group: FormGroup): void {
    const marque = group.get('marqueSelect')?.value;
    if (marque === 'AUTRE') {
      group.get('marqueCustom')?.setValue('');
      group.get('modeleSelect')?.setValue('AUTRE');
      group.get('modeleCustom')?.setValue('');
    } else {
      group.get('marqueCustom')?.setValue('');
      const modeles = this.getModelesForMarque(marque);
      const currentModel = group.get('modeleSelect')?.value;
      if (!modeles.includes(currentModel) && currentModel !== 'AUTRE') {
        const defaultMod = modeles[0] || '';
        group.get('modeleSelect')?.setValue(defaultMod);
        group.get('modeleCustom')?.setValue('');
        if (defaultMod) {
          this.suggestSpecs(group, marque, defaultMod);
        }
      } else if (modeles.includes(currentModel)) {
        this.suggestSpecs(group, marque, currentModel);
      }
    }
  }

  // Appelée quand on change le modèle : « Autre » vide le champ libre ; un modèle connu
  // pré-remplit le nombre de places et le type conseillés.
  onModeleChange(group: FormGroup): void {
    const marque = group.get('marqueSelect')?.value;
    const modele = group.get('modeleSelect')?.value;
    if (modele === 'AUTRE') {
      group.get('modeleCustom')?.setValue('');
    } else if (marque && modele) {
      group.get('modeleCustom')?.setValue('');
      this.suggestSpecs(group, marque, modele);
    }
  }

  // Va chercher dans vehicule-data les caractéristiques conseillées (places, type) d'un modèle
  // et les met dans le formulaire. L'utilisateur peut ensuite les corriger à la main.
  private suggestSpecs(group: FormGroup, marque: string, modele: string): void {
    const specs = getRecommendedSpecs(marque, modele);
    if (specs) {
      group.patchValue({
        nbPlaces: specs.nbPlaces,
        type: specs.type
      });
    }
  }

  /*
   * Fabrique le formulaire d'un véhicule.
   * - Sans « initial » : formulaire vide (par défaut 19 places, type Minibus, année en cours).
   * - Avec « initial » (modification) : on pré-remplit. Si la marque/le modèle enregistrés existent dans la liste
   *   connue, on les sélectionne ; sinon on choisit « Autre » et on met le texte dans le champ libre.
   * Validators.required = champ obligatoire ; Validators.min(1) = au moins 1 place.
   */
  private createVehicleGroup(initial?: Partial<Vehicule>): FormGroup {
    const anneeCourante = new Date().getFullYear();
    let defaultMarqueSelect = '';
    let defaultMarqueCustom = '';
    let defaultModeleSelect = '';
    let defaultModeleCustom = '';

    if (initial) {
      const matchedMarque = findMatchingMarque(initial.marque);
      if (matchedMarque) {
        defaultMarqueSelect = matchedMarque;
        const matchedMod = findMatchingModele(matchedMarque, initial.modele);
        if (matchedMod) {
          defaultModeleSelect = matchedMod;
        } else {
          defaultModeleSelect = 'AUTRE';
          defaultModeleCustom = initial.modele || '';
        }
      } else {
        defaultMarqueSelect = 'AUTRE';
        defaultMarqueCustom = initial.marque || '';
        defaultModeleSelect = 'AUTRE';
        defaultModeleCustom = initial.modele || '';
      }
    }

    return this.fb.group({
      immatriculation: [initial?.immatriculation || '', Validators.required],
      marqueSelect: [defaultMarqueSelect, Validators.required],
      marqueCustom: [defaultMarqueCustom],
      modeleSelect: [defaultModeleSelect, Validators.required],
      modeleCustom: [defaultModeleCustom],
      nbPlaces: [initial?.nbPlaces ?? 19, [Validators.required, Validators.min(1)]],
      type: [initial?.type || 'MINIBUS', Validators.required],
      annee: [initial?.annee || anneeCourante],
    });
  }

  // Ajout / suppression d'une ligne dans le formulaire de création en lot.
  private createRow(): FormGroup {
    return this.createVehicleGroup();
  }

  addRow(): void {
    this.rows.push(this.createRow());
  }

  removeRow(index: number): void {
    this.rows.removeAt(index);
  }

  // Ouvre la fenêtre : « Ajouter un véhicule » (sans paramètre, une ligne vide)
  // ou « Modifier » sur une carte (formulaire pré-rempli avec le véhicule v).
  openModal(v?: Vehicule): void {
    this.editId = v?.id || null;
    if (v) {
      this.form = this.createVehicleGroup(v);
    } else {
      this.rows = this.fb.array([this.createRow()]);
    }
    this.showModal = true;
  }

  // Ferme la fenêtre du formulaire.
  closeModal(): void {
    this.showModal = false;
    this.editId = null;
  }

  /*
   * Vérifie à la main qu'un formulaire véhicule est complet : immatriculation non vide, marque choisie
   * (et texte rempli si « Autre »), modèle choisi (ou texte si « Autre »), au moins 1 place, un type.
   * Sert à activer ou griser le bouton Créer/Modifier. isRowsValid fait la même vérification pour toutes les lignes.
   */
  isGroupValid(group: FormGroup): boolean {
    if (!group) return false;
    const immat = (group.get('immatriculation')?.value || '').trim();
    if (!immat) return false;

    const marqueSelect = group.get('marqueSelect')?.value;
    if (!marqueSelect) return false;

    if (marqueSelect === 'AUTRE') {
      const marqueCustom = (group.get('marqueCustom')?.value || '').trim();
      const modeleCustom = (group.get('modeleCustom')?.value || '').trim();
      if (!marqueCustom || !modeleCustom) return false;
    } else {
      const modeleSelect = group.get('modeleSelect')?.value;
      if (!modeleSelect) return false;
      if (modeleSelect === 'AUTRE') {
        const modeleCustom = (group.get('modeleCustom')?.value || '').trim();
        if (!modeleCustom) return false;
      }
    }

    const nbPlaces = group.get('nbPlaces')?.value;
    if (!nbPlaces || Number(nbPlaces) < 1) return false;

    const type = group.get('type')?.value;
    if (!type) return false;

    return true;
  }

  isRowsValid(): boolean {
    return this.rows.controls.every(row => this.isGroupValid(row as FormGroup));
  }

  /*
   * Transforme le formulaire en données à envoyer au serveur :
   * prend la marque/le modèle de la liste ou du champ libre, met l'immatriculation en majuscules
   * (ex. « dk-1234-a » → « DK-1234-A ») et met des valeurs par défaut si un champ est vide.
   */
  private getResolvedVehicleData(group: FormGroup): any {
    const val = group.value;
    const marque = val.marqueSelect === 'AUTRE'
      ? (val.marqueCustom || '').trim()
      : (val.marqueSelect || '').trim();

    const modele = (val.marqueSelect === 'AUTRE' || val.modeleSelect === 'AUTRE')
      ? (val.modeleCustom || '').trim()
      : (val.modeleSelect || '').trim();

    return {
      immatriculation: (val.immatriculation || '').trim().toUpperCase(),
      marque: marque || 'Non spécifié',
      modele: modele || 'Non spécifié',
      nbPlaces: Number(val.nbPlaces) || 50,
      type: val.type || 'BUS',
      annee: Number(val.annee) || new Date().getFullYear(),
    };
  }

  // Recherche dans le navigateur : garde les véhicules dont l'immatriculation, la marque, le modèle,
  // le type, l'année ou le nombre de places contient le texte tapé. Appelée par le gabarit à chaque affichage.
  filteredVehicules(): Vehicule[] {
    const query = (this.searchCtrl.value || '').trim().toLocaleLowerCase();
    if (!query) return this.vehicules();
    return this.vehicules().filter((vehicule) =>
      [vehicule.immatriculation, vehicule.marque, vehicule.modele, vehicule.type, vehicule.annee, vehicule.nbPlaces]
        .some((value) => String(value).toLocaleLowerCase().includes(query))
    );
  }

  /*
   * Appelée par le bouton « Créer » / « Modifier ».
   * - Modification : PUT /api/compagnie/vehicules/{id}. L'appel renvoie un Observable ; subscribe() dit quoi faire
   *   de la réponse : succès → on ferme, on recharge, « Véhicule modifié avec succès » ;
   *   erreur → message du serveur (ex. « Cette immatriculation est déjà utilisée »).
   * - Création : on prépare les données de chaque ligne puis on les envoie une par une avec saveBatch.
   */
  save(): void {
    if (this.editId) {
      if (!this.isGroupValid(this.form)) {
        this.form.markAllAsTouched();
        return;
      }
      const payload = this.getResolvedVehicleData(this.form);
      this.saving.set(true);
      this.api.put(`/compagnie/vehicules/${this.editId}`, payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.closeModal();
          this.reload();
          this.notify.success('Véhicule modifié avec succès');
        },
        error: (error) => {
          this.saving.set(false);
          this.notify.error(this.getErrorMessage(error));
        },
      });
      return;
    }

    if (!this.isRowsValid()) {
      this.rows.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const items = this.rows.controls.map((c) => this.getResolvedVehicleData(c as FormGroup));
    this.saveBatch(items, 0, []);
  }

  /*
   * Envoie les véhicules à créer L'UN APRÈS L'AUTRE (POST /api/compagnie/vehicules) :
   * quand la réponse du véhicule n° index arrive (succès ou erreur), la méthode se rappelle elle-même
   * pour le suivant (index + 1). Les erreurs sont collectées. Quand tout est envoyé → finishBatch.
   */
  private saveBatch(items: any[], index: number, errors: string[]): void {
    if (index >= items.length) {
      this.finishBatch(items.length, errors);
      return;
    }

    this.api.post('/compagnie/vehicules', items[index]).subscribe({
      next: () => this.saveBatch(items, index + 1, errors),
      error: (error) => this.saveBatch(items, index + 1, [...errors, this.getErrorMessage(error)]),
    });
  }

  // Bilan de la création en lot : on ferme la fenêtre, on recharge la flotte et on affiche
  // soit « 2 véhicule(s) créé(s) avec succès », soit un avertissement avec le nombre d'échecs et la première erreur.
  private finishBatch(total: number, errors: string[]): void {
    this.saving.set(false);
    this.closeModal();
    this.reload();
    const success = total - errors.length;
    if (errors.length === 0) {
      this.notify.success(`${success} véhicule(s) créé(s) avec succès`);
    } else {
      this.notify.warning(`${success} véhicule(s) créé(s), ${errors.length} échec(s). ${errors[0]}`);
    }
  }

  // Message d'erreur du serveur, ou un message générique s'il n'y en a pas.
  private getErrorMessage(error: any): string {
    return error?.error?.message || "Erreur lors de l'enregistrement du véhicule";
  }

  // Clic sur la corbeille : confirmation, puis DELETE /api/compagnie/vehicules/{id}.
  // Le serveur refuse si le véhicule est utilisé par un trajet ; son message est alors affiché.
  deleteVehicule(id: number): void {
    if (!confirm('Supprimer ce véhicule ?')) return;
    this.api.delete(`/compagnie/vehicules/${id}`).subscribe({
      next: () => { this.reload(); this.notify.success('Véhicule supprimé'); },
      error: (error) => this.notify.error(error?.error?.message || 'Erreur de suppression'),
    });
  }

  // Recharge la flotte depuis le serveur (GET /api/compagnie/vehicules) : au chargement et après chaque changement.
  private reload(): void {
    this.api.get<Vehicule[]>('/compagnie/vehicules').subscribe({
      next: (d) => { this.vehicules.set(d || []); this.loading.set(false); },
      error: () => { this.loading.set(false); this.notify.error('Erreur de chargement'); },
    });
  }

  // Couleur du badge selon le type (Bus / Minibus / Car), puis texte lisible du type.
  getTypeClass(t: string): string {
    if (t === 'BUS') return 'badge-info';
    if (t === 'MINIBUS') return 'badge-warning';
    return 'badge-success';
  }

  getTypeLabel(t: string): string {
    const m: Record<string, string> = { BUS: 'Bus', MINIBUS: 'Minibus', CAR: 'Car' };
    return m[t] || t;
  }
}