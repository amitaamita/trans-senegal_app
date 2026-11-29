import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Écran « Trajets » côté administrateur : tableau de tous les trajets du système (toutes compagnies),
 * recherche, création, modification et suppression.
 * ATTENTION : ce composant n'a PAS d'adresse dans app.routes.ts et n'est inclus dans aucun autre écran.
 * Il existe dans le code mais n'est pas accessible aujourd'hui. La création « réelle » des trajets
 * se fait par la compagnie (écran /compagnie/trajets).
 * APPELLE LE SERVEUR : GET /api/admin/trajets, POST /api/admin/trajets, PUT /api/admin/trajets/{id},
 * DELETE /api/admin/trajets/{id}, et pour remplir les listes : GET /api/gares, GET /api/vehicules, GET /api/chauffeurs.
 * DANS LE PARCOURS : il permettrait à l'admin de corriger un trajet (ex. Dakar → Saint-Louis du 12/12 à 08:00).
 * C'est le serveur qui applique les vraies règles (véhicule ou chauffeur déjà pris, etc.).
 */

// Forme d'un trajet affiché dans le tableau.
interface Trajet {
  id: number; code: string; villeDepart: string; villeArrivee: string;
  dateDepart: string; prix: number; statut: string;
  compagnie?: { nom: string; };
  vehicule?: { immatriculation: string; };
  chauffeur?: { nom: string; prenom: string; };
}

// Formes simplifiées des éléments proposés dans les listes déroulantes du formulaire.
interface Gare { id: number; nom: string; ville: string; }
interface Vehicule { id: number; immatriculation: string; marque: string; modele: string; }
interface Chauffeur { id: number; nom: string; prenom: string; }

