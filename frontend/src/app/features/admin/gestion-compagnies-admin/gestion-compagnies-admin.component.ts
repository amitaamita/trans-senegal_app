import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Compagnie {
  id: number; nom: string; prenom: string; email: string; telephone: string;
  nomCompagnie: string; numeroAgrement: string; actif: boolean; role: string;
}

@Component({
  selector: 'app-gestion-compagnies-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Gestion des compagnies</h1>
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
          <table class="data-table">
            <thead>
              <tr><th>Nom compagnie</th><th>Agrement</th><th>Responsable</th><th>Email</th><th>Telephone</th><th>Statut</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of filtered()">
                <td><strong>{{ c.nomCompagnie }}</strong></td>
                <td>{{ c.numeroAgrement || '-' }}</td>
                <td>{{ c.prenom }} {{ c.nom }}</td>
                <td>{{ c.email }}</td>
                <td>{{ c.telephone }}</td>
                <td>
                  <span class="badge" [ngClass]="c.actif ? 'badge-success' : 'badge-danger'">
                    {{ c.actif ? 'Actif' : 'Suspendu' }}
                  </span>
                </td>
                <td class="actions-cell">
                  <button class="btn-icon" (click)="openModal(c)" title="Modifier">&#9998;</button>
                  <button class="btn-icon" (click)="toggleActif(c)" [title]="c.actif ? 'Suspendre' : 'Activer'">{{ c.actif ? '&#128274;' : '&#128275;' }}</button>
                  <button class="btn-icon btn-danger" (click)="deleteCompagnie(c.id)" title="Supprimer">&#128465;</button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucune compagnie trouvee</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier la compagnie' : 'Nouvelle compagnie' }}</h3>
            <button class="btn-close" (click)="closeModal()">&#10005;</button>
          </div>
          <form (ngSubmit)="saveCompagnie()" class="modal-form">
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
            </div>

            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of rows.controls; let i = index" [formGroup]="row">
                <div class="batch-row-header">
                  <span class="batch-row-title">Compagnie {{ i + 1 }}</span>
                  <button type="button" class="btn-icon btn-danger" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne">🗑️</button>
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
                  <input type="password" formControlName="motDePasse" class="form-control" />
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
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-body, #f8f8f8); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: rgba(26,115,232,0.02); }
    .actions-cell { white-space: nowrap; }
    .btn-icon { background: none; border: none; cursor: pointer; padding: 6px 8px; border-radius: 8px; font-size: 16px; transition: all 0.2s; }
    .btn-icon:hover { background: var(--bg-body, #f0f0f0); }
    .btn-icon.btn-danger:hover { background: rgba(244,67,54,0.1); }
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: #00c853; }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 600px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 24px 28px; border-bottom: 1px solid var(--border-light, #e8eaed); }
    .modal-header h3 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text-primary); }
    .btn-close { background: none; border: none; font-size: 20px; cursor: pointer; color: var(--text-muted); padding: 4px 8px; border-radius: 8px; }
    .btn-close:hover { background: var(--bg-body, #f0f0f0); }
    .modal-form { padding: 24px 28px; display: flex; flex-direction: column; gap: 16px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-body, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .batch-rows { display: flex; flex-direction: column; gap: 18px; }
    .batch-row { border: 1.5px solid var(--border-light, #e8eaed); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .batch-row-header { display: flex; justify-content: space-between; align-items: center; }
    .batch-row-title { font-size: 13px; font-weight: 700; color: var(--text-secondary); }
    .add-row-btn { align-self: flex-start; }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
export class GestionCompagniesAdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  searchCtrl = this.fb.control('');
  compagnies = signal<Compagnie[]>([]);
  filtered = signal<Compagnie[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  compagnieForm = this.fb.group({
    nomCompagnie: ['', Validators.required],
    numeroAgrement: [''],
    nom: ['', Validators.required],
    prenom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telephone: ['', Validators.required],
    motDePasse: [''],
  });

  rows = this.fb.array([this.createRow()]);

  ngOnInit(): void {
    this.loadCompagnies();
    this.searchCtrl.valueChanges.subscribe(() => this.applyFilter());
  }

  private createRow(): FormGroup {
    return this.fb.group({
      nomCompagnie: ['', Validators.required],
      numeroAgrement: [''],
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', Validators.required],
      motDePasse: [''],
    });
  }

  addRow(): void { this.rows.push(this.createRow()); }

  removeRow(index: number): void { this.rows.removeAt(index); }

  private loadCompagnies(): void {
    this.api.get<Compagnie[]>('/admin/compagnies').subscribe({
      next: (d) => { this.compagnies.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.compagnies().filter(c =>
      c.nomCompagnie.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.nom.toLowerCase().includes(q)
    ));
  }

  openModal(c?: Compagnie): void {
    this.editId = c?.id || null;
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

  closeModal(): void { this.showModal = false; this.editId = null; }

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
    let done = 0;
    let failed = 0;
    items.forEach((item) => {
      this.api.post('/admin/compagnies', item).subscribe({
        next: () => { done += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
        error: () => { failed += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
      });
    });
  }

  private finishBatch(total: number, failed: number): void {
    this.saving.set(false);
    this.closeModal();
    this.loadCompagnies();
    const success = total - failed;
    if (failed === 0) {
      this.notify.success(`${success} compagnie(s) creee(s) avec succes`);
    } else {
      this.notify.warning(`${success} compagnie(s) creee(s), ${failed} echec(s)`);
    }
  }

  toggleActif(c: Compagnie): void {
    this.api.put(`/admin/utilisateurs/${c.id}`, { actif: !c.actif }).subscribe({
      next: () => { this.loadCompagnies(); this.notify.success(c.actif ? 'Compagnie suspendue' : 'Compagnie activee'); },
      error: () => this.notify.error('Erreur'),
    });
  }

  deleteCompagnie(id: number): void {
    if (!confirm('Supprimer cette compagnie ?')) return;
    this.api.delete(`/admin/compagnies/${id}`).subscribe({
      next: () => { this.loadCompagnies(); this.notify.success('Compagnie supprimee'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }
}