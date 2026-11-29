import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est l'écran « Réservations » de la compagnie, à l'adresse /compagnie/reservations (rôle COMPAGNIE).
 * Il affiche dans un tableau toutes les réservations faites par les passagers sur les trajets
 * de la compagnie : code, passager, téléphone, trajet, départ, place, montant, date d'achat, statut.
 * On peut filtrer par trajet, par période d'achat (du / au) et faire une recherche texte ; 10 lignes par page.
 * APPELLE LE SERVEUR : GET /api/compagnie/reservations (une seule fois, au chargement).
 * DANS LE PARCOURS : la compagnie consulte qui a réservé, par exemple combien de places sont vendues
 * sur le Dakar → Touba de samedi. Cet écran est en lecture seule : on ne modifie rien ici.
 * Le serveur ne renvoie que les réservations CONFIRMÉES (payées) des trajets de la compagnie connectée ;
 * les réservations en attente de paiement n'apparaissent donc pas ici. Les filtres, eux,
 * sont appliqués dans le navigateur sur la liste déjà reçue.
 */

// Forme d'une réservation telle qu'on l'utilise dans le tableau (après « nettoyage » de la réponse du serveur).
interface Reservation {
  id: number; code: string; passager: string; telephone: string; trajet: string;
  place: string; montant: number; dateCreation: string; statut: string;
  dateDepartTrajet: string; heureDepartTrajet: string;
  trajetId?: number;
}

// Un choix de la liste déroulante « Tous les trajets » (id du trajet + texte affiché).
interface TrajetOption { id: number; label: string; }

/*
 * @Component : déclare un « composant » Angular, un morceau d'écran qui regroupe
 * un gabarit HTML, des styles et une classe TypeScript qui contient la logique.
 */
