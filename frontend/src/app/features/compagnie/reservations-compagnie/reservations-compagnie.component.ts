import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

interface Reservation {
  id: number; code: string; passager: string; trajet: string;
  place: string; montant: number; dateCreation: string; statut: string;
  trajetId?: number;
}

interface TrajetOption { id: number; label: string; }

@Component({
  selector: 'app-reservations-compagnie',
  standalone: true,
  imports: [CommonModule, DatePipe, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title">🎫 Réservations</h1>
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
          <table class="data-table">
            <thead>
              <tr><th>Code</th><th>Passager</th><th>Trajet</th><th>Place</th><th>Montant</th><th>Date</th><th>Statut</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of filtered(); let i = index"
                  [class]="'stagger-' + ((i % 4) + 2) + ' animate-fade-in-up'" style="opacity:0">
                <td><strong>{{ r.code }}</strong></td>
                <td>{{ r.passager }}</td>
                <td>{{ r.trajet }}</td>
                <td>{{ r.place }}</td>
                <td>{{ formatMontant(r.montant) }}</td>
                <td>{{ r.dateCreation | date:'dd/MM/yyyy' }}</td>
                <td><span class="badge" [ngClass]="getStatutClass(r.statut)">{{ getStatutLabel(r.statut) }}</span></td>
              </tr>
              <tr *ngIf="filtered().length === 0"><td colspan="7" class="empty-cell">Aucune réservation trouvée</td></tr>
            </tbody>
          </table>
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
    .data-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .data-table th { text-align: left; padding: 14px 18px; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid var(--border-light, #e8eaed); background: var(--bg-body, #f8f8f8); }
    .data-table td { padding: 14px 18px; color: var(--text-primary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .data-table tr:hover td { background: rgba(26,115,232,0.02); }
    .badge { padding: 3px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; }
    .badge-success { background: rgba(0,200,83,0.12); color: #00c853; }
    .badge-warning { background: rgba(255,152,0,0.12); color: #ff9800; }
    .badge-danger { background: rgba(244,67,54,0.12); color: #f44336; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    .empty-cell { text-align: center; color: var(--text-muted); padding: 40px !important; }
    @media (max-width: 768px) { .filters-row { flex-direction: column; } }
  `],
})
export class ReservationsCompagnieComponent implements OnInit {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  reservations = signal<Reservation[]>([]);
  trajetOptions: TrajetOption[] = [];
  trajetFilter = this.fb.control('');
  dateFrom = this.fb.control('');
  dateTo = this.fb.control('');
  searchCtrl = this.fb.control('');

  filtered = computed(() => {
    let list = this.reservations();
    const q = (this.searchCtrl.value || '').toLowerCase();
    const tf = this.trajetFilter.value;
    const df = this.dateFrom.value;
    const dt = this.dateTo.value;
    if (q) list = list.filter(r => r.code.toLowerCase().includes(q) || r.passager.toLowerCase().includes(q));
    if (tf) list = list.filter(r => r.trajetId === Number(tf));
    if (df) list = list.filter(r => r.dateCreation >= df);
    if (dt) list = list.filter(r => r.dateCreation <= dt + 'T23:59:59');
    return list;
  });

  ngOnInit(): void {
    this.api.get<any[]>('/compagnie/reservations').subscribe({
      next: (data) => {
        this.reservations.set((data || []).map((r: any) => ({
          id: r.id, code: r.code || '-', passager: r.passager || '-',
          trajet: r.trajet || '-', place: r.place || '-', montant: Number(r.montant ?? r.montantTotal ?? r.prix ?? 0),
          dateCreation: r.dateReservation || '', statut: r.statut || 'CONFIRMEE', trajetId: r.trajetId,
        })));
        const seen = new Map<number, string>();
        (data || []).forEach((r: any) => { if (r.trajetId && !seen.has(r.trajetId)) seen.set(r.trajetId, r.trajet || '-'); });
        this.trajetOptions = Array.from(seen, ([id, label]) => ({ id, label }));
      },
      error: () => this.notify.error('Erreur de chargement'),
    });
  }

  getStatutClass(s: string): string {
    if (s === 'CONFIRMEE' || s === 'PAYEE') return 'badge-success';
    if (s === 'EN_ATTENTE') return 'badge-warning';
    if (s === 'ANNULEE') return 'badge-danger';
    return 'badge-info';
  }

  formatMontant(montant: number): string {
    return `${montant.toLocaleString('fr-FR')} FCFA`;
  }

  getStatutLabel(s: string): string {
    const m: Record<string, string> = { CONFIRMEE: 'Confirmée', PAYEE: 'Payée', EN_ATTENTE: 'En attente', ANNULEE: 'Annulée' };
    return m[s] || s;
  }
}