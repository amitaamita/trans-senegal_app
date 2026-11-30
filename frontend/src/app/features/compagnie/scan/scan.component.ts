import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est l'écran « Scanner un billet » de la compagnie, à l'adresse /compagnie/scan (rôle COMPAGNIE).
 * L'agent de la compagnie tape (ou colle) le code QR du billet ou le code de réservation,
 * puis clique sur « Vérifier le billet ». L'écran affiche si le billet est bon ou non,
 * et garde un petit historique des derniers scans.
 * APPELLE LE SERVEUR : POST /api/controle/scan avec { qrCode: "..." }.
 * DANS LE PARCOURS : au moment de l'embarquement, à la gare, quand le passager présente son billet.
 *
 * Toute la vraie vérification est faite par le serveur (ControleService côté Spring Boot) :
 * il cherche le billet, vérifie que le trajet appartient bien à CETTE compagnie,
 * puis regarde le statut du billet. Le frontend se contente d'afficher la réponse.
 * Réponses possibles (champ « statut ») :
 *  - VALID          : billet valide, le serveur le passe aussitôt à UTILISE (on ne peut plus le réutiliser) ;
 *  - DEJA_UTILISE   : billet déjà scanné, le message donne la date de la première validation ;
 *  - INVALID        : billet expiré ou annulé ;
 *  - AUTRE_COMPAGNIE: le billet concerne un trajet d'une autre compagnie, elle seule peut le valider.
 * Si aucun billet ni réservation ne correspond au code, le serveur renvoie une erreur (code introuvable).
 */

/*
 * Forme de la réponse du serveur après un scan : statut, message à afficher,
 * et (si on connaît la réservation) le code, le nom du passager, le trajet et le numéro de siège.
 */
interface ScanResult {
  statut: string;
  message: string;
  reservation?: { code: string; passager: string; trajet: string; };
  placeNumero?: number;
}

// Une ligne de l'historique des scans : le code tapé, le résultat, la date et l'heure, le passager et son siège.
interface ScanEntry {
  qrCode: string;
  statut: string;
  time: string;
  passager?: string;
  siege?: number;
}

/*
 * @Component : déclare un « composant » Angular, c'est-à-dire un morceau d'écran
 * qui regroupe un gabarit HTML (ce qu'on voit), des styles (l'apparence) et une classe TypeScript (la logique).
 * « standalone: true » : le composant importe lui-même ce dont il a besoin (pas de module séparé).
 */
