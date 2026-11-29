import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Écran « Gestion des compagnies », adresse /admin/compagnies (rôle ADMINISTRATEUR).
 * L'admin y voit le tableau des compagnies de transport (10 par page), les recherche,
 * en crée une ou plusieurs d'un coup, les modifie, les suspend / réactive et les supprime.
 * Une compagnie est en fait un compte utilisateur de rôle COMPAGNIE (avec nom de compagnie et agrément).
 * APPELLE LE SERVEUR : GET /api/admin/compagnies, POST /api/admin/compagnies (création),
 * PUT /api/admin/compagnies/{id} (modification), PUT /api/admin/utilisateurs/{id} (suspendre / activer),
 * DELETE /api/admin/compagnies/{id}.
 * DANS LE PARCOURS : c'est l'admin qui crée le compte de la compagnie (ex. « Dakar Dem Dikk »,
 * responsable Awa Sarr, email + mot de passe). Ensuite la compagnie se connecte et ajoute
 * ses véhicules, ses chauffeurs et ses trajets.
 */

// Forme d'une compagnie renvoyée par le serveur (compte utilisateur + infos de la compagnie).
interface Compagnie {
  id: number; nom: string; prenom: string; email: string; telephone: string;
  nomCompagnie: string; numeroAgrement: string; actif: boolean; role: string;
}