// Composant Angular = un morceau d'écran (classe TypeScript + gabarit HTML + styles).
@Component({
  selector: 'app-gestion-trajets-admin',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  // Gabarit inline : recherche, tableau des trajets avec badge de statut, et modale
  // avec le formulaire (gare de départ, gare d'arrivée, date/heure, prix, véhicule, chauffeur).
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🛣️ Trajets</h1>
          <p class="page-subtitle">Tous les trajets du système</p>
        </div>
        <button class="btn btn-primary" (click)="openModal()">
          <span style="margin-right:6px;">+</span> Ajouter un trajet
        </button>
      </div>

      <div class="search-bar stagger-2 animate-fade-in-up" style="opacity:0">
        <input type="text" class="form-control" placeholder="Rechercher un trajet..." [formControl]="searchCtrl" />
      </div>

      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Code</th><th>Départ</th><th>Arrivée</th><th>Date</th><th>Prix</th><th>Compagnie</th><th>Statut</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of filtered(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td><strong>{{ t.code }}</strong></td>
                <td>{{ t.villeDepart }}</td>
                <td>{{ t.villeArrivee }}</td>
                <td>{{ t.dateDepart | date:'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ t.prix | number:'1.0-0' }}</td>
                <td>{{ t.compagnie?.nom || '-' }}</td>
                <td><span class="badge" [ngClass]="getStatutClass(t.statut)">{{ getStatutLabel(t.statut) }}</span></td>
                <td class="actions-cell">
                  <button class="btn-icon" (click)="openModal(t)" title="Modifier">✏️</button>
                  <button class="btn-icon btn-danger" (click)="deleteTrajet(t.id)" title="Supprimer">🗑️</button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="8" class="empty-cell">Aucun trajet trouvé</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal -->
      <div class="modal-overlay" *ngIf="showModal" (click)="closeModal()">
        <div class="modal-content animate-scale-in" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editId ? 'Modifier le trajet' : 'Nouveau trajet' }}</h3>
            <button class="btn-close" (click)="closeModal()">✕</button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
            <div class="form-row">
              <div class="form-group">
                <label>Gare de départ</label>
                <select formControlName="gareDepartId" class="form-control">
                  <option value="">Sélectionner...</option>
                  <option *ngFor="let g of gares()" [value]="g.id">{{ g.nom }} ({{ g.ville }})</option>
                </select>
              </div>
              <div class="form-group">
                <label>Gare d'arrivée</label>
                <select formControlName="gareArriveeId" class="form-control">
                  <option value="">Sélectionner...</option>
                  <option *ngFor="let g of gares()" [value]="g.id">{{ g.nom }} ({{ g.ville }})</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label>Date et heure de départ</label>
              <input type="datetime-local" formControlName="dateDepart" class="form-control" />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Prix (FCFA)</label>
                <input type="number" formControlName="prix" class="form-control" placeholder="5000" />
              </div>
              <div class="form-group">
                <label>Véhicule</label>
                <select formControlName="vehiculeId" class="form-control">
                  <option value="">Sélectionner...</option>
                  <option *ngFor="let v of vehicules()" [value]="v.id">{{ v.immatriculation }} - {{ v.marque }}</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label>Chauffeur</label>
              <select formControlName="chauffeurId" class="form-control">
                <option value="">Sélectionner...</option>
                <option *ngFor="let c of chauffeurs()" [value]="c.id">{{ c.prenom }} {{ c.nom }}</option>
              </select>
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
    .page-container { max-width: 1400px; margin: 0 auto; padding: 32px 24px; }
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
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-secondary { background: rgba(0,0,0,0.06); color: var(--text-muted); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 20px; backdrop-filter: blur(4px); }
    .modal-content { background: var(--bg-card, #fff); border-radius: 20px; width: 100%; max-width: 620px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 64px rgba(0,0,0,0.2); }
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
// OnInit : permet d'avoir ngOnInit(), lancée au chargement de la page.
export class GestionTrajetsAdminComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // signal() : variable réactive, l'écran se met à jour tout seul quand sa valeur change.
  searchCtrl = this.fb.control('');
  trajets = signal<Trajet[]>([]);
  gares = signal<Gare[]>([]);
  vehicules = signal<Vehicule[]>([]);
  chauffeurs = signal<Chauffeur[]>([]);
  showModal = false;
  editId: number | null = null;
  saving = signal(false);

  // FormGroup : le formulaire. Validators : tous les champs obligatoires, prix au moins 1 FCFA.
  // Le bouton « Créer » reste grisé tant que le formulaire est invalide ; le serveur revérifie tout.
  form = this.fb.group({
    gareDepartId: ['', Validators.required], gareArriveeId: ['', Validators.required],
    dateDepart: ['', Validators.required], prix: [0, [Validators.required, Validators.min(1)]],
    vehiculeId: ['', Validators.required], chauffeurId: ['', Validators.required],
  });

  // Liste affichée après la recherche.
  filtered = signal<Trajet[]>([]);

  /**
   * Au chargement : charge les trajets, puis les gares, véhicules et chauffeurs pour les listes déroulantes
   * (erreurs ignorées : la liste restera simplement vide). Relance le filtre à chaque frappe dans la recherche.
   * subscribe() : « quand la réponse du serveur arrive, fais ceci ».
   */
  ngOnInit(): void {
    this.loadTrajets();
    this.api.get<Gare[]>('/gares').subscribe({ next: (d) => this.gares.set(d || []), error: () => {} });
    this.api.get<Vehicule[]>('/vehicules').subscribe({ next: (d) => this.vehicules.set(d || []), error: () => {} });
    this.api.get<Chauffeur[]>('/chauffeurs').subscribe({ next: (d) => this.chauffeurs.set(d || []), error: () => {} });
    this.searchCtrl.valueChanges.subscribe(() => this.applyFilter());
  }

  /** GET /api/admin/trajets : remplit le tableau. Erreur → notification. */
  private loadTrajets(): void {
    this.api.get<Trajet[]>('/admin/trajets').subscribe({
      next: (d) => { this.trajets.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  /** Recherche locale sur le code du trajet, la ville de départ ou la ville d'arrivée. */
  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.trajets().filter(t =>
      t.code.toLowerCase().includes(q) || t.villeDepart.toLowerCase().includes(q) || t.villeArrivee.toLowerCase().includes(q)
    ));
  }

  /**
   * Ouvre la modale. On garde l'id du trajet si on modifie (crayon), sinon null (création).
   * Attention : le formulaire est toujours remis à vide, même en modification
   * (les valeurs du trajet ne sont pas pré-remplies).
   */
  openModal(t?: Trajet): void {
    this.editId = t?.id || null;
    this.form.reset({ gareDepartId: '', gareArriveeId: '', dateDepart: '', prix: 0, vehiculeId: '', chauffeurId: '' });
    this.showModal = true;
  }

  /** Ferme la modale et sort du mode modification. */
  closeModal(): void { this.showModal = false; this.editId = null; }

  /**
   * Bouton « Créer » / « Modifier » : PUT /api/admin/trajets/{id} si editId, sinon POST /api/admin/trajets.
   * Succès : ferme, recharge, message. Erreur (ex. refus du serveur) : message d'erreur générique.
   * Remarque : closeModal() remet editId à null avant le message, donc il affiche toujours « Trajet créé ».
   */
  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const obs = this.editId
      ? this.api.put(`/admin/trajets/${this.editId}`, this.form.value)
      : this.api.post('/admin/trajets', this.form.value);
    obs.subscribe({
      next: () => { this.saving.set(false); this.closeModal(); this.loadTrajets(); this.notify.success(this.editId ? 'Trajet modifié' : 'Trajet créé'); },
      error: () => { this.saving.set(false); this.notify.error("Erreur lors de l'enregistrement"); },
    });
  }

  /** Bouton poubelle : confirmation puis DELETE /api/admin/trajets/{id} et rechargement. */
  deleteTrajet(id: number): void {
    if (!confirm('Supprimer ce trajet ?')) return;
    this.api.delete(`/admin/trajets/${id}`).subscribe({
      next: () => { this.loadTrajets(); this.notify.success('Trajet supprimé'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }

  /** Couleur du badge selon le statut : PLANIFIE = bleu, EN_COURS = vert, autre (TERMINE) = gris. */
  getStatutClass(s: string): string {
    if (s === 'PLANIFIE') return 'badge-info';
    if (s === 'EN_COURS') return 'badge-success';
    return 'badge-secondary';
  }

  /** Texte lisible du statut : PLANIFIE → « Planifié », EN_COURS → « En cours », TERMINE → « Terminé ». */
  getStatutLabel(s: string): string {
    const m: Record<string, string> = { PLANIFIE: 'Planifié', EN_COURS: 'En cours', TERMINE: 'Terminé' };
    return m[s] || s;
  }
}