@Component({
  selector: 'app-scan',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // Gabarit HTML inline (écrit directement ici entre les backticks) :
  // à gauche le formulaire de saisie + l'encadré du résultat (vert = valide, orange = déjà utilisé,
  // rouge = invalide/autre compagnie) ; à droite l'historique des scans.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title"><span class="material-icons page-title-icon">qr_code_scanner</span>Scanner un billet</h1>
        <p class="page-subtitle">Validez les billets des passagers</p>
      </div>

      <div class="scan-layout">
        <!-- Scan Input Card -->
        <div class="card scan-card stagger-2 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Saisie manuelle du code</h3>
          <form [formGroup]="form" (ngSubmit)="scanQr()" class="scan-form">
            <div class="form-group">
              <label>Code QR ou code billet</label>
              <input type="text" formControlName="qrCode" class="form-control" placeholder="Entrez le code QR du billet..." />
            </div>
            <button type="submit" class="btn btn-primary btn-block" [disabled]="scanning()">
              <span *ngIf="scanning()" class="mini-spinner"></span>
              <span *ngIf="!scanning()" class="btn-label"><span class="material-icons">search</span>Vérifier le billet</span>
            </button>
          </form>

          <!-- Result -->
          <div *ngIf="result()" class="result-box animate-scale-in" [ngClass]="getResultClass()">
            <span class="material-icons result-icon">{{ getResultIcon() }}</span>
            <div class="result-text">
              <h4>{{ result()!.message }}</h4>
              <p *ngIf="result()!.reservation">
                {{ result()!.reservation.code }} — {{ result()!.reservation.passager }}<ng-container *ngIf="result()!.placeNumero"> · Siège {{ result()!.placeNumero }}</ng-container>
              </p>
            </div>
          </div>
        </div>

        <!-- Scan History -->
        <div class="card history-card stagger-3 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Historique des scans</h3>
          <div *ngIf="scanHistory.length === 0" class="empty-history">
            <span class="material-icons empty-history-icon">history</span>
            <p>Aucun scan effectué</p>
          </div>
          <div class="history-list">
            <div class="history-item" *ngFor="let h of scanHistory">
              <span class="history-status" [ngClass]="getStatusClass(h.statut)"><span class="material-icons">{{ (h.statut === 'VALID' || h.statut === 'VALIDE') ? 'check' : h.statut === 'DEJA_UTILISE' ? 'priority_high' : 'close' }}</span></span>
              <div class="history-info">
                <span class="history-code">{{ h.qrCode }}</span>
                <span *ngIf="h.passager" class="history-passager">{{ h.passager }}<ng-container *ngIf="h.siege"> · Siège {{ h.siege }}</ng-container></span>
                <span class="history-time">{{ h.time }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1200px; margin: 0 auto; padding: 32px 24px; }
    .page-header { margin-bottom: 32px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .scan-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .scan-card, .history-card { padding: 28px; }
    .card-title { font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .scan-form { display: flex; flex-direction: column; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control {
      padding: 14px 18px; border-radius: 12px; border: 1.5px solid var(--border-light, #e8eaed);
      background: var(--bg-secondary, #f5f5f5); color: var(--text-primary); font-size: 15px; outline: none; transition: all 0.2s;
    }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .result-box { display: flex; align-items: center; gap: 16px; margin-top: 20px; padding: 20px; border-radius: 14px; }
    .result-box.valid { background: rgba(0,200,83,0.12); border: 1.5px solid rgba(0,200,83,0.35); }
    .result-box.invalid { background: rgba(244,67,54,0.12); border: 1.5px solid rgba(244,67,54,0.35); }
    .result-box.used { background: rgba(255,152,0,0.12); border: 1.5px solid rgba(255,152,0,0.35); }
    .result-icon { font-size: 36px; flex-shrink: 0; }
    .result-box.valid .result-icon { color: var(--success); }
    .result-box.invalid .result-icon { color: var(--danger); }
    .result-box.used .result-icon { color: var(--warning); }
    .btn-label { display: inline-flex; align-items: center; gap: 6px; }
    .btn-label .material-icons { font-size: 20px; }
    .empty-history-icon { font-size: 36px; color: var(--text-muted); }
    .history-status .material-icons { font-size: 18px; }
    .result-text h4 { margin: 0 0 4px 0; font-size: 15px; font-weight: 700; color: var(--text-primary); }
    .result-text p { margin: 0; font-size: 13px; color: var(--text-secondary); }
    .empty-history { text-align: center; padding: 40px 20px; color: var(--text-secondary); }
    .empty-history p { margin-top: 10px; color: var(--text-secondary); font-weight: 600; }
    .history-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
    .history-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--bg-elevated, var(--bg-secondary));
      border: 1px solid var(--border);
      transition: all 0.2s;
    }
    .history-item:hover {
      border-color: var(--primary, #1a73e8);
    }
    .history-status { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 16px; flex-shrink: 0; }
    .history-status.s-valid { background: rgba(0,200,83,0.15); color: var(--success-text); }
    .history-status.s-invalid { background: rgba(244,67,54,0.15); color: var(--danger); }
    .history-status.s-used { background: rgba(255,152,0,0.15); color: var(--warning-text); }
    .history-info { display: flex; flex-direction: column; gap: 3px; }
    .history-code { font-size: 14px; font-weight: 700; color: var(--text-primary); letter-spacing: 0.3px; }
    .history-passager { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .history-time { font-size: 12px; color: var(--text-secondary); }
    .mini-spinner { display: inline-block; width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) { .scan-layout { grid-template-columns: 1fr; } }
  `],
})
// La classe contient la logique de l'écran. inject() récupère les « services » dont on a besoin.
export class ScanComponent {
  // FormBuilder sert à fabriquer le formulaire, ApiService envoie les requêtes HTTP au serveur,
  // NotificationService affiche les petits messages (toasts) d'erreur ou de succès.
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private notify = inject(NotificationService);

  // FormGroup : un formulaire « réactif » géré en TypeScript. Ici un seul champ, qrCode.
  // Validators.required : le champ est obligatoire (le formulaire est invalide s'il est vide).
  form = this.fb.group({ qrCode: ['', Validators.required] });
  // signal() : une variable « réactive ». Quand on change sa valeur avec .set(), Angular met l'écran à jour tout seul.
  // scanning = true pendant que la requête est en cours (le bouton est désactivé et affiche un petit spinner).
  scanning = signal(false);
  // Dernier résultat reçu du serveur (null tant qu'aucun scan n'a été fait).
  result = signal<ScanResult | null>(null);
  // Historique gardé seulement en mémoire dans le navigateur (perdu si on recharge la page), 20 lignes maximum.
  scanHistory: ScanEntry[] = [];

  /*
   * Appelée quand l'agent soumet le formulaire (clic sur « Vérifier le billet » ou touche Entrée).
   * 1. Récupère le code tapé et enlève les espaces autour ; si c'est vide, on ne fait rien.
   * 2. Envoie POST /api/controle/scan avec { qrCode: code }.
   *    api.post(...) renvoie un Observable : une réponse qui arrivera plus tard.
   *    .subscribe({ next, error }) dit quoi faire quand la réponse arrive (next) ou en cas d'erreur (error).
   * 3. Réponse reçue : on l'affiche, puis on l'ajoute en haut de l'historique
   *    (sauf DEJA_UTILISE, qui est affiché mais pas ajouté à l'historique).
   * 4. Erreur (ex. code introuvable) : on affiche le message du serveur dans une notification.
   * Exemple : l'agent tape le code de réservation imprimé sur le billet → le serveur répond VALID, « Billet valide. Bon voyage ! »,
   * passager Awa Diop, siège 12 ; le billet devient UTILISE et un second scan donnera DEJA_UTILISE.
   */
  scanQr(): void {
    const code = this.form.value.qrCode?.trim();
    if (!code) return;
    this.scanning.set(true);
    this.result.set(null);
    this.api.post<ScanResult>('/controle/scan', { qrCode: code }).subscribe({
      next: (data) => {
        this.scanning.set(false);
        this.result.set(data);
        // Un billet déjà utilisé est signalé dans le résultat, mais n'entre pas dans l'historique
        if (data.statut === 'DEJA_UTILISE') return;
        const maintenant = new Date();
        this.scanHistory.unshift({
          qrCode: code,
          statut: data.statut,
          // Date et heure du scan, ex. « 30/11/2026 à 19:24:45 »
          time: maintenant.toLocaleDateString('fr-FR') + ' à ' + maintenant.toLocaleTimeString('fr-FR'),
          passager: data.reservation?.passager,
          siege: data.placeNumero,
        });
        // On garde au maximum 20 scans : au-delà, on retire le plus ancien (en bas de la liste).
        if (this.scanHistory.length > 20) this.scanHistory.pop();
      },
      error: (err) => { 
        this.scanning.set(false); 
        const msg = err?.error?.message || 'Erreur lors du scan';
        this.notify.error(msg); 
      },
    });
  }

  // Les trois méthodes suivantes sont appelées par le gabarit pour choisir couleur et icône selon le statut.
  // Classe CSS de l'encadré du résultat : 'valid' (vert), 'used' (orange) ou 'invalid' (rouge,
  // ce qui couvre aussi INVALID et AUTRE_COMPAGNIE). VALIDE est accepté aussi par sécurité.
  getResultClass(): string {
    const s = this.result()?.statut;
    if (s === 'VALID' || s === 'VALIDE') return 'valid';
    if (s === 'DEJA_UTILISE') return 'used';
    return 'invalid';
  }

  // Nom de l'icône Material affichée dans l'encadré du résultat (coche, avertissement ou croix).
  getResultIcon(): string {
    const s = this.result()?.statut;
    if (s === 'VALID' || s === 'VALIDE') return 'check_circle';
    if (s === 'DEJA_UTILISE') return 'warning';
    return 'cancel';
  }

  // Même idée, mais pour la pastille ronde de chaque ligne de l'historique.
  getStatusClass(s: string): string {
    if (s === 'VALID' || s === 'VALIDE') return 's-valid';
    if (s === 'DEJA_UTILISE') return 's-used';
    return 's-invalid';
  }
}
