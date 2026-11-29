import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est l'écran « Gestion des chauffeurs » de la compagnie, à l'adresse /compagnie/chauffeurs (rôle COMPAGNIE).
 * La compagnie y voit ses chauffeurs dans un tableau (10 par page, avec recherche), peut en créer un
 * ou plusieurs d'un coup, en modifier, en supprimer, et passer un chauffeur Disponible ↔ Indisponible
 * en cliquant sur son badge.
 * Exemple : la compagnie crée le chauffeur Moussa Ndiaye, téléphone 77 123 45 67, permis n° SN-458712,
 * expirant le 31/12/2027. Il pourra ensuite se connecter avec son email et son mot de passe (rôle CHAUFFEUR).
 * APPELLE LE SERVEUR :
 *   GET    /api/compagnie/chauffeurs        → la liste des chauffeurs de la compagnie
 *   POST   /api/compagnie/chauffeurs        → créer un chauffeur (une requête par chauffeur)
 *   PUT    /api/compagnie/chauffeurs/{id}   → modifier un chauffeur, ou seulement sa disponibilité
 *   DELETE /api/compagnie/chauffeurs/{id}   → supprimer un chauffeur
 * DANS LE PARCOURS : la compagnie enregistre ses chauffeurs avant de créer des trajets, car chaque trajet
 * reçoit un chauffeur.
 * Le serveur a le dernier mot : il refuse un email, un téléphone ou un numéro de permis déjà utilisé ;
 * si aucun mot de passe n'est saisi, il en met un par défaut. Il calcule aussi le statut affiché
 * (Disponible, Indisponible, Permis expiré, ou l'affectation à un trajet en cours).
 */

// Forme d'un chauffeur reçu du serveur.
interface Chauffeur {
  id: number; nom: string; prenom: string; telephone: string;
  numeroPermis: string; email: string; disponible: boolean; adresse?: string;
  statutDisponibilite?: string;
  dateExpirationPermis?: string;
}

/*
 * @Component : déclare un « composant » Angular, c'est-à-dire un morceau d'écran qui regroupe
 * un gabarit HTML (ce qu'on voit), des styles et une classe TypeScript (la logique).
 */
@Component({
  selector: 'app-gestion-chauffeurs',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  // Gabarit HTML inline : la recherche, un effet de chargement (shimmer), le tableau des chauffeurs
  // (badge de disponibilité cliquable, boutons Modifier / Supprimer), la pagination,
  // et la fenêtre du formulaire : un seul formulaire en modification (form), une ou plusieurs lignes
  // en création (rows). Le champ « Mot de passe » n'apparaît qu'en création.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">badge</span>Gestion des chauffeurs</h1>
          <p class="page-subtitle">Gérez vos chauffeurs</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openModal()">
            <span class="material-icons btn-leading-icon">add</span> Ajouter un chauffeur
          </button>
        </div>
      </div>

      <div class="search-bar">
        <input type="search" class="form-control" placeholder="Rechercher par nom, téléphone ou n° de permis..."
          aria-label="Rechercher un chauffeur" [formControl]="searchCtrl" />
      </div>

      <div *ngIf="loading()" class="shimmer-list animate-fade-in-up" style="opacity:0">
        <div class="shimmer-card" style="height:60px;margin-bottom:12px;" *ngFor="let i of [1,2,3,4]"></div>
      </div>

      <div class="card table-card stagger-2 animate-fade-in-up" style="opacity:0" *ngIf="!loading()">
        <div class="table-wrap">
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Nom</th><th>Prénom</th><th>Téléphone</th><th>Adresse</th><th>N° Permis</th><th>Expiration permis</th><th>Disponible</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of pageItems(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td data-label="Nom"><strong>{{ c.nom }}</strong></td>
                <td data-label="Prénom">{{ c.prenom }}</td>
                <td data-label="Téléphone">{{ c.telephone }}</td>
                <td data-label="Adresse">{{ c.adresse || '—' }}</td>
                <td data-label="N° Permis">{{ c.numeroPermis }}</td>
                <td data-label="Expiration permis">{{ c.dateExpirationPermis ? (c.dateExpirationPermis | date:'dd/MM/yyyy') : '—' }}</td>
                <td data-label="Disponible">
                  <span class="badge" [ngClass]="c.disponible ? 'badge-success' : 'badge-danger'"
                    (click)="toggleDisponible(c)" [style.cursor]="canToggleDisponibilite(c) ? 'pointer' : 'default'">
                    {{ c.statutDisponibilite || (c.disponible ? 'Disponible' : 'Indisponible') }}
                  </span>
                </td>
                <td class="actions-cell" data-label="Actions">
                  <button class="btn-icon icon-edit" (click)="openModal(c)" title="Modifier le chauffeur" aria-label="Modifier le chauffeur"><span class="material-icons">edit</span></button>
                  <button class="btn-icon icon-delete" (click)="deleteChauffeur(c.id)" title="Supprimer le chauffeur" aria-label="Supprimer le chauffeur"><span class="material-icons">delete</span></button>
                </td>
              </tr>
              <tr *ngIf="filteredChauffeurs().length === 0"><td colspan="8" class="empty-cell">Aucun chauffeur trouvé</td></tr>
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

      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le chauffeur' : 'Nouveau chauffeur' }}</h3>
            <button class="btn-close" (click)="closeModal()" aria-label="Fermer">✕</button>
          </div>
          <form (submit)="$event.preventDefault(); save()" class="modal-form">
            <div class="save-error" *ngIf="saveError()" role="alert">{{ saveError() }}</div>
            <div [formGroup]="form" *ngIf="editId">
              <div class="form-row">
                <div class="form-group">
                  <label>Nom</label>
                  <input type="text" formControlName="nom" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Prénom</label>
                  <input type="text" formControlName="prenom" class="form-control" />
                </div>
              </div>
              <div class="form-group">
                <label>Email</label>
                <input type="email" formControlName="email" class="form-control" />
              </div>
              <div class="form-group">
                <label>Téléphone</label>
                <input type="tel" formControlName="telephone" class="form-control" />
              </div>
              <div class="form-group">
                <label>Adresse</label>
                <input type="text" formControlName="adresse" class="form-control" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>N° Permis</label>
                  <input type="text" formControlName="numeroPermis" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Expiration permis</label>
                  <input type="date" formControlName="dateExpirationPermis" class="form-control" />
                </div>
              </div>
            </div>

            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of rows.controls; let i = index" [formGroup]="row">
                <div class="batch-row-header">
                  <span class="batch-row-title">Chauffeur {{ i + 1 }}</span>
                  <button type="button" class="btn-icon icon-delete" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne" aria-label="Supprimer cette ligne"><span class="material-icons">delete</span></button>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Nom</label>
                    <input type="text" formControlName="nom" class="form-control" />
                  </div>
                  <div class="form-group">
                    <label>Prénom</label>
                    <input type="text" formControlName="prenom" class="form-control" />
                  </div>
                </div>
                <div class="form-group">
                  <label>Email</label>
                  <input type="email" formControlName="email" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Téléphone</label>
                  <input type="tel" formControlName="telephone" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Adresse</label>
                  <input type="text" formControlName="adresse" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Mot de passe</label>
                  <input type="password" formControlName="motDePasse" class="form-control" placeholder="Mot de passe par défaut" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>N° Permis</label>
                    <input type="text" formControlName="numeroPermis" class="form-control" />
                  </div>
                  <div class="form-group">
                    <label>Expiration permis</label>
                    <input type="date" formControlName="dateExpirationPermis" class="form-control" />
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-outline add-row-btn" (click)="addRow()">+ Ajouter un autre chauffeur</button>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="(editId ? form.invalid : rows.invalid) || saving()">
                <span *ngIf="saving()" class="mini-spinner"></span>
                {{ editId ? 'Modifier' : (rows.length > 1 ? 'Créer ' + rows.length + ' chauffeurs' : 'Créer') }}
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
    .table-card { padding: 0; overflow: hidden; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-secondary, #f8f8f8); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: var(--primary-light); }
    .actions-cell { white-space: nowrap; }
    .btn-icon { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; min-width: 36px; min-height: 36px; padding: 0; background: transparent; border: none; cursor: pointer; border-radius: 8px; transition: background 0.2s; }
    .btn-icon .material-icons { font-size: 20px; color: var(--text-secondary); }
    .btn-icon:hover { background: var(--primary-light); }
    .btn-icon.icon-edit .material-icons { color: var(--primary); }
    .btn-icon.icon-delete .material-icons { color: var(--danger); }
    .btn-icon.icon-delete:hover { background: var(--danger-light); }
    .btn-leading-icon { font-size: 20px; vertical-align: middle; margin-right: 4px; }
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; display: inline-block; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-danger { background: rgba(244,67,54,0.12); color: var(--danger); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px 18px; border-top: 1px solid var(--border-light); }
    .btn-page { display: inline-flex; align-items: center; gap: 2px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-page .material-icons { font-size: 18px; }
    .btn-page:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
    .btn-page:disabled { opacity: 0.45; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    .shimmer-list { display: flex; flex-direction: column; gap: 12px; }
    .shimmer-card { border-radius: 12px; background: linear-gradient(90deg, var(--bg-card,#f0f0f0) 25%, rgba(0,0,0,0.06) 50%, var(--bg-card,#f0f0f0) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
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
    .save-error { padding: 12px 14px; border: 1px solid #d93025; border-radius: 8px; background: rgba(217,48,37,0.08); color: #b3261e; font-size: 13px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-elevated, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control option { background: var(--bg-elevated, #fff); color: var(--text-primary); }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
export class GestionChauffeursComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // signal() : variable « réactive » ; quand on change sa valeur avec .set(), Angular met l'écran à jour tout seul.
  // loading = chargement ; saving = enregistrement en cours ; chauffeurs = la liste reçue ; saveError = message d'erreur du formulaire.
  loading = signal(true);
  saving = signal(false);
  chauffeurs = signal<Chauffeur[]>([]);
  searchCtrl = this.fb.control('');
  showModal = false;
  editId: number | null = null;
  saveError = signal('');

  /*
   * FormGroup : un formulaire « réactif » décrit en TypeScript. Celui-ci sert à la MODIFICATION.
   * Validators : règles vérifiées dans le navigateur. required = obligatoire ; email = format d'email valide.
   * Nom, prénom, email, téléphone, n° de permis et date d'expiration du permis sont obligatoires ;
   * l'adresse est facultative.
   */
  form = this.fb.group({
    nom: ['', Validators.required],
    prenom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telephone: ['', Validators.required],
    adresse: [''],
    numeroPermis: ['', Validators.required],
    dateExpirationPermis: ['', Validators.required],
    motDePasse: [''],
  });

  // FormArray : une liste de formulaires, un par chauffeur à CRÉER (bouton « + Ajouter un autre chauffeur »).
  rows = this.fb.array([this.createRow()]);

  // Pagination dans le navigateur : 10 chauffeurs par page.
  readonly pageSize = 10;
  page = signal(1);

  // Nombre de pages, page courante (jamais au-delà de la dernière) et les chauffeurs de la page affichée.
  totalPages(): number { return Math.max(1, Math.ceil(this.filteredChauffeurs().length / this.pageSize)); }
  currentPage(): number { return Math.min(this.page(), this.totalPages()); }
  pageItems(): Chauffeur[] {
    return this.filteredChauffeurs().slice((this.currentPage() - 1) * this.pageSize, this.currentPage() * this.pageSize);
  }

  // Clic sur Précédent / Suivant.
  goToPage(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  /*
   * ngOnInit : appelée automatiquement par Angular une fois, à l'ouverture de l'écran.
   * valueChanges est un Observable (un flux de valeurs) : à chaque frappe dans la recherche,
   * subscribe() remet la page 1. Puis on charge la liste des chauffeurs.
   */
  ngOnInit(): void {
    this.searchCtrl.valueChanges.subscribe(() => this.page.set(1));
    this.reload();
  }

  // Recherche dans le navigateur : par nom, prénom, téléphone ou numéro de permis (ex. taper « ndiaye »).
  filteredChauffeurs(): Chauffeur[] {
    const query = (this.searchCtrl.value || '').trim().toLocaleLowerCase();
    if (!query) return this.chauffeurs();
    return this.chauffeurs().filter((chauffeur) =>
      [chauffeur.nom, chauffeur.prenom, chauffeur.telephone, chauffeur.numeroPermis]
        .some((value) => value?.toLocaleLowerCase().includes(query))
    );
  }

  // Fabrique une ligne vide du formulaire de création (mêmes champs et mêmes règles que « form »).
  // Le mot de passe est facultatif : vide, le serveur en met un par défaut.
  private createRow(): FormGroup {
    return this.fb.group({
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', Validators.required],
      adresse: [''],
      numeroPermis: ['', Validators.required],
      dateExpirationPermis: ['', Validators.required],
      motDePasse: [''],
    });
  }

  // Ajoute / retire une ligne dans le formulaire de création en lot.
  addRow(): void { this.rows.push(this.createRow()); }

  removeRow(index: number): void { this.rows.removeAt(index); }

  // Ouvre la fenêtre : « Ajouter un chauffeur » (une ligne vide) ou crayon « Modifier »
  // (formulaire pré-rempli ; la date d'expiration est coupée au format « 2027-12-31 » attendu par le champ date).
  openModal(c?: Chauffeur): void {
    this.saveError.set('');
    this.editId = c?.id || null;
    if (c) {
      this.form.patchValue({
        nom: c.nom, prenom: c.prenom, email: c.email,
        telephone: c.telephone, numeroPermis: c.numeroPermis,
        adresse: c.adresse || '',
        dateExpirationPermis: c.dateExpirationPermis?.split('T')[0] || '',
        motDePasse: '',
      });
    } else {
      this.rows = this.fb.array([this.createRow()]);
    }
    this.showModal = true;
  }

  // Ferme la fenêtre du formulaire.
  closeModal(): void { this.showModal = false; this.editId = null; }

  /*
   * Appelée quand on valide le formulaire (bouton « Créer » / « Modifier »).
   * - Modification : si le formulaire est incomplet, message d'erreur ; sinon PUT /api/compagnie/chauffeurs/{id}.
   *   L'appel renvoie un Observable ; subscribe() dit quoi faire : succès → on ferme, on recharge,
   *   « Chauffeur modifié » ; erreur → message du serveur affiché dans la fenêtre et en notification.
   * - Création : on vérifie toutes les lignes, puis UNE requête POST /api/compagnie/chauffeurs PAR ligne,
   *   envoyées en même temps. On compte les réussites (done) et on garde les lignes en échec (failedRows).
   *   Quand toutes les réponses sont arrivées, finishBatch fait le bilan.
   *   Exemple d'échec renvoyé par le serveur : « Un chauffeur avec ce numéro de permis existe déjà ».
   */
  save(): void {
    this.saveError.set('');
    if (this.editId) {
      if (this.form.invalid) {
        this.form.markAllAsTouched();
        this.saveError.set('Veuillez renseigner les champs obligatoires et une adresse email valide.');
        return;
      }
      this.saving.set(true);
      this.api.put(`/compagnie/chauffeurs/${this.editId}`, this.form.value).subscribe({
        next: () => { this.saving.set(false); this.closeModal(); this.reload(); this.notify.success('Chauffeur modifié'); },
        error: (error) => {
          this.saving.set(false);
          const message = this.getErrorMessage(error);
          this.saveError.set(message);
          this.notify.error(message);
        },
      });
      return;
    }

    if (this.rows.invalid) {
      this.rows.markAllAsTouched();
      this.saveError.set('Veuillez renseigner le nom, le prénom, un email valide, le téléphone, le numéro de permis et sa date d\'expiration.');
      return;
    }

    this.saving.set(true);
    const pendingRows = [...this.rows.controls];
    const failedRows: FormGroup[] = [];
    const errors: string[] = [];
    let done = 0;
    pendingRows.forEach((row) => {
      const item = row.getRawValue();
      this.api.post('/compagnie/chauffeurs', item).subscribe({
        next: () => { done += 1; if (done + failedRows.length === pendingRows.length) this.finishBatch(pendingRows.length, done, failedRows, errors); },
        error: (error) => {
          failedRows.push(row);
          errors.push(this.getErrorMessage(error));
          if (done + failedRows.length === pendingRows.length) this.finishBatch(pendingRows.length, done, failedRows, errors);
        },
      });
    });
  }

  /*
   * Bilan de la création en lot. On recharge la liste dans tous les cas.
   * Tout a réussi → on ferme et on affiche « 2 chauffeur(s) créé(s) avec succès ».
   * Sinon → la fenêtre reste ouverte avec SEULEMENT les lignes qui ont échoué (pour les corriger
   * sans recréer les autres) et un message avec le nombre d'échecs et la première erreur.
   */
  private finishBatch(total: number, success: number, failedRows: FormGroup[], errors: string[]): void {
    this.saving.set(false);
    this.reload();
    if (failedRows.length === 0) {
      this.closeModal();
      this.notify.success(`${success} chauffeur(s) créé(s) avec succès`);
    } else {
      this.rows = this.fb.array(failedRows);
      const message = `${success} chauffeur(s) créé(s), ${failedRows.length} échec(s). ${errors[0] || ''}`;
      this.saveError.set(message);
      this.notify.error(message);
    }
  }

  // Récupère le message d'erreur du serveur (message, ou détails de validation), sinon un message générique.
  private getErrorMessage(error: any): string {
    const body = error?.error;
    if (body?.message) return body.message;
    if (body?.details && typeof body.details === 'object') return Object.values(body.details).join(' ');
    return body?.error || 'Erreur lors de la création du chauffeur. Vérifiez les informations puis réessayez.';
  }

  // Clic sur la corbeille : confirmation, puis DELETE /api/compagnie/chauffeurs/{id}.
  // Le serveur vérifie que le chauffeur appartient bien à la compagnie connectée.
  deleteChauffeur(id: number): void {
    if (!confirm('Supprimer ce chauffeur ?')) return;
    this.api.delete(`/compagnie/chauffeurs/${id}`).subscribe({
      next: () => { this.reload(); this.notify.success('Chauffeur supprimé'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }

  // Clic sur le badge de disponibilité : inverse Disponible ↔ Indisponible en envoyant
  // PUT /api/compagnie/chauffeurs/{id} avec seulement { disponible: true/false }, puis recharge la liste.
  // Ne fait rien si le changement n'est pas permis (voir méthode suivante).
  toggleDisponible(c: Chauffeur): void {
    if (!this.canToggleDisponibilite(c)) return;
    this.api.put(`/compagnie/chauffeurs/${c.id}`, { disponible: !c.disponible }).subscribe({
      next: () => this.reload(),
      error: () => this.notify.error('Erreur de mise à jour'),
    });
  }

  // On ne peut changer la disponibilité que si le statut est simplement « Disponible » ou « Indisponible ».
  // Si le serveur affiche autre chose (ex. « Permis expiré » ou une affectation à un trajet), le badge n'est pas cliquable.
  canToggleDisponibilite(c: Chauffeur): boolean {
    return !c.statutDisponibilite || ['Disponible', 'Indisponible'].includes(c.statutDisponibilite);
  }

  // Recharge la liste depuis le serveur (GET /api/compagnie/chauffeurs) : au chargement et après chaque changement.
  private reload(): void {
    this.api.get<Chauffeur[]>('/compagnie/chauffeurs').subscribe({
      next: (d) => { this.chauffeurs.set(d || []); this.loading.set(false); },
      error: () => { this.loading.set(false); this.notify.error('Erreur de chargement'); },
    });
  }
}