import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Écran « Utilisateurs », adresse /admin/utilisateurs (rôle ADMINISTRATEUR).
 * L'admin y voit tous les comptes (passagers, compagnies, chauffeurs, administrateurs), 10 par page,
 * peut chercher par nom, prénom ou email, activer / désactiver un compte et le supprimer.
 * Il n'y a pas de création ici : les passagers s'inscrivent eux-mêmes, les compagnies sont créées
 * dans /admin/compagnies.
 * APPELLE LE SERVEUR : GET /api/admin/utilisateurs, PUT /api/admin/utilisateurs/{id}, DELETE /api/admin/utilisateurs/{id}.
 * DANS LE PARCOURS : par exemple, l'admin désactive le compte d'un passager qui abuse ;
 * c'est le serveur qui l'empêchera ensuite de se connecter.
 */

// Forme d'un compte utilisateur renvoyé par le serveur.
interface Utilisateur {
  id: number; nom: string; prenom: string; email: string;
  role: string; actif: boolean; dateCreation: string;
}

// Composant Angular = un morceau d'écran (classe TypeScript + gabarit HTML + styles).
@Component({
  selector: 'app-gestion-utilisateurs',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  // Gabarit inline : recherche, tableau paginé (badge de rôle, bouton Actif/Inactif cliquable,
  // bouton supprimer) et boutons Précédent / Suivant.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">people</span>Utilisateurs</h1>
          <p class="page-subtitle">Gérez les comptes utilisateurs</p>
        </div>
      </div>

      <div class="search-bar stagger-2 animate-fade-in-up" style="opacity:0">
        <input type="text" class="form-control" placeholder="Rechercher un utilisateur..." [formControl]="searchCtrl" />
      </div>

      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Nom</th><th>Prénom</th><th>Email</th><th>Rôle</th><th>Statut</th><th>Date création</th><th>Actions</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let u of pageItems(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td data-label="Nom"><strong>{{ u.nom }}</strong></td>
                <td data-label="Prénom">{{ u.prenom }}</td>
                <td data-label="Email">{{ u.email }}</td>
                <td data-label="Rôle"><span class="badge" [ngClass]="getRoleClass(u.role)">{{ getRoleLabel(u.role) }}</span></td>
                <td data-label="Statut">
                  <button class="toggle-badge" [class.active]="u.actif" (click)="toggleActif(u)">
                    {{ u.actif ? '● Actif' : '○ Inactif' }}
                  </button>
                </td>
                <td data-label="Date création">{{ u.dateCreation | date:'dd/MM/yyyy' }}</td>
                <td class="actions-cell" data-label="Actions">
                  <button class="btn-icon btn-danger" (click)="deleteUser(u.id)" title="Supprimer l'utilisateur" aria-label="Supprimer l'utilisateur">
                    <span class="material-icons">delete</span>
                  </button>
                </td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucun utilisateur trouvé</td></tr>
            </tbody>
          </table>
        </div>
        <div class="pagination" *ngIf="totalPages() > 1">
          <button class="btn-page" (click)="goToPage(page() - 1)" [disabled]="page() === 1">
            <span class="material-icons">chevron_left</span>Précédent
          </button>
          <span class="page-info">Page {{ page() }} / {{ totalPages() }}</span>
          <button class="btn-page" (click)="goToPage(page() + 1)" [disabled]="page() === totalPages()">
            Suivant<span class="material-icons">chevron_right</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 24px; }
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
    .badge { padding: 4px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-admin { background: rgba(156,39,176,0.12); color: var(--purple-text); }
    .badge-compagnie { background: rgba(26,115,232,0.12); color: var(--primary); }
    .badge-chauffeur { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-passager { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .toggle-badge { padding: 5px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-body); color: var(--text-muted); cursor: pointer; transition: all 0.2s; }
    .toggle-badge.active { background: rgba(0,200,83,0.1); border-color: rgba(0,200,83,0.3); color: var(--success-text); }
    .toggle-badge:hover { transform: scale(1.03); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px 18px; border-top: 1px solid var(--border-light); }
    .btn-page { display: inline-flex; align-items: center; gap: 2px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-page .material-icons { font-size: 18px; }
    .btn-page:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
    .btn-page:disabled { opacity: 0.45; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    @media (max-width: 768px) { .data-table.table-mobile-cards td.actions-cell { justify-content: flex-end; gap: 4px; } .data-table.table-mobile-cards td.actions-cell::before { margin-right: auto; } }
  `],
})
// OnInit : permet d'avoir ngOnInit(), lancée au chargement de la page.
export class GestionUtilisateursComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // searchCtrl : le champ de recherche. signal() : variable réactive, l'écran suit ses changements.
  // Pagination locale de 10 lignes : computed() recalcule le nombre de pages et les lignes visibles.
  searchCtrl = this.fb.control('');
  utilisateurs = signal<Utilisateur[]>([]);
  filtered = signal<Utilisateur[]>([]);
  readonly pageSize = 10;
  page = signal(1);
  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  pageItems = computed(() => this.filtered().slice((this.page() - 1) * this.pageSize, this.page() * this.pageSize));

  /** Au chargement : charge les comptes ; à chaque frappe dans la recherche, retour page 1 et nouveau filtre. */
  ngOnInit(): void {
    this.loadUsers();
    this.searchCtrl.valueChanges.subscribe(() => { this.page.set(1); this.applyFilter(); });
  }

  /** GET /api/admin/utilisateurs : remplit la liste puis applique le filtre. Erreur → notification. */
  private loadUsers(): void {
    this.api.get<Utilisateur[]>('/admin/utilisateurs').subscribe({
      next: (d) => { this.utilisateurs.set(d || []); this.applyFilter(); },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  /**
   * Filtre local sur le nom, le prénom ou l'email (ex. « diop » ou « @gmail »).
   * Si la page courante n'existe plus après le filtre, on revient sur la dernière page.
   */
  private applyFilter(): void {
    const q = (this.searchCtrl.value || '').toLowerCase();
    this.filtered.set(this.utilisateurs().filter(u =>
      u.nom.toLowerCase().includes(q) || u.prenom.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    ));
    this.page.set(Math.min(this.page(), this.totalPages()));
  }

  /** Boutons Précédent / Suivant, sans sortir des bornes. */
  goToPage(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  /**
   * Clic sur « Actif / Inactif » : renvoie le compte avec actif inversé par PUT /api/admin/utilisateurs/{id},
   * puis recharge la liste. Un compte inactif ne peut plus se connecter (contrôle fait par le serveur).
   */
  toggleActif(u: Utilisateur): void {
    this.api.put(`/admin/utilisateurs/${u.id}`, { ...u, actif: !u.actif }).subscribe({
      next: () => this.loadUsers(),
      error: () => this.notify.error('Erreur de mise à jour'),
    });
  }

  /** Bouton poubelle : confirmation, puis DELETE /api/admin/utilisateurs/{id} et rechargement. */
  deleteUser(id: number): void {
    if (!confirm('Supprimer cet utilisateur ?')) return;
    this.api.delete(`/admin/utilisateurs/${id}`).subscribe({
      next: () => { this.loadUsers(); this.notify.success('Utilisateur supprimé'); },
      error: () => this.notify.error('Erreur de suppression'),
    });
  }

  /** Classe CSS (couleur) du badge selon le rôle. */
  getRoleClass(r: string): string {
    const map: Record<string, string> = { ADMIN: 'badge-admin', ADMINISTRATEUR: 'badge-admin', COMPAGNIE: 'badge-compagnie', CHAUFFEUR: 'badge-chauffeur', PASSAGER: 'badge-passager' };
    return map[r] || 'badge-passager';
  }

  /** Texte lisible du rôle : COMPAGNIE → « Compagnie », ADMINISTRATEUR → « Administrateur »... */
  getRoleLabel(r: string): string {
    const map: Record<string, string> = { ADMIN: 'Administrateur', ADMINISTRATEUR: 'Administrateur', COMPAGNIE: 'Compagnie', CHAUFFEUR: 'Chauffeur', PASSAGER: 'Passager' };
    return map[r] || r;
  }
}
