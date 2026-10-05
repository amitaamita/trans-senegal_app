import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Vehicule {
  id: number; immatriculation: string; marque: string; modele: string;
  nbPlaces: number; type: string; annee: number;
  compagnie?: { nom: string; };
}

@Component({
  selector: 'app-gestion-vehicules-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🚌 Véhicules</h1>
          <p class="page-subtitle">Tous les véhicules du système</p>
        </div>
      </div>

      <!-- Search -->
      <div class="search-bar stagger-2 animate-fade-in-up" style="opacity:0">
        <input type="text" class="form-control" placeholder="Rechercher un véhicule..." [formControl]="searchCtrl" />\n      </div>

      <!-- Table -->
      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Immatriculation</th><th>Marque / Modèle</th><th>Places</th><th>Type</th><th>Année</th><th>Compagnie</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let v of filtered(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td><strong>{{ v.immatriculation }}</strong></td>
                <td>{{ v.marque }} {{ v.modele }}</td>
                <td>{{ v.nbPlaces }}</td>
                <td><span class="badge" [ngClass]="getTypeClass(v.type)">{{ getTypeLabel(v.type) }}</span></td>
                <td>{{ v.annee }}</td>
                <td>{{ v.compagnie?.nom || '-' }}</td>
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
            <div class="form-row">
              <div class="form-group">
                <label>Immatriculation</label>
                <input type="text" formControlName="immatriculation" class="form-control" />
              </div>
              <div class="form-group">
                <label>Marque</label>
                <input type="text" formControlName="marque" class="form-control" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Modèle</label>
                <input type="text" formControlName="modele" class="form-control" />
              </div>
              <div class="form-group">
                <label>Places</label>
                <input type="number" formControlName="nbPlaces" class="form-control" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Type</label>
                <select formControlName="type" class="form-control">
                  <option value="BUS">Bus</option>
                  <option value="MINIBUS">Minibus</option>
                  <option value="CAR">Car</option>
                </select>
              </div>
              <div class="form-group">
                <label>Année</label>
                <input type="number" formControlName="annee" class="form-control" />
              </div>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-outline" (click)="closeModal()">Annuler</button>
              <button type="submit" class="btn btn-primary" [disabled]="form.invalid || saving()">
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
    .badge-warning { background: rgba(255,152,0,0.12); color: #ff9800; }
    .badge-success { background: rgba(0,200,83,0.12); color: #00c853; }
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
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
export class GestionVehiculesAdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  searchCtrl = this.fb.control('');
  vehicules = signal<Vehicule[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  form = this.fb.group({
    immatriculation: ['', Validators.required], marque: ['', Validators.required],
    modele: [''], nbPlaces: [50, [Validators.required, Validators.min(1)]],
    type: ['BUS', Validators.required], annee: [2024],
  });

  filtered = signal<Vehicule[]>([]);

  ngOnInit(): void {
    this.loadVehicules();
    this.searchCtrl.valueChanges.subscribe(() => this.applyFilter());
  }

  private loadVehicules(): void {
    this.api.get<Vehicule[]>('/vehicules').subscribe({
      next: (d) => { this.vehicules.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.vehicules().filter(v =>
      v.immatriculation.toLowerCase().includes(q) || v.marque.toLowerCase().includes(q) || v.modele.toLowerCase().includes(q)
    ));
  }

  openModal(v?: Vehicule): void {
    this.editId = v?.id || null;
    this.form.patchValue({ immatriculation: v?.immatriculation || '', marque: v?.marque || '', modele: v?.modele || '', nbPlaces: v?.nbPlaces || 50, type: v?.type || 'BUS', annee: v?.annee || 2024 });
    this.showModal = true;
  }

  closeModal(): void { this.showModal = false; this.editId = null; }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const obs = this.editId ? this.api.put(`/vehicules/${this.editId}`, this.form.value) : this.api.post('/vehicules', this.form.value);
    obs.subscribe({
      next: () => { this.saving.set(false); this.closeModal(); this.loadVehicules(); this.notify.success(this.editId ? 'Véhicule modifié' : 'Véhicule créé'); },
      error: () => { this.saving.set(false); this.notify.error("Erreur lors de l'enregistrement"); },
    });
  }

  deleteVehicule(id: number): void {
    if (!confirm('Supprimer ce véhicule ?')) return;
    this.api.delete(`/vehicules/${id}`).subscribe({
      next: () => { this.loadVehicules(); this.notify.success('Véhicule supprimé'); },
      error: () => this.notify.error('Erreur de suppression'),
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
