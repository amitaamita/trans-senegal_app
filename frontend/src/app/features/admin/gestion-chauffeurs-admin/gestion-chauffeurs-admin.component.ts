import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Chauffeur {
  id: number; nom: string; prenom: string; telephone: string;
  numeroPermis: string; email: string; disponible: boolean;
  dateExpirationPermis?: string;
  compagnie?: { nom: string; };
}

@Component({
  selector: 'app-gestion-chauffeurs-admin',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🧑‍✈️ Chauffeurs</h1>
          <p class="page-subtitle">Tous les chauffeurs du système</p>
        </div>
        <button class="btn btn-primary" (click)="openModal()">
          <span style="margin-right:6px;">+</span> Ajouter un chauffeur
        </button>
      </div>

      <div class="search-bar stagger-2 animate-fade-in-up" style="opacity:0">
        <input type="text" class="form-control" placeholder="Rechercher un chauffeur..." [formControl]="searchCtrl" />
      </div>

      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Nom</th><th>Prénom</th><th>Téléphone</th><th>N° Permis</th><th>Compagnie</th><th>Disponible</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of filtered(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td><strong>{{ c.nom }}</strong></td>
                <td>{{ c.prenom }}</td>
                <td>{{ c.telephone }}</td>
                <td>{{ c.numeroPermis }}</td>
                <td>{{ c.compagnie?.nom || '-' }}</td>
                <td>
                  <span class="badge" [ngClass]="c.disponible ? 'badge-success' : 'badge-danger'"
                    (click)="toggleDisponible(c)" style="cursor:pointer;">
                    {{ c.disponible ? '✓ Disponible' : '✗ Indisponible' }}
                  </span>
                </td>
                <td class="actions-cell">
                  <button class="btn-icon" (click)="openModal(c)" title="Modifier">✏️</button>
                  <button class="btn-icon btn-danger" (click)="deleteChauffeur(c.id)" title="Supprimer">🗑️</button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucun chauffeur trouvé</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le chauffeur' : 'Nouveau chauffeur' }}</h3>
            <button class="btn-close" (click)="closeModal()">✕</button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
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
  styles: [
`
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
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; display: inline-block; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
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
    .form-control { padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-body, #f5f5f5); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
  `],
})
export class GestionChauffeursAdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  searchCtrl = this.fb.control('');
  chauffeurs = signal<Chauffeur[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  form = this.fb.group({
    nom: ['', Validators.required], prenom: ['', Validators.required],
    email: [''], telephone: ['', Validators.required],
    numeroPermis: ['', Validators.required], dateExpirationPermis: [''],
  });

  filtered = signal<Chauffeur[]>([]);

  ngOnInit(): void {
    this.loadChauffeurs();
    this.searchCtrl.valueChanges.subscribe(() => this.applyFilter());
  }

  private loadChauffeurs(): void {
    this.api.get<Chauffeur[]>('/chauffeurs').subscribe({
      next: (d) => { this.chauffeurs.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.chauffeurs().filter(c =>
      c.nom.toLowerCase().includes(q) || c.prenom.toLowerCase().includes(q) || c.telephone.includes(q)
    ));
  }

  openModal(c?: Chauffeur): void {
    this.editId = c?.id || null;
    this.form.patchValue({
      nom: c?.nom || '', prenom: c?.prenom || '', email: c?.email || '',
      telephone: c?.telephone || '', numeroPermis: c?.numeroPermis || '',
      dateExpirationPermis: c?.dateExpirationPermis?.split('T')[0] || '',
    });
    this.showModal = true;
  }

  closeModal(): void { this.showModal = false; this.editId = null; }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const obs = this.editId
      ? this.api.put(`/chauffeurs/${this.editId}`, this.form.value)
      : this.api.post('/chauffeurs', this.form.value);
    obs.subscribe({
      next: () => { this.saving.set(false); this.closeModal(); this.loadChauffeurs(); this.notify.success(this.editId ? 'Chauffeur modifi\u00e9' : 'Chauffeur cr\u00e9\u00e9'); },
      error: () => { this.saving.set(false); this.notify.error("Erreur lors de l'enregistrement"); },
    });
  }

  deleteChauffeur(id: number): void {
    if (!confirm('Supprimer ce chauffeur ?')) return;
    this.api.delete(`/chauffeurs/${id}`).subscribe({
      next: () => { this.loadChauffeurs(); this.notify.success('Chauffeur supprim\u00e9'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }

  toggleDisponible(c: Chauffeur): void {
    this.api.put(`/chauffeurs/${c.id}`, { ...c, disponible: !c.disponible }).subscribe({
      next: () => this.loadChauffeurs(),
      error: () => this.notify.error('Erreur de mise \u00e0 jour'),
    });
  }
}
