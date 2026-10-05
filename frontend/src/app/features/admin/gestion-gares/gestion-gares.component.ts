import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Gare {
  id: number; nom: string; ville: string; adresse: string;
  latitude: number; longitude: number;
}

@Component({
  selector: 'app-gestion-gares',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🚉 Gestion des gares</h1>
          <p class="page-subtitle">Gérez les gares routières</p>
        </div>
        <button class="btn btn-primary" (click)="openModal()">
          <span style="margin-right:6px;">+</span> Ajouter une gare
        </button>
      </div>

      <!-- Search -->
      <div class="search-bar stagger-2 animate-fade-in-up" style="opacity:0">
        <input type="text" class="form-control" placeholder="Filtrer par ville..." [formControl]="searchCtrl" />
      </div>

      <!-- Table -->
      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Nom</th><th>Ville</th><th>Adresse</th><th>Latitude</th><th>Longitude</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let g of filtered(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td><strong>{{ g.nom }}</strong></td>
                <td>{{ g.ville }}</td>
                <td>{{ g.adresse }}</td>
                <td>{{ g.latitude }}</td>
                <td>{{ g.longitude }}</td>
                <td class="actions-cell">
                  <button class="btn-icon" (click)="openModal(g)" title="Modifier">✏️</button>
                  <button class="btn-icon btn-danger" (click)="deleteGare(g.id)" title="Supprimer">🗑️</button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="6" class="empty-cell">Aucune gare trouvée</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier la gare' : 'Nouvelle gare' }}</h3>
            <button class="btn-close" (click)="closeModal()">✕</button>
          </div>
          <form (ngSubmit)="save()" class="modal-form">
            <div [formGroup]="form" *ngIf="editId">
              <div class="form-row">
                <div class="form-group">
                  <label>Nom</label>
                  <input type="text" formControlName="nom" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Ville</label>
                  <input type="text" formControlName="ville" class="form-control" />
                </div>
              </div>
              <div class="form-group">
                <label>Adresse</label>
                <input type="text" formControlName="adresse" class="form-control" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Latitude</label>
                  <input type="number" step="any" formControlName="latitude" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Longitude</label>
                  <input type="number" step="any" formControlName="longitude" class="form-control" />
                </div>
              </div>
            </div>

            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of rows.controls; let i = index" [formGroup]="row">
                <div class="batch-row-header">
                  <span class="batch-row-title">Gare {{ i + 1 }}</span>
                  <button type="button" class="btn-icon btn-danger" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne">🗑️</button>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Nom</label>
                    <input type="text" formControlName="nom" class="form-control" />
                  </div>
                  <div class="form-group">
                    <label>Ville</label>
                    <input type="text" formControlName="ville" class="form-control" />
                  </div>
                </div>
                <div class="form-group">
                  <label>Adresse</label>
                  <input type="text" formControlName="adresse" class="form-control" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Latitude</label>
                    <input type="number" step="any" formControlName="latitude" class="form-control" />
                  </div>
                  <div class="form-group">
                    <label>Longitude</label>
                    <input type="number" step="any" formControlName="longitude" class="form-control" />
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-outline add-row-btn" (click)="addRow()">+ Ajouter une autre gare</button>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="(editId ? form.invalid : rows.invalid) || saving()">
                <span *ngIf="saving()" class="mini-spinner"></span>
                {{ editId ? 'Modifier' : (rows.length > 1 ? 'Créer ' + rows.length + ' gares' : 'Créer') }}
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
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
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
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
export class GestionGaresComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  searchCtrl = this.fb.control('');
  gares = signal<Gare[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  form = this.fb.group({
    nom: ['', Validators.required], ville: ['', Validators.required],
    adresse: [''], latitude: [0], longitude: [0],
  });

  rows = this.fb.array([this.createRow()]);

  filtered = signal<Gare[]>([]);

  ngOnInit(): void {
    this.loadGares();
    this.searchCtrl.valueChanges.subscribe(() => this.applyFilter());
  }

  private createRow(): FormGroup {
    return this.fb.group({
      nom: ['', Validators.required], ville: ['', Validators.required],
      adresse: [''], latitude: [0], longitude: [0],
    });
  }

  addRow(): void { this.rows.push(this.createRow()); }

  removeRow(index: number): void { this.rows.removeAt(index); }

  private loadGares(): void {
    this.api.get<Gare[]>('/gares').subscribe({
      next: (d) => { this.gares.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.gares().filter(g => g.ville.toLowerCase().includes(q) || g.nom.toLowerCase().includes(q)));
  }

  openModal(g?: Gare): void {
    this.editId = g?.id || null;
    if (g) {
      this.form.patchValue({ nom: g.nom, ville: g.ville, adresse: g.adresse, latitude: g.latitude, longitude: g.longitude });
    } else {
      this.rows = this.fb.array([this.createRow()]);
    }
    this.showModal = true;
  }

  closeModal(): void { this.showModal = false; this.editId = null; }

  save(): void {
    if (this.editId) {
      if (this.form.invalid) return;
      this.saving.set(true);
      this.api.put(`/gares/${this.editId}`, this.form.value).subscribe({
        next: () => { this.saving.set(false); this.closeModal(); this.loadGares(); this.notify.success('Gare modifiée'); },
        error: (e) => { this.saving.set(false); console.error('Erreur gare:', e); this.notify.error(e?.error?.details ? JSON.stringify(e.error.details) : e?.error?.message || "Erreur lors de l'enregistrement"); },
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
      this.api.post('/gares', item).subscribe({
        next: () => { done += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
        error: () => { failed += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
      });
    });
  }

  private finishBatch(total: number, failed: number): void {
    this.saving.set(false);
    this.closeModal();
    this.loadGares();
    const success = total - failed;
    if (failed === 0) {
      this.notify.success(`${success} gare(s) créée(s) avec succès`);
    } else {
      this.notify.warning(`${success} gare(s) créée(s), ${failed} échec(s)`);
    }
  }

  deleteGare(id: number): void {
    if (!confirm('Supprimer cette gare ?')) return;
    this.api.delete(`/gares/${id}`).subscribe({
      next: () => { this.loadGares(); this.notify.success('Gare supprimée'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }
}
