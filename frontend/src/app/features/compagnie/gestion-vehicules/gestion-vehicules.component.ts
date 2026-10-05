import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Vehicule {
  id: number; immatriculation: string; marque: string; modele: string;
  nbPlaces: number; type: string; annee: number;
  chauffeur?: { prenom: string; nom: string; telephone?: string; adresse?: string; trajetCode?: string; };
}

@Component({
  selector: 'app-gestion-vehicules',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🚌 Gestion des véhicules</h1>
          <p class="page-subtitle">Gérez votre flotte de véhicules</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openModal()">
            <span style="margin-right:6px;">+</span> Ajouter un véhicule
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
            <div class="vehicle-icon">🚌</div>
            <span class="badge" [ngClass]="getTypeClass(v.type)">{{ getTypeLabel(v.type) }}</span>
          </div>
          <div class="vehicle-immat">{{ v.immatriculation }}</div>
          <div class="vehicle-model">{{ v.marque }} {{ v.modele }}</div>
          <div class="vehicle-details">
            <span>💺 {{ v.nbPlaces }} places</span>
            <span>📅 {{ v.annee }}</span>
          </div>
          <div class="vehicle-driver" *ngIf="v.chauffeur; else noDriver">
            <strong>🧑‍✈️ {{ v.chauffeur.prenom }} {{ v.chauffeur.nom }}</strong>
            <span *ngIf="v.chauffeur.telephone">📞 {{ v.chauffeur.telephone }}</span>
            <span *ngIf="v.chauffeur.adresse">📍 {{ v.chauffeur.adresse }}</span>
            <small *ngIf="v.chauffeur.trajetCode">Trajet : {{ v.chauffeur.trajetCode }}</small>
          </div>
          <ng-template #noDriver><div class="vehicle-driver empty-driver">Aucun chauffeur affecté</div></ng-template>
          <div class="vehicle-actions">
            <button class="btn btn-sm btn-outline" (click)="openModal(v)">✏️ Modifier</button>
            <button class="btn btn-sm btn-danger" (click)="deleteVehicule(v.id)">🗑️</button>
          </div>
        </div>

        <div class="empty-grid" *ngIf="!loading() && filteredVehicules().length === 0">
          <span style="font-size:48px;">🚌</span>
          <h3>{{ searchCtrl.value ? 'Aucun résultat' : 'Aucun véhicule' }}</h3>
          <p *ngIf="!searchCtrl.value">Commencez par ajouter un véhicule</p>
        </div>
      </div>

      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le véhicule' : 'Nouveau véhicule' }}</h3>
            <button class="btn-close" (click)="closeModal()">✕</button>
          </div>
          <form (ngSubmit)="save()" class="modal-form">
            <div [formGroup]="form" *ngIf="editId">
              <div class="form-group">
                <label>Immatriculation</label>
                <input type="text" formControlName="immatriculation" class="form-control" placeholder="DK-1234-A" />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Marque</label>
                  <input type="text" formControlName="marque" class="form-control" placeholder="Mercedes" />
                </div>
                <div class="form-group">
                  <label>Modèle</label>
                  <input type="text" formControlName="modele" class="form-control" placeholder="Sprinter" />
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Nombre de places</label>
                  <input type="number" formControlName="nbPlaces" class="form-control" />
                </div>
                <div class="form-group">
                  <label>Année</label>
                  <input type="number" formControlName="annee" class="form-control" />
                </div>
              </div>
              <div class="form-group">
                <label>Type</label>
                <select formControlName="type" class="form-control">
                  <option value="BUS">Bus</option>
                  <option value="MINIBUS">Minibus</option>
                  <option value="CAR">Car</option>
                </select>
              </div>
            </div>

            <div class="batch-rows" *ngIf="!editId">
              <div class="batch-row" *ngFor="let row of rows.controls; let i = index" [formGroup]="row">
                <div class="batch-row-header">
                  <span class="batch-row-title">Véhicule {{ i + 1 }}</span>
                  <button type="button" class="btn-icon btn-danger" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne">🗑️</button>
                </div>
                <div class="form-group">
                  <label>Immatriculation</label>
                  <input type="text" formControlName="immatriculation" class="form-control" placeholder="DK-1234-A" />
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Marque</label>
                    <input type="text" formControlName="marque" class="form-control" placeholder="Mercedes" />
                  </div>
                  <div class="form-group">
                    <label>Modèle</label>
                    <input type="text" formControlName="modele" class="form-control" placeholder="Sprinter" />
                  </div>
                </div>
                <div class="form-row">
                  <div class="form-group">
                    <label>Nombre de places</label>
                    <input type="number" formControlName="nbPlaces" class="form-control" />
                  </div>
                  <div class="form-group">
                    <label>Année</label>
                    <input type="number" formControlName="annee" class="form-control" />
                  </div>
                </div>
                <div class="form-group">
                  <label>Type</label>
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
              <button type="button" class="btn btn-primary" (click)="save()" [disabled]="(editId ? form.invalid : rows.invalid) || saving()">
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
    .vehicle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
    .vehicle-card { padding: 24px; transition: all 0.25s; }
    .vehicle-card:hover { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .vehicle-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .vehicle-icon { font-size: 28px; }
    .vehicle-immat { font-size: 20px; font-weight: 800; color: var(--text-primary); margin-bottom: 4px; }
    .vehicle-model { font-size: 14px; color: var(--text-secondary); margin-bottom: 14px; }
    .vehicle-details { display: flex; gap: 16px; font-size: 13px; color: var(--text-secondary); margin-bottom: 16px; }
    .vehicle-driver { display: flex; flex-direction: column; gap: 4px; min-height: 70px; margin-bottom: 16px; padding: 10px 12px; border: 1px solid var(--border-light, #e8eaed); border-radius: 10px; color: var(--text-secondary); font-size: 12px; }
    .vehicle-driver strong { color: var(--text-primary); font-size: 13px; }
    .vehicle-driver small { color: var(--text-secondary); }
    .empty-driver { justify-content: center; color: var(--text-secondary); font-style: italic; }
    .vehicle-actions { display: flex; gap: 8px; }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .badge-warning { background: rgba(255,152,0,0.12); color: #ff9800; }
    .badge-success { background: rgba(0,200,83,0.12); color: #00c853; }
    .empty-grid { grid-column: 1 / -1; text-align: center; padding: 60px 20px; }
    .empty-grid h3 { color: var(--text-primary); margin: 10px 0 6px; }
    .empty-grid p { color: var(--text-muted); }
    .batch-rows { display: flex; flex-direction: column; gap: 18px; }
    .batch-row { border: 1.5px solid var(--border-light, #e8eaed); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .batch-row-header { display: flex; justify-content: space-between; align-items: center; }
    .batch-row-title { font-size: 13px; font-weight: 700; color: var(--text-secondary); }
    .add-row-btn { align-self: flex-start; }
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
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-elevated, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control option { background: var(--bg-elevated, #fff); color: var(--text-primary); }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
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

  loading = signal(true);
  saving = signal(false);
  vehicules = signal<Vehicule[]>([]);
  searchCtrl = this.fb.control('');
  showModal = false;
  editId: number | null = null;

  form = this.fb.group({
    immatriculation: ['', Validators.required],
    marque: ['', Validators.required],
    modele: ['', Validators.required],
    nbPlaces: [50, [Validators.required, Validators.min(1)]],
    type: ['BUS', Validators.required],
    annee: [2024],
  });

  rows = this.fb.array([this.createRow()]);

  ngOnInit(): void {
    this.reload();
  }

  filteredVehicules(): Vehicule[] {
    const query = (this.searchCtrl.value || '').trim().toLocaleLowerCase();
    if (!query) return this.vehicules();
    return this.vehicules().filter((vehicule) =>
      [vehicule.immatriculation, vehicule.marque, vehicule.modele, vehicule.type, vehicule.annee, vehicule.nbPlaces]
        .some((value) => String(value).toLocaleLowerCase().includes(query))
    );
  }

  private createRow(): FormGroup {
    return this.fb.group({
      immatriculation: ['', Validators.required],
      marque: ['', Validators.required],
      modele: ['', Validators.required],
      nbPlaces: [50, [Validators.required, Validators.min(1)]],
      type: ['BUS', Validators.required],
      annee: [2024],
    });
  }

  addRow(): void { this.rows.push(this.createRow()); }

  removeRow(index: number): void { this.rows.removeAt(index); }

  openModal(v?: Vehicule): void {
    this.editId = v?.id || null;
    if (v) {
      this.form.patchValue({
        immatriculation: v.immatriculation, marque: v.marque, modele: v.modele,
        nbPlaces: v.nbPlaces, type: v.type, annee: v.annee,
      });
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
      this.api.put(`/compagnie/vehicules/${this.editId}`, this.form.value).subscribe({
        next: () => { this.saving.set(false); this.closeModal(); this.reload(); this.notify.success('Véhicule modifié'); },
        error: (error) => { this.saving.set(false); this.notify.error(this.getErrorMessage(error)); },
      });
      return;
    }

    if (this.rows.invalid) {
      this.rows.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const items = this.rows.controls.map((c) => c.value);
    this.saveBatch(items, 0, []);
  }

  private saveBatch(items: ReturnType<typeof this.rows.controls.map>, index: number, errors: string[]): void {
    if (index >= items.length) {
      this.finishBatch(items.length, errors);
      return;
    }

    this.api.post('/compagnie/vehicules', items[index]).subscribe({
      next: () => this.saveBatch(items, index + 1, errors),
      error: (error) => this.saveBatch(items, index + 1, [...errors, this.getErrorMessage(error)]),
    });
  }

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

  private getErrorMessage(error: any): string {
    return error?.error?.message || "Erreur lors de l'enregistrement du véhicule";
  }

  deleteVehicule(id: number): void {
    if (!confirm('Supprimer ce véhicule ?')) return;
    this.api.delete(`/compagnie/vehicules/${id}`).subscribe({
      next: () => { this.reload(); this.notify.success('Véhicule supprimé'); },
      error: (error) => this.notify.error(error?.error?.message || 'Erreur de suppression'),
    });
  }

  private reload(): void {
    this.api.get<Vehicule[]>('/compagnie/vehicules').subscribe({
      next: (d) => { this.vehicules.set(d || []); this.loading.set(false); },
      error: () => { this.loading.set(false); this.notify.error('Erreur de chargement'); },
    });
  }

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