// Composant Angular = un morceau d'écran (classe TypeScript + gabarit HTML + styles).
@Component({
  selector: 'app-gestion-compagnies-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // Gabarit inline : recherche, tableau paginé, boutons modifier / suspendre (cadenas) / supprimer,
  // et une modale à deux modes : un seul formulaire en modification (editId),
  // ou plusieurs blocs « Compagnie 1, 2... » en création (rows).
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">business</span>Gestion des compagnies</h1>
          <p class="page-subtitle">Gérez les compagnies de transport</p>
        </div>
        <button class="btn btn-primary" (click)="openModal()">
          <span style="margin-right:6px;">+</span> Ajouter une compagnie
        </button>
      </div>

      <div class="search-bar">
        <input type="text" class="form-control" placeholder="Rechercher une compagnie..." [formControl]="searchCtrl" />
      </div>

      <div class="card table-card">
        <div class="table-wrap">
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Nom compagnie</th><th>Agrément</th><th>Responsable</th><th>Email</th><th>Téléphone</th><th>Statut</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of pageItems()">
                <td data-label="Nom compagnie" [title]="c.nomCompagnie"><strong>{{ c.nomCompagnie }}</strong></td>
                <td data-label="Agrément" [title]="c.numeroAgrement || '-'">{{ c.numeroAgrement || '-' }}</td>
                <td data-label="Responsable" [title]="c.prenom + ' ' + c.nom">{{ c.prenom }} {{ c.nom }}</td>
                <td class="email-cell" data-label="Email" [title]="c.email">{{ c.email }}</td>
                <td data-label="Téléphone" [title]="c.telephone">{{ c.telephone }}</td>
                <td data-label="Statut" [title]="c.actif ? 'Actif' : 'Suspendu'">
                  <span class="badge" [ngClass]="c.actif ? 'badge-success' : 'badge-danger'">
                    {{ c.actif ? 'Actif' : 'Suspendu' }}
                  </span>
                </td>
                <td class="actions-cell" data-label="Actions">
                  <button class="btn-icon" (click)="openModal(c)" title="Modifier la compagnie" aria-label="Modifier la compagnie">
                    <span class="material-icons">edit</span>
                  </button>
                  <button class="btn-icon" (click)="toggleActif(c)" [title]="c.actif ? 'Suspendre la compagnie' : 'Activer la compagnie'" [attr.aria-label]="c.actif ? 'Suspendre la compagnie' : 'Activer la compagnie'">
                    <span class="material-icons">{{ c.actif ? 'lock' : 'lock_open' }}</span>
                  </button>
                  <button class="btn-icon btn-danger" (click)="deleteCompagnie(c.id)" title="Supprimer la compagnie" aria-label="Supprimer la compagnie">
                    <span class="material-icons">delete</span>
                  </button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucune compagnie trouvée</td></tr>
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

      <!-- Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier la compagnie' : 'Nouvelle compagnie' }}</h3>
            <button class="btn-close" (click)="closeModal()" title="Fermer" aria-label="Fermer"><span class="material-icons">close</span></button>
          </div>
          <form (submit)="$event.preventDefault(); saveCompagnie()" class="modal-form">
            <div [formGroup]="compagnieForm" *ngIf="editId">
              <div class="form-group">
                <label>Nom de la compagnie *</label>
                <input type="text" formControlName="nomCompagnie" class="form-control" placeholder="Ex: Dakar Dem Dikk" />
              </div>
              <div class="form-group">
                <label>Numero d'agrement</label>
                <input type="text" formControlName="numeroAgrement" class="form-control" placeholder="Ex: AGT-2024-001" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Nom du responsable *</label>
                  <input type="text" formControlName="nom" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Prenom du responsable *</label>
                  <input type="text" formControlName="prenom" class="form-control" />
                </div>
              </div>
              <div class="form-group">
                <label>Email *</label>
                <input type="email" formControlName="email" class="form-control" />
              </div>
              <div class="form-group">
                <label>Telephone *</label>
                <input type="text" formControlName="telephone" class="form-control" />
              </div>
              <div class="form-group">
                <label>Nouveau mot de passe (facultatif)</label>
                <div class="password-field">
                  <input [type]="editPasswordVisible() ? 'text' : 'password'" formControlName="motDePasse" class="form-control" autocomplete="new-password" />
                  <button type="button" class="toggle-password" (click)="toggleEditPassword()" [attr.aria-label]="editPasswordVisible() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'">
                    <span class="material-icons">{{ editPasswordVisible() ? 'visibility_off' : 'visibility' }}</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of rows.controls; let i = index" [formGroup]="row">
                <div class="batch-row-header">
                  <span class="batch-row-title">Compagnie {{ i + 1 }}</span>
                  <button type="button" class="btn-icon btn-danger" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne" aria-label="Supprimer cette ligne"><span class="material-icons">delete</span></button>
                </div>
                <div class="form-group">
                  <label>Nom de la compagnie *</label>
                  <input type="text" formControlName="nomCompagnie" class="form-control" placeholder="Ex: Dakar Dem Dikk" />
                </div>
                <div class="form-group">
                  <label>Numero d'agrement</label>
                  <input type="text" formControlName="numeroAgrement" class="form-control" placeholder="Ex: AGT-2024-001" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Nom du responsable *</label>
                    <input type="text" formControlName="nom" class="form-control" />
                  </div>
                  <div class="form-group">
                    <label>Prenom du responsable *</label>
                    <input type="text" formControlName="prenom" class="form-control" />
                  </div>
                </div>
                <div class="form-group">
                  <label>Email *</label>
                  <input type="email" formControlName="email" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Telephone *</label>
                  <input type="text" formControlName="telephone" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Mot de passe *</label>
                  <div class="password-field">
                    <input [type]="visiblePasswordRows().has(i) ? 'text' : 'password'" formControlName="motDePasse" class="form-control" />
                    <button type="button" class="toggle-password" (click)="toggleRowPassword(i)" [attr.aria-label]="visiblePasswordRows().has(i) ? 'Masquer le mot de passe' : 'Afficher le mot de passe'">
                      <span class="material-icons">{{ visiblePasswordRows().has(i) ? 'visibility_off' : 'visibility' }}</span>
                    </button>
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-outline add-row-btn" (click)="addRow()">+ Ajouter une autre compagnie</button>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="(editId ? compagnieForm.invalid : rows.invalid) || saving()">
                {{ editId ? 'Modifier' : (rows.length > 1 ? 'Creer ' + rows.length + ' compagnies' : 'Creer') }}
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
    .table-wrap { overflow-x: hidden; }
    .data-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-secondary); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* Largeurs : nom et agrément affichés en entier, statut et actions resserrés */
    @media (min-width: 769px) {
      .data-table th:nth-child(1) { width: 20.5%; }
      .data-table th:nth-child(2) { width: 16%; }
      .data-table th:nth-child(3) { width: 12.5%; }
      .data-table th:nth-child(4) { width: 16%; }
      .data-table th:nth-child(5) { width: 13.5%; }
      .data-table th:nth-child(6) { width: 8%; }
      .data-table th:nth-child(7) { width: 13.5%; }
    }
    .data-table tr:hover td { background: rgba(26,115,232,0.02); }
    .actions-cell { white-space: nowrap; }
    .btn-icon { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; min-width: 36px; min-height: 36px; padding: 0; background: none; border: none; cursor: pointer; border-radius: 10px; color: var(--text-secondary); transition: all 0.2s; }
    .btn-icon .material-icons { font-size: 20px; }
    .btn-icon:hover { background: var(--bg-body); color: var(--primary); }
    .btn-icon.btn-danger { color: var(--danger); background: none; }
    .btn-icon.btn-danger:hover { background: var(--danger-light); color: var(--danger); }
    @media (max-width: 768px) { .data-table { table-layout: auto; } .data-table td { white-space: normal; overflow: visible; overflow-wrap: anywhere; } }
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px 18px; border-top: 1px solid var(--border-light); }
    .btn-page { display: inline-flex; align-items: center; gap: 2px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-page .material-icons { font-size: 18px; }
    .btn-page:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
    .btn-page:disabled { opacity: 0.45; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 600px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 24px 28px; border-bottom: 1px solid var(--border-light, #e8eaed); }
    .modal-header h3 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text-primary); }
    .btn-close { display: inline-flex; background: none; border: none; cursor: pointer; color: var(--text-muted); padding: 4px; border-radius: 8px; }
    .btn-close:hover { background: var(--bg-elevated, #f0f0f0); }
    .modal-form { padding: 24px 28px; display: flex; flex-direction: column; gap: 16px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border, #e8eaed); background: var(--bg-secondary, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .password-field { position: relative; }
    .password-field .form-control { width: 100%; padding-right: 48px; }
    .toggle-password { position: absolute; top: 50%; right: 12px; transform: translateY(-50%); display: flex; align-items: center; justify-content: center; padding: 4px; border: 0; background: transparent; color: var(--text-muted); cursor: pointer; }
    .toggle-password:hover { color: var(--primary); }
    .toggle-password .material-icons { font-size: 20px; }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .batch-rows { display: flex; flex-direction: column; gap: 18px; }
    .batch-row { border: 1.5px solid var(--border-light, #e8eaed); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .batch-row-header { display: flex; justify-content: space-between; align-items: center; }
    .batch-row-title { font-size: 13px; font-weight: 700; color: var(--text-secondary); }
    .add-row-btn { align-self: flex-start; }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
    @media (max-width: 768px) { .data-table.table-mobile-cards td.actions-cell { justify-content: flex-end; gap: 4px; } .data-table.table-mobile-cards td.actions-cell::before { margin-right: auto; } }
  `],
})
// OnInit : permet d'avoir ngOnInit(), lancée au chargement de la page.
export class GestionCompagniesAdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // signal() : variable réactive, l'écran se met à jour tout seul quand elle change.
  // compagnies = tout ce que renvoie le serveur ; filtered = après la recherche.
  // editPasswordVisible / visiblePasswordRows : l'œil qui montre ou cache les mots de passe.
  searchCtrl = this.fb.control('');
  compagnies = signal<Compagnie[]>([]);
  filtered = signal<Compagnie[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);
  editPasswordVisible = signal(false);
  visiblePasswordRows = signal<Set<number>>(new Set());

  // FormGroup du mode MODIFICATION. Validators = règles des champs (obligatoire, format email).
  // Le mot de passe y est facultatif : vide = on garde l'ancien.
  // Ces règles guident seulement l'utilisateur : le serveur refait ses vérifications.
  compagnieForm = this.fb.group({
    nomCompagnie: ['', Validators.required],
    numeroAgrement: [''],
    nom: ['', Validators.required],
    prenom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telephone: ['', Validators.required],
    motDePasse: [''],
  });

  // FormArray : une liste de formulaires, un par compagnie à créer (bouton « Ajouter une autre compagnie »).
  rows = this.fb.array([this.createRow()]);

  // Pagination locale : 10 lignes par page. computed() recalcule automatiquement le nombre de pages,
  // la page courante (jamais au-delà de la dernière) et les lignes à afficher.
  readonly pageSize = 10;
  page = signal(1);
  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  pageItems = computed(() => this.filtered().slice((this.currentPage() - 1) * this.pageSize, this.currentPage() * this.pageSize));

  /** Boutons Précédent / Suivant : change de page sans sortir des bornes 1..totalPages. */
  goToPage(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  /**
   * Au chargement : charge les compagnies. À chaque frappe dans la recherche,
   * on revient à la page 1 et on refiltre. (valueChanges est un Observable, subscribe = « à chaque valeur, fais ceci ».)
   */
  ngOnInit(): void {
    this.loadCompagnies();
    this.searchCtrl.valueChanges.subscribe(() => { this.page.set(1); this.applyFilter(); });
  }

  /** Fabrique un formulaire vide pour une compagnie à créer ; ici le mot de passe est obligatoire. */
  private createRow(): FormGroup {
    return this.fb.group({
      nomCompagnie: ['', Validators.required],
      numeroAgrement: [''],
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', Validators.required],
      motDePasse: ['', Validators.required],
    });
  }

  // Ajoute / retire un bloc de compagnie dans le formulaire de création multiple.
  addRow(): void { this.rows.push(this.createRow()); }

  removeRow(index: number): void { this.rows.removeAt(index); }

  // Affiche ou cache le mot de passe (modale de modification, puis bloc n° index en création).
  toggleEditPassword(): void { this.editPasswordVisible.update(visible => !visible); }

  toggleRowPassword(index: number): void {
    this.visiblePasswordRows.update(visibleRows => {
      const next = new Set(visibleRows);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  /** GET /api/admin/compagnies : remplit la liste puis applique la recherche. Erreur → notification. */
  private loadCompagnies(): void {
    this.api.get<Compagnie[]>('/admin/compagnies').subscribe({
      next: (d) => { this.compagnies.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  /** Recherche locale sur le nom de la compagnie, l'email ou le nom du responsable. */
  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.compagnies().filter(c =>
      c.nomCompagnie.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.nom.toLowerCase().includes(q)
    ));
  }

  /**
   * Ouvre la modale. Avec une compagnie (bouton crayon) : mode modification, formulaire pré-rempli,
   * mot de passe vide. Sans argument (bouton « Ajouter ») : mode création avec un seul bloc vide.
   */
  openModal(c?: Compagnie): void {
    this.editId = c?.id || null;
    this.editPasswordVisible.set(false);
    this.visiblePasswordRows.set(new Set());
    if (c) {
      this.compagnieForm.patchValue({
        nomCompagnie: c.nomCompagnie, numeroAgrement: c.numeroAgrement || '',
        nom: c.nom, prenom: c.prenom, email: c.email, telephone: c.telephone, motDePasse: '',
      });
    } else {
      this.rows = this.fb.array([this.createRow()]);
    }
    this.showModal = true;
  }

  /** Ferme la modale et sort du mode modification. */
  closeModal(): void { this.showModal = false; this.editId = null; }

  /**
   * Bouton « Créer » / « Modifier ».
   * - Modification : PUT /api/admin/compagnies/{id} avec le formulaire, puis recharge la liste.
   * - Création : si un bloc est incomplet, on marque les champs en rouge et on s'arrête.
   *   Sinon on envoie un POST /api/admin/compagnies PAR compagnie. On compte les réussites
   *   et les échecs ; quand toutes les réponses sont revenues, finishBatch() fait le bilan.
   *   Si le serveur refuse (ex. email déjà utilisé), on garde son message pour l'afficher.
   */
  saveCompagnie(): void {
    if (this.editId) {
      if (this.compagnieForm.invalid) return;
      this.saving.set(true);
      this.api.put(`/admin/compagnies/${this.editId}`, this.compagnieForm.value).subscribe({
        next: () => { this.saving.set(false); this.closeModal(); this.loadCompagnies(); this.notify.success('Compagnie modifiee'); },
        error: () => { this.saving.set(false); this.notify.error("Erreur lors de l'enregistrement"); },
      });
      return;
    }

    if (this.rows.invalid) {
      this.rows.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const items = this.rows.controls.map((c) => c.value);
    const failureMessages: string[] = [];
    let done = 0;
    let failed = 0;
    items.forEach((item) => {
      this.api.post('/admin/compagnies', item).subscribe({
        next: () => { done += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
        error: (e) => {
          failed += 1;
          if (e?.error?.message) failureMessages.push(e.error.message);
          if (done + failed === items.length) this.finishBatch(items.length, failed, failureMessages[0]);
        },
      });
    });
  }

  /**
   * Bilan de la création multiple : ferme la modale, recharge la liste et affiche
   * « 3 compagnie(s) créée(s) » ou un avertissement avec le nombre d'échecs et le premier message d'erreur.
   */
  private finishBatch(total: number, failed: number, errorMessage?: string): void {
    this.saving.set(false);
    this.closeModal();
    this.loadCompagnies();
    const success = total - failed;
    if (failed === 0) {
      this.notify.success(`${success} compagnie(s) creee(s) avec succes`);
    } else {
      this.notify.warning(`${success} compagnie(s) creee(s), ${failed} echec(s)${errorMessage ? ` : ${errorMessage}` : ''}`);
    }
  }

  /**
   * Bouton cadenas : suspend ou réactive le compte de la compagnie.
   * On passe par PUT /api/admin/utilisateurs/{id} avec { actif: true/false }, car la compagnie est un utilisateur.
   * Un compte suspendu ne peut plus se connecter (règle appliquée par le serveur).
   */
  toggleActif(c: Compagnie): void {
    this.api.put(`/admin/utilisateurs/${c.id}`, { actif: !c.actif }).subscribe({
      next: () => { this.loadCompagnies(); this.notify.success(c.actif ? 'Compagnie suspendue' : 'Compagnie activee'); },
      error: () => this.notify.error('Erreur'),
    });
  }

  /** Bouton poubelle : confirmation, puis DELETE /api/admin/compagnies/{id} et rechargement. */
  deleteCompagnie(id: number): void {
    if (!confirm('Supprimer cette compagnie ?')) return;
    this.api.delete(`/admin/compagnies/${id}`).subscribe({
      next: () => { this.loadCompagnies(); this.notify.success('Compagnie supprimee'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }
}