@Component({
  selector: 'app-reservations-compagnie',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  // Gabarit HTML inline : la ligne des filtres, le tableau des réservations de la page courante
  // (pageItems()) et les boutons Précédent / Suivant de la pagination.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">receipt_long</span>Réservations</h1>
          <p class="page-subtitle">Toutes les réservations de votre compagnie</p>
        </div>
      </div>

      <!-- Filters -->
      <div class="filters-row stagger-2 animate-fade-in-up" style="opacity:0">
        <div class="form-group" style="margin-bottom:0;">
          <select class="form-control" [formControl]="trajetFilter">
            <option value="">Tous les trajets</option>
            <option *ngFor="let t of trajetOptions" [value]="t.id">{{ t.label }}</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <input type="date" class="form-control" [formControl]="dateFrom" placeholder="Du" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <input type="date" class="form-control" [formControl]="dateTo" placeholder="Au" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <input type="text" class="form-control" [formControl]="searchCtrl" placeholder="Rechercher..." />
        </div>
      </div>

      <!-- Table -->
      <div class="card table-card stagger-3 animate-fade-in-up" style="opacity:0">
        <div class="table-wrap">
          <table class="data-table table-mobile-cards">
            <thead>
              <tr><th>Code</th><th>Passager</th><th>Téléphone</th><th>Trajet</th><th>Départ du trajet</th><th>Place</th><th>Montant</th><th>Date et heure d'achat</th><th>Statut</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of pageItems(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td data-label="Code" class="nowrap"><strong>{{ r.code }}</strong></td>
                <td data-label="Passager">{{ r.passager }}</td>
                <td data-label="Téléphone">{{ r.telephone }}</td>
                <td data-label="Trajet">{{ r.trajet }}</td>
                <td data-label="Départ du trajet">{{ formatDepartTrajet(r.dateDepartTrajet, r.heureDepartTrajet) }}</td>
                <td data-label="Place">{{ r.place }}</td>
                <td data-label="Montant" class="nowrap">{{ formatMontant(r.montant) }}</td>
                <td data-label="Date et heure d'achat">{{ r.dateCreation | date:'dd/MM/yyyy à HH:mm' }}</td>
                <td data-label="Statut"><span class="badge" [ngClass]="getStatutClass(r.statut)">{{ getStatutLabel(r.statut) }}</span></td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="9" class="empty-cell">Aucune réservation trouvée</td></tr>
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
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 24px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .filters-row { display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
    .form-group { display: flex; flex-direction: column; gap: 4px; }
    .form-control { padding: 10px 16px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed); background: var(--bg-card, #fff); color: var(--text-primary); font-size: 14px; outline: none; transition: all 0.2s; min-width: 160px; }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .table-card { padding: 0; overflow: hidden; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .data-table th { text-align: left; padding: 14px 10px; color: var(--text-muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-secondary, #f8f8f8); }
    .data-table td { padding: 14px 10px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table td.nowrap, .badge { white-space: nowrap; }
    .data-table tr:hover td { background: var(--primary-light); }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .badge-warning { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-danger { background: rgba(244,67,54,0.12); color: var(--danger); }
    .badge-info { background: rgba(26,115,232,0.12); color: var(--primary); }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 14px 18px; border-top: 1px solid var(--border-light); }
    .btn-page { display: inline-flex; align-items: center; gap: 2px; padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-page .material-icons { font-size: 18px; }
    .btn-page:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
    .btn-page:disabled { opacity: 0.45; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); font-weight: 600; }
    @media (max-width: 768px) { .filters-row { flex-direction: column; } }
  `],
})
export class ReservationsCompagnieComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  // signal() : variable « réactive » ; quand sa valeur change (.set), l'écran se met à jour tout seul.
  // Ici : la liste complète des réservations reçues du serveur.
  reservations = signal<Reservation[]>([]);
  trajetOptions: TrajetOption[] = [];
  // Quatre champs de filtre (FormControl) : trajet choisi, date de début, date de fin, texte recherché.
  trajetFilter = this.fb.control('');
  dateFrom = this.fb.control('');
  dateTo = this.fb.control('');
  searchCtrl = this.fb.control('');

  // toSignal() transforme le flux des valeurs d'un champ (un Observable : valueChanges) en signal.
  // startWith('') donne une valeur de départ vide. Ainsi le calcul « filtered » ci-dessous
  // est relancé automatiquement à chaque frappe ou changement de filtre.
  private searchValue = toSignal(this.searchCtrl.valueChanges.pipe(startWith('')), { initialValue: '' });
  private trajetValue = toSignal(this.trajetFilter.valueChanges.pipe(startWith('')), { initialValue: '' });
  private dateFromValue = toSignal(this.dateFrom.valueChanges.pipe(startWith('')), { initialValue: '' });
  private dateToValue = toSignal(this.dateTo.valueChanges.pipe(startWith('')), { initialValue: '' });

  /*
   * computed() : une valeur calculée à partir d'autres signaux, recalculée toute seule quand ils changent.
   * Ici on applique les filtres l'un après l'autre :
   *  - recherche texte : dans le code, le passager, le téléphone, le trajet ou la place ;
   *  - trajet : on garde seulement les réservations de ce trajet ;
   *  - « du » / « au » : on compare la date d'achat (dateCreation) ; pour « au » on ajoute 23:59:59
   *    afin d'inclure toute la journée de fin.
   */
  filtered = computed(() => {
    let list = this.reservations();
    const q = (this.searchValue() || '').trim().toLowerCase();
    const tf = this.trajetValue();
    const df = this.dateFromValue();
    const dt = this.dateToValue();
    if (q) list = list.filter(r => [r.code, r.passager, r.telephone, r.trajet, r.place].some(v => String(v).toLowerCase().includes(q)));
    if (tf) list = list.filter(r => r.trajetId === Number(tf));
    if (df) list = list.filter(r => r.dateCreation >= df);
    if (dt) list = list.filter(r => r.dateCreation <= dt + 'T23:59:59');
    return list;
  });

  // Pagination faite dans le navigateur : 10 réservations par page.
  // totalPages = nombre de pages ; currentPage ne dépasse jamais le nombre de pages (utile quand un filtre réduit la liste) ;
  // pageItems = les 10 lignes à afficher sur la page courante.
  readonly pageSize = 10;
  page = signal(1);
  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  currentPage = computed(() => Math.min(this.page(), this.totalPages()));
  pageItems = computed(() => this.filtered().slice((this.currentPage() - 1) * this.pageSize, this.currentPage() * this.pageSize));

  // Clic sur Précédent / Suivant : change de page en restant entre 1 et le nombre total de pages.
  goToPage(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.totalPages()));
  }

  /*
   * ngOnInit : méthode appelée automatiquement par Angular une fois, quand l'écran s'ouvre.
   * Elle envoie GET /api/compagnie/reservations. api.get() renvoie un Observable (une réponse qui arrivera
   * plus tard) ; .subscribe({ next, error }) indique quoi faire à l'arrivée de la réponse ou en cas d'erreur.
   * À la réception :
   *  - chaque réservation est « nettoyée » : '-' si une info manque, montant pris dans montant,
   *    montantTotal ou prix selon ce que le serveur fournit, statut CONFIRMEE par défaut ;
   *  - on construit la liste des trajets du filtre, sans doublon (Map indexée par trajetId).
   * En cas d'erreur, une notification « Erreur de chargement » s'affiche.
   */
  ngOnInit(): void {
    // Nouvelle recherche ou nouveau filtre : retour à la première page
    [this.searchCtrl, this.trajetFilter, this.dateFrom, this.dateTo].forEach(ctrl => ctrl.valueChanges.subscribe(() => this.page.set(1)));
    this.api.get<any[]>('/compagnie/reservations').subscribe({
      next: (data) => {
        this.reservations.set((data || []).map((r: any) => ({
          id: r.id, code: r.code || '-', passager: r.passager || '-', telephone: r.telephone || '-',
          trajet: r.trajet || '-', place: r.place || '-', montant: Number(r.montant ?? r.montantTotal ?? r.prix ?? 0),
          dateDepartTrajet: r.dateDepart || '', heureDepartTrajet: r.heureDepart || '',
          dateCreation: r.dateReservation || '', statut: r.statut || 'CONFIRMEE', trajetId: r.trajetId,
        })));
        const seen = new Map<number, string>();
        (data || []).forEach((r: any) => { if (r.trajetId && !seen.has(r.trajetId)) seen.set(r.trajetId, r.trajet || '-'); });
        this.trajetOptions = Array.from(seen, ([id, label]) => ({ id, label }));
      },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  // Couleur du badge de statut : vert (confirmée/payée), orange (en attente), rouge (annulée/expirée), bleu sinon.
  getStatutClass(s: string): string {
    if (s === 'CONFIRMEE' || s === 'PAYEE') return 'badge-success';
    if (s === 'EN_ATTENTE') return 'badge-warning';
    if (s === 'ANNULEE' || s === 'EXPIREE') return 'badge-danger';
    return 'badge-info';
  }

  // Affiche un montant à la française, ex. 7500 → « 7 500 FCFA ».
  formatMontant(montant: number): string {
    return `${montant.toLocaleString('fr-FR')} FCFA`;
  }

  // Transforme la date du serveur (format « 2025-06-14 » ou « 2025-06-14T08:30 ») en « 14/06/2025 à 08:30 ».
  // L'heure vient de heureDepart si elle existe, sinon de la partie après le « T ».
  formatDepartTrajet(dateDepart: string, heureDepart?: string): string {
    if (!dateDepart) return 'Horaire non renseigné';
    const [date, time] = dateDepart.split('T');
    const [year, month, day] = (date || '').split('-');
    if (!year || !month || !day) return 'Horaire non renseigné';
    const heure = (heureDepart || time || '').slice(0, 5);
    return `${day}/${month}/${year}${heure ? ` à ${heure}` : ''}`;
  }

  // Traduit le code du statut (ex. EN_ATTENTE) en texte lisible (« En attente »).
  getStatutLabel(s: string): string {
    const m: Record<string, string> = { CONFIRMEE: 'Confirmée', PAYEE: 'Payée', EN_ATTENTE: 'En attente', EXPIREE: 'Expirée', ANNULEE: 'Annulée' };
    return m[s] || s;
  }
}