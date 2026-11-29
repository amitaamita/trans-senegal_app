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
 * Écran « Tous les véhicules » côté administrateur : parc global des véhicules du réseau,
 * avec recherche, ajout, modification et suppression.
 * ATTENTION : ce composant n'a PAS d'adresse dans app.routes.ts et n'est inclus dans aucun autre écran.
 * Il existe dans le code mais n'est pas accessible aujourd'hui (les compagnies gèrent leurs
 * véhicules dans /compagnie/vehicules).
 * APPELLE LE SERVEUR : GET /api/vehicules, POST /api/vehicules, PUT /api/vehicules/{id}, DELETE /api/vehicules/{id}.
 * DANS LE PARCOURS : il permettrait à l'admin de corriger un véhicule (ex. le bus DK-1234-A,
 * Mercedes Sprinter, 19 places). Le serveur refait toutes les vérifications.
 *
 * Les listes de marques / modèles et les suggestions de places viennent du fichier
 * core/constants/vehicule-data.ts (MARQUES_VEHICULES, getRecommendedSpecs...).
 */

// Forme d'un véhicule renvoyé par le serveur.
interface Vehicule {
  id: number; immatriculation: string; marque: string; modele: string;
  nbPlaces: number; type: string; annee: number;
  compagnie?: { id: number; nom: string; };
}

