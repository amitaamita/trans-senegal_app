import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, filter, map, of, switchMap } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Écran « Gestion des gares », adresse /admin/gares (rôle ADMINISTRATEUR).
 * L'admin y liste les gares routières (10 par page), filtre par ville ou par nom,
 * en crée une ou plusieurs d'un coup, les modifie et les supprime.
 * Chaque gare a une latitude et une longitude : elles servent à placer la gare sur la carte
 * et, côté chauffeur, à savoir vers où avance le bus (gare d'arrivée).
 * APPELLE LE SERVEUR : GET /api/gares, POST /api/gares, PUT /api/gares/{id}, DELETE /api/gares/{id}.
 * APPELLE AUSSI un service externe : Nominatim d'OpenStreetMap (https://nominatim.openstreetmap.org/search)
 * pour trouver automatiquement les coordonnées d'une gare à partir de son nom et de sa ville.
 * DANS LE PARCOURS : l'admin crée d'abord les gares (ex. « Gare routière des Baux Maraîchers » à Dakar,
 * « Gare routière » à Saint-Louis). Ensuite les compagnies choisissent ces gares quand elles créent un trajet.
 */

// Forme d'une gare.
interface Gare {
  id: number; nom: string; ville: string; adresse: string;
  latitude: number; longitude: number;
}

// Composant Angular = un morceau d'écran (classe TypeScript + gabarit HTML + styles).
@Component({
  selector: 'app-gestion-gares',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // Gabarit inline : filtre, tableau paginé des gares, modale avec un formulaire unique en modification
  // (editId) ou plusieurs blocs « Gare 1, Gare 2... » en création (rows).
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">location_on</span>Gestion des gares</h1>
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
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Nom</th><th>Ville</th><th>Adresse</th><th>Latitude</th><th>Longitude</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let g of pageItems(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td data-label="Nom"><strong>{{ g.nom }}</strong></td>
                <td data-label="Ville">{{ g.ville }}</td>
                <td data-label="Adresse">{{ g.adresse }}</td>
                <td data-label="Latitude">{{ g.latitude | number:'1.4-4' }}</td>
                <td data-label="Longitude">{{ g.longitude | number:'1.4-4' }}</td>
                <td class="actions-cell" data-label="Actions">
                  <button class="btn-icon" (click)="openModal(g)" title="Modifier la gare" aria-label="Modifier la gare">
                    <span class="material-icons">edit</span>
                  </button>
                  <button class="btn-icon btn-danger" (click)="deleteGare(g.id)" title="Supprimer la gare" aria-label="Supprimer la gare">
                    <span class="material-icons">delete</span>
                  </button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="6" class="empty-cell">Aucune gare trouvée</td></tr>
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
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier la gare' : 'Nouvelle gare' }}</h3>
            <button class="btn-close" (click)="closeModal()" title="Fermer" aria-label="Fermer"><span class="material-icons">close</span></button>
          </div>
          <form (submit)="$event.preventDefault(); save()" class="modal-form">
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
                  <button type="button" class="btn-icon btn-danger" *ngIf="rows.length > 1" (click)="removeRow(i)" title="Supprimer cette ligne" aria-label="Supprimer cette ligne"><span class="material-icons">delete</span></button>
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
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-secondary); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: rgba(26,115,232,0.02); }
    .actions-cell { white-space: nowrap; }
    .btn-icon { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; min-width: 36px; min-height: 36px; padding: 0; background: none; border: none; cursor: pointer; border-radius: 10px; color: var(--text-secondary); transition: all 0.2s; }
    .btn-icon .material-icons { font-size: 20px; }
    .btn-icon:hover { background: var(--bg-body); color: var(--primary); }
    .btn-icon.btn-danger { color: var(--danger); background: none; }
    .btn-icon.btn-danger:hover { background: var(--danger-light); color: var(--danger); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px 18px; border-top: 1px solid var(--border-light); }
    .btn-page { display: inline-flex; align-items: center; gap: 2px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-page .material-icons { font-size: 18px; }
    .btn-page:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
    .btn-page:disabled { opacity: 0.45; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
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
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; padding-top: 8px; }
    .batch-rows { display: flex; flex-direction: column; gap: 18px; }
    .batch-row { border: 1.5px solid var(--border-light, #e8eaed); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .batch-row-header { display: flex; justify-content: space-between; align-items: center; }
    .batch-row-title { font-size: 13px; font-weight: 700; color: var(--text-secondary); }
    .add-row-btn { align-self: flex-start; }
    .mini-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .page-header { flex-direction: column; align-items: flex-start; gap: 16px; } .form-row { grid-template-columns: 1fr; } }
    @media (max-width: 768px) { .data-table.table-mobile-cards td.actions-cell { justify-content: flex-end; gap: 4px; } .data-table.table-mobile-cards td.actions-cell::before { margin-right: auto; } }
  `],
})
// OnInit : permet d'avoir ngOnInit(), lancée au chargement de la page.
export class GestionGaresComponent implements OnInit {
  private api = inject(ApiService);
  // HttpClient direct (et pas ApiService) : pour appeler Nominatim, qui n'est pas notre serveur.
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // signal() : variable réactive, l'écran se met à jour tout seul quand sa valeur change.
  searchCtrl = this.fb.control('');
  gares = signal<Gare[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  // FormGroup du mode modification. Validators.required : nom et ville obligatoires.
  // Le serveur reste celui qui valide vraiment les données.
  form = this.fb.group({
    nom: ['', Validators.required], ville: ['', Validators.required],
    adresse: [''], latitude: [0], longitude: [0],
  });

  // FormArray : liste de formulaires, un par gare à créer.
  rows = this.fb.array([this.createRow()]);

  filtered = signal<Gare[]>([]);

  // Pagination locale : 10 gares par page ; computed() recalcule pages et lignes visibles automatiquement.
  readonly pageSize = 10;
  page = signal(1);
  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  pageItems = computed(() => this.filtered().slice((this.currentPage() - 1) * this.pageSize, this.currentPage() * this.pageSize));

  /** Boutons Précédent / Suivant, sans dépasser la première ni la dernière page. */
  goToPage(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  /** Au chargement : charge les gares ; à chaque frappe dans le filtre, retour page 1 et nouveau filtrage. */
  ngOnInit(): void {
    this.loadGares();
    this.searchCtrl.valueChanges.subscribe(() => { this.page.set(1); this.applyFilter(); });
  }

  /**
   * Fabrique un bloc de formulaire vide pour une nouvelle gare.
   * Astuce : on « écoute » le nom et la ville. 800 ms après la dernière frappe (debounceTime),
   * si la ville est remplie et que l'admin n'a pas tapé lui-même les coordonnées (dirty),
   * on interroge Nominatim et on remplit latitude / longitude tout seuls.
   * switchMap annule la recherche précédente si l'admin retape entre-temps.
   */
  private createRow(): FormGroup {
    const row = this.fb.group({
      nom: ['', Validators.required], ville: ['', Validators.required],
      adresse: [''], latitude: [0], longitude: [0],
    });
    // Latitude et longitude remplies automatiquement à partir du nom et de la ville de la gare
    row.valueChanges.pipe(
      map(v => ({ nom: (v.nom || '').trim(), ville: (v.ville || '').trim() })),
      distinctUntilChanged((a, b) => a.nom === b.nom && a.ville === b.ville),
      debounceTime(800),
      filter(v => !!v.ville && !row.controls['latitude'].dirty && !row.controls['longitude'].dirty),
      switchMap(v => this.geocoder(v.nom, v.ville)),
    ).subscribe(pos => {
      if (pos) row.patchValue({ latitude: pos.lat, longitude: pos.lon }, { emitEvent: false });
    });
    return row;
  }

  // Position réelle (OpenStreetMap) : la gare routière si elle se trouve bien dans cette ville, sinon le centre de la ville
  private geocoder(nom: string, ville: string): Observable<{ lat: number; lon: number } | null> {
    // memeVille : vérifie que le résultat trouvé est bien dans la ville tapée (et pas une homonyme ailleurs).
    // 1re recherche : la gare routière (type bus_station) au Sénégal (countrycodes: 'sn').
    // Si rien : 2e recherche, le centre de la ville. Coordonnées arrondies à 6 décimales.
    // En cas d'erreur réseau : null, et l'admin peut taper les coordonnées à la main.
    const url = 'https://nominatim.openstreetmap.org/search';
    const memeVille = (a: any) => [a?.city, a?.town, a?.village, a?.municipality]
      .some(x => !!x && x.toLowerCase() === ville.toLowerCase());
    const gare$ = this.http.get<any[]>(url, { params: { format: 'json', limit: '5', countrycodes: 'sn', addressdetails: '1', q: `${nom || 'Gare routière'}, ${ville}` } });
    const centreVille$ = this.http.get<any[]>(url, { params: { format: 'json', limit: '1', countrycodes: 'sn', city: ville } });
    return gare$.pipe(
      map(res => res.find(r => r.type === 'bus_station' && memeVille(r.address))),
      switchMap(gare => gare ? of(gare) : centreVille$.pipe(map(res => res[0]))),
      map(r => r ? { lat: Math.round(+r.lat * 1e6) / 1e6, lon: Math.round(+r.lon * 1e6) / 1e6 } : null),
      catchError(() => of(null)),
    );
  }

  // Ajoute / retire un bloc de gare dans le formulaire de création multiple.
  addRow(): void { this.rows.push(this.createRow()); }

  removeRow(index: number): void { this.rows.removeAt(index); }

  /** GET /api/gares : remplit la liste puis applique le filtre. Erreur → notification. */
  private loadGares(): void {
    this.api.get<Gare[]>('/gares').subscribe({
      next: (d) => { this.gares.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  /** Filtre local (sans serveur) sur la ville ou le nom de la gare. */
  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.gares().filter(g => g.ville.toLowerCase().includes(q) || g.nom.toLowerCase().includes(q)));
  }

  /**
   * Ouvre la modale : avec une gare (crayon) → modification, formulaire pré-rempli ;
   * sans argument (bouton « Ajouter ») → création avec un seul bloc vide.
   */
  openModal(g?: Gare): void {
    this.editId = g?.id || null;
    if (g) {
      this.form.patchValue({ nom: g.nom, ville: g.ville, adresse: g.adresse, latitude: g.latitude, longitude: g.longitude });
    } else {
      this.rows = this.fb.array([this.createRow()]);
    }
    this.showModal = true;
  }

  /** Ferme la modale et sort du mode modification. */
  closeModal(): void { this.showModal = false; this.editId = null; }

  /**
   * Corrige une erreur de saisie fréquente : le Sénégal est vers latitude +14 et longitude -17.
   * Si on a tapé une latitude négative entre 11 et 18, on la remet positive ;
   * si on a tapé une longitude positive entre 11 et 18, on la remet négative.
   */
  private normalizeCoords(val: any): any {
    const copy = { ...val };
    if (typeof copy.latitude === 'number' && copy.latitude < 0 && Math.abs(copy.latitude) >= 11 && Math.abs(copy.latitude) <= 18) {
      copy.latitude = Math.abs(copy.latitude);
    }
    if (typeof copy.longitude === 'number' && copy.longitude > 0 && copy.longitude >= 11 && copy.longitude <= 18) {
      copy.longitude = -Math.abs(copy.longitude);
    }
    return copy;
  }

  /**
   * Bouton « Créer » / « Modifier ».
   * - Modification : PUT /api/gares/{id} (coordonnées corrigées), puis recharge.
   *   En cas d'erreur on affiche le détail renvoyé par le serveur.
   * - Création : si un bloc est incomplet on s'arrête en marquant les champs ;
   *   sinon un POST /api/gares par gare, on compte réussites et échecs, puis finishBatch().
   */
  save(): void {
    if (this.editId) {
      if (this.form.invalid) return;
      this.saving.set(true);
      const payload = this.normalizeCoords(this.form.value);
      this.api.put(`/gares/${this.editId}`, payload).subscribe({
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
    const items = this.rows.controls.map((c) => this.normalizeCoords(c.value));
    let done = 0;
    let failed = 0;
    items.forEach((item) => {
      this.api.post('/gares', item).subscribe({
        next: () => { done += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
        error: () => { failed += 1; if (done + failed === items.length) this.finishBatch(items.length, failed); },
      });
    });
  }

  /** Bilan de la création multiple : ferme, recharge, et affiche « 2 gare(s) créée(s) » ou le nombre d'échecs. */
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

  /**
   * Bouton poubelle : confirmation, puis DELETE /api/gares/{id}.
   * Le serveur peut refuser (par exemple si la gare est utilisée par des trajets) : on affiche alors une erreur.
   */
  deleteGare(id: number): void {
    if (!confirm('Supprimer cette gare ?')) return;
    this.api.delete(`/gares/${id}`).subscribe({
      next: () => { this.loadGares(); this.notify.success('Gare supprimée'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }
}