// Composant Angular = un morceau d'écran (classe TypeScript + gabarit HTML + styles).
@Component({
  selector: 'app-gestion-vehicules-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // Gabarit inline : recherche, tableau des véhicules (badge de type), et modale avec le formulaire
  // (immatriculation, marque, modèle — ou « Autre » avec saisie libre —, nombre de places, type, année).
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🚌 Tous les Véhicules</h1>
          <p class="page-subtitle">Parc global de tous les véhicules du réseau</p>
        </div>
        <button class="btn btn-primary" (click)="openModal()">+ Nouveau véhicule</button>
      </div>

      <div class="search-bar">
        <input type="search" class="form-control" placeholder="Rechercher par immatriculation, marque, modèle..."
          aria-label="Rechercher un véhicule" [formControl]="searchCtrl" />
      </div>

      <div class="card table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Immatriculation</th>
                <th>Compagnie</th>
                <th>Marque & Modèle</th>
                <th>Type</th>
                <th>Places</th>
                <th>Année</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let v of filtered()">
                <td><strong>{{ v.immatriculation }}</strong></td>
                <td>{{ v.compagnie?.nom || '—' }}</td>
                <td>{{ v.marque }} {{ v.modele }}</td>
                <td><span class="badge" [ngClass]="getTypeClass(v.type)">{{ v.type }}</span></td>
                <td>{{ v.nbPlaces }}</td>
                <td>{{ v.annee }}</td>
                <td class="actions-cell">
                  <button class="btn-icon" (click)="openModal(v)" title="Modifier">✏️</button>
                  <button class="btn-icon btn-danger" (click)="deleteVehicule(v.id)" title="Supprimer">🗑️</button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucun véhicule trouvé</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le véhicule' : 'Nouveau véhicule' }}</h3>
            <button class="btn-close" (click)="closeModal()">✕</button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
            <div class="form-group">
              <label>Immatriculation <span class="required-star">*</span></label>
              <input type="text" formControlName="immatriculation" class="form-control" placeholder="DK-1234-A" />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Marque <span class="required-star">*</span></label>
                <select formControlName="marqueSelect" class="form-control" (change)="onMarqueChange()">
                  <option value="" disabled>-- Sélectionner une marque --</option>
                  <option *ngFor="let m of marquesList" [value]="m.nom">{{ m.nom }}</option>
                  <option value="AUTRE">➕ Autre marque...</option>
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
                    (change)="onModeleChange()"
                  >
                    <option value="" disabled>-- Sélectionner un modèle --</option>
                    <option *ngFor="let mod of getModelesForMarque(form.get('marqueSelect')?.value)" [value]="mod">{{ mod }}</option>
                    <option value="AUTRE">➕ Autre modèle...</option>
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
                <label>Places <span class="required-star">*</span></label>
                <input type="number" formControlName="nbPlaces" class="form-control" min="1" />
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
            <div class="form-group">
              <label>Année</label>
              <input type="number" formControlName="annee" class="form-control" />
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="!isFormValid() || saving()">
                <span *ngIf="saving()" class="mini-spinner"></span>
                {{ editId ? 'Modifier' : 'Créer' }}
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
    .search-bar { margin-bottom: 20px; }
    .search-bar .form-control { max-width: 400px; padding: 12px 18px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-card, #fff); color: var(--text-primary); font-size: 14px; outline: none; width: 100%; }
    .search-bar .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .table-card { padding: 0; overflow: hidden; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-body, #f8f8f8); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: rgba(26,115,232,0.02); }
    .actions-cell { white-space: nowrap; }
    .btn-icon { background: none; border: none; cursor: pointer; padding: 6px 8px; border-radius: 8px; font-size: 16px; transition: all 0.2s; }
    .btn-icon:hover { background: var(--bg-body, #f0f0f0); }
    .btn-icon.btn-danger:hover { background: rgba(244,67,54,0.1); }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .badge-warning { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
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
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-body, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control option { background: var(--bg-card, #202b3c); color: var(--text-primary, #f1f5f9); }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .form-control:disabled { opacity: 0.65; cursor: not-allowed; }
    .custom-input { margin-top: 8px; border-left: 3px solid var(--primary, #1a73e8); }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
// OnInit : permet d'avoir ngOnInit(), lancée au chargement de la page.
export class GestionVehiculesAdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // Liste des marques connues et de leurs modèles, pour les listes déroulantes.
  marquesList = MARQUES_VEHICULES;

  // signal() : variable réactive, l'écran se met à jour tout seul quand sa valeur change.
  searchCtrl = this.fb.control('');
  vehicules = signal<Vehicule[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  // FormGroup : le formulaire. marqueSelect / modeleSelect = choix dans la liste ;
  // marqueCustom / modeleCustom = texte libre quand on choisit « AUTRE ».
  // Validators : immatriculation, marque, modèle, type obligatoires ; au moins 1 place.
  form = this.fb.group({
    immatriculation: ['', Validators.required],
    marqueSelect: ['', Validators.required],
    marqueCustom: [''],
    modeleSelect: ['', Validators.required],
    modeleCustom: [''],
    nbPlaces: [19, [Validators.required, Validators.min(1)]],
    type: ['MINIBUS', Validators.required],
    annee: [new Date().getFullYear()],
  });

  // Liste affichée après la recherche.
  filtered = signal<Vehicule[]>([]);

  /** Au chargement : charge les véhicules et refiltre à chaque frappe dans la recherche (subscribe = « à chaque valeur, fais ceci »). */
  ngOnInit(): void {
    this.loadVehicules();
    this.searchCtrl.valueChanges.subscribe(() => this.applyFilter());
  }

  /** GET /api/vehicules : remplit la liste puis applique le filtre. Erreur → notification. */
  private loadVehicules(): void {
    this.api.get<Vehicule[]>('/vehicules').subscribe({
      next: (d) => { this.vehicules.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  /** Recherche locale sur l'immatriculation, la marque ou le modèle. */
  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.vehicules().filter(v =>
      (v.immatriculation || '').toLowerCase().includes(q) ||
      (v.marque || '').toLowerCase().includes(q) ||
      (v.modele || '').toLowerCase().includes(q)
    ));
  }

  /** Renvoie les modèles connus d'une marque (liste vide pour « AUTRE » ou une marque inconnue). */
  getModelesForMarque(marqueNom?: string | null): string[] {
    if (!marqueNom || marqueNom === 'AUTRE') return [];
    const found = this.marquesList.find(m => m.nom === marqueNom);
    return found ? found.modeles : [];
  }

  /**
   * Quand on change de marque dans la liste :
   * - « AUTRE » → on vide les champs libres et on met le modèle sur « AUTRE » ;
   * - sinon → si le modèle actuel n'appartient pas à cette marque, on prend son premier modèle,
   *   puis on propose automatiquement le nombre de places et le type (suggestSpecs).
   */
  onMarqueChange(): void {
    const marque = this.form.get('marqueSelect')?.value;
    if (marque === 'AUTRE') {
      this.form.get('marqueCustom')?.setValue('');
      this.form.get('modeleSelect')?.setValue('AUTRE');
      this.form.get('modeleCustom')?.setValue('');
    } else {
      this.form.get('marqueCustom')?.setValue('');
      const modeles = this.getModelesForMarque(marque);
      const currentModel = this.form.get('modeleSelect')?.value;
      if (!modeles.includes(currentModel) && currentModel !== 'AUTRE') {
        const defaultMod = modeles[0] || '';
        this.form.get('modeleSelect')?.setValue(defaultMod);
        this.form.get('modeleCustom')?.setValue('');
        if (defaultMod) {
          this.suggestSpecs(marque, defaultMod);
        }
      } else if (modeles.includes(currentModel)) {
        this.suggestSpecs(marque, currentModel);
      }
    }
  }

  /** Quand on change de modèle : si c'est un modèle connu, on propose places et type adaptés. */
  onModeleChange(): void {
    const marque = this.form.get('marqueSelect')?.value;
    const modele = this.form.get('modeleSelect')?.value;
    if (modele === 'AUTRE') {
      this.form.get('modeleCustom')?.setValue('');
    } else if (marque && modele) {
      this.form.get('modeleCustom')?.setValue('');
      this.suggestSpecs(marque, modele);
    }
  }

  /**
   * Remplit nombre de places et type à partir d'une table de suggestions
   * (ex. un minibus 19 places, un grand car 55 places). L'admin peut toujours corriger.
   */
  private suggestSpecs(marque: string, modele: string): void {
    const specs = getRecommendedSpecs(marque, modele);
    if (specs) {
      this.form.patchValue({
        nbPlaces: specs.nbPlaces,
        type: specs.type
      });
    }
  }

  /**
   * Ouvre la modale.
   * - Modification (crayon) : on essaie de retrouver la marque et le modèle du véhicule dans la liste connue ;
   *   s'ils n'y sont pas, on passe sur « AUTRE » et on met le texte dans les champs libres.
   * - Création : formulaire vide, 19 places, type MINIBUS, année en cours.
   */
  openModal(v?: Vehicule): void {
    this.editId = v?.id || null;
    const anneeCourante = new Date().getFullYear();

    if (v) {
      const matchedMarque = findMatchingMarque(v.marque);
      let marqueSelect = '';
      let marqueCustom = '';
      let modeleSelect = '';
      let modeleCustom = '';

      if (matchedMarque) {
        marqueSelect = matchedMarque;
        const matchedMod = findMatchingModele(matchedMarque, v.modele);
        if (matchedMod) {
          modeleSelect = matchedMod;
        } else {
          modeleSelect = 'AUTRE';
          modeleCustom = v.modele || '';
        }
      } else {
        marqueSelect = 'AUTRE';
        marqueCustom = v.marque || '';
        modeleSelect = 'AUTRE';
        modeleCustom = v.modele || '';
      }

      this.form.patchValue({
        immatriculation: v.immatriculation || '',
        marqueSelect,
        marqueCustom,
        modeleSelect,
        modeleCustom,
        nbPlaces: v.nbPlaces || 19,
        type: v.type || 'MINIBUS',
        annee: v.annee || anneeCourante,
      });
    } else {
      this.form.reset({
        immatriculation: '',
        marqueSelect: '',
        marqueCustom: '',
        modeleSelect: '',
        modeleCustom: '',
        nbPlaces: 19,
        type: 'MINIBUS',
        annee: anneeCourante,
      });
    }
    this.showModal = true;
  }

  /** Ferme la modale et sort du mode modification. */
  closeModal(): void {
    this.showModal = false;
    this.editId = null;
  }

  /**
   * Vérification faite côté navigateur avant l'envoi : immatriculation, marque et modèle
   * (choisis ou tapés si « AUTRE »), au moins 1 place et un type. Ce n'est qu'un guide :
   * le serveur décide en dernier (ex. immatriculation déjà utilisée).
   */
  isFormValid(): boolean {
    const immat = (this.form.get('immatriculation')?.value || '').trim();
    if (!immat) return false;

    const marqueSelect = this.form.get('marqueSelect')?.value;
    if (!marqueSelect) return false;

    if (marqueSelect === 'AUTRE') {
      const marqueCustom = (this.form.get('marqueCustom')?.value || '').trim();
      const modeleCustom = (this.form.get('modeleCustom')?.value || '').trim();
      if (!marqueCustom || !modeleCustom) return false;
    } else {
      const modeleSelect = this.form.get('modeleSelect')?.value;
      if (!modeleSelect) return false;
      if (modeleSelect === 'AUTRE') {
        const modeleCustom = (this.form.get('modeleCustom')?.value || '').trim();
        if (!modeleCustom) return false;
      }
    }

    const nbPlaces = this.form.get('nbPlaces')?.value;
    if (!nbPlaces || Number(nbPlaces) < 1) return false;

    const type = this.form.get('type')?.value;
    if (!type) return false;

    return true;
  }

  /**
   * Bouton « Enregistrer ».
   * 1) si le formulaire est incomplet : champs marqués en rouge, on s'arrête ;
   * 2) on construit les données à envoyer : marque et modèle pris dans la liste ou dans les champs libres,
   *    immatriculation en majuscules (ex. « dk-1234-a » → « DK-1234-A ») ;
   * 3) PUT /api/vehicules/{id} si on modifie, sinon POST /api/vehicules ;
   * 4) succès : ferme, recharge, message. Erreur : on affiche le message renvoyé par le serveur.
   * Remarque : closeModal() remet editId à null avant le message, donc il affiche toujours « Véhicule créé ».
   */
  save(): void {
    if (!this.isFormValid()) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.value;
    const marque = val.marqueSelect === 'AUTRE'
      ? (val.marqueCustom || '').trim()
      : (val.marqueSelect || '').trim();

    const modele = (val.marqueSelect === 'AUTRE' || val.modeleSelect === 'AUTRE')
      ? (val.modeleCustom || '').trim()
      : (val.modeleSelect || '').trim();

    const payload = {
      immatriculation: (val.immatriculation || '').trim().toUpperCase(),
      marque: marque || 'Non spécifié',
      modele: modele || 'Non spécifié',
      nbPlaces: Number(val.nbPlaces) || 50,
      type: val.type || 'BUS',
      annee: Number(val.annee) || new Date().getFullYear(),
    };

    this.saving.set(true);
    const obs = this.editId
      ? this.api.put(`/vehicules/${this.editId}`, payload)
      : this.api.post('/vehicules', payload);

    obs.subscribe({
      next: () => {
        this.saving.set(false);
        this.closeModal();
        this.loadVehicules();
        this.notify.success(this.editId ? 'Véhicule modifié' : 'Véhicule créé');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.message || "Erreur lors de l'enregistrement");
      },
    });
  }

  /** Bouton poubelle : confirmation, puis DELETE /api/vehicules/{id} et rechargement. */
  deleteVehicule(id: number): void {
    if (!confirm('Supprimer ce véhicule ?')) return;
    this.api.delete(`/vehicules/${id}`).subscribe({
      next: () => { this.loadVehicules(); this.notify.success('Véhicule supprimé'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }

  /** Couleur du badge selon le type : BUS = bleu, MINIBUS = orange, autre (CAR) = vert. */
  getTypeClass(t: string): string {
    if (t === 'BUS') return 'badge-info';
    if (t === 'MINIBUS') return 'badge-warning';
    return 'badge-success';
  }
}
