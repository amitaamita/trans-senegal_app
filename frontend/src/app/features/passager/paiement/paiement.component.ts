import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ReservationHoldService } from '../../../core/services/reservation-hold.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran de paiement, à l'adresse /passager/paiement/:reservationId (ex. /passager/paiement/45).
 * Awa voit le récapitulatif (Dakar → Saint-Louis, siège 12, prix), choisit Wave ou Orange Money,
 * tape son numéro de téléphone, puis clique « Simuler le paiement ».
 * Le paiement est SIMULÉ : aucun vrai argent ne circule, aucun opérateur n'est contacté.
 * C'est le serveur qui fait la simulation, confirme la réservation et génère le billet (avec QR code).
 * La place n'est retenue que 10 minutes (heure limite affichée en haut) : passé ce délai,
 * le serveur refuse le paiement et il faut choisir une nouvelle place.
 * APPELLE LE SERVEUR : GET /api/reservations/{id},
 *                      POST /api/paiement/simuler?reservationId=…&moyenPaiement=WAVE|ORANGE_MONEY
 * DANS LE PARCOURS : après la réservation (/passager/reservation/:trajetId),
 *                    avant le billet (/passager/billet/:id).
 */

// Forme de la réservation provisoire renvoyée par le serveur (avec dateExpiration = fin des 10 minutes).
interface ReservationDetail {
  id: number;
  code: string;
  montantTotal: number;
  dateReservation: string;
  dateExpiration?: string | null;
  trajet: {
    id: number;
    gareDepart: {
      ville: string;
    };
    gareArrivee: {
      ville: string;
    };
    dateDepart: string;
    heureDepart: string;
    prix: number;
    compagnie: {
      nomCompagnie: string;
    };
  };
  place: {
    numero: string;
  };
}

// Forme de la réponse du paiement : on s'intéresse surtout à billetId, le numéro du billet créé.
interface PaymentResponse {
  succes: boolean;
  billetId: number;
  message: string;
}

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports.
@Component({
  selector: 'app-paiement',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  // Gabarit inline, quatre états possibles :
  // - chargement (cadres grisés) ;
  // - succès : coche verte + bouton « Voir mon billet » (goBillet) ;
  // - échec : message d'erreur du serveur + bouton « Réessayer » (retry) ;
  // - formulaire : cartes Wave / Orange Money (clic → selectedMethod.set), champ téléphone,
  //   récapitulatif et bouton « Simuler le paiement » (pay), grisé tant qu'aucun moyen n'est
  //   choisi ou que le numéro n'est pas valide.
  // En haut : lien « Retour à la réservation » et l'heure jusqu'à laquelle la place est retenue.
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <div>
          <h1 class="page-title"><span class="material-icons page-title-icon">payments</span>Paiement</h1>
          <p class="page-subtitle">Choisissez votre méthode de paiement</p>
        </div>
        <a
          *ngIf="reservation() as currentReservation"
          [hidden]="success()"
          [routerLink]="['/passager/reservation', currentReservation.trajet.id]"
          class="back-link"
        >← Retour à la réservation</a>
      </div>
      <p *ngIf="reservation()?.dateExpiration && !success()" class="reservation-expiry-notice">
        Cette place est retenue provisoirement jusqu'à {{ reservation()!.dateExpiration | date:'HH:mm' }}.
      </p>

      <!-- Loading -->
      <div *ngIf="loading()" class="shimmer-container animate-fade-in-up" style="opacity:0">
        <div class="shimmer-card" style="height:180px;margin-bottom:24px;"></div>
        <div class="shimmer-card" style="height:320px;"></div>
      </div>

      <!-- Success State -->
      <div *ngIf="!loading() && success()" class="success-container animate-scale-in">
        <div class="success-checkmark">
          <svg width="80" height="80" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="36" fill="none" stroke="#00c853" stroke-width="3" class="check-circle"/>
            <path d="M24 42 L34 52 L56 30" fill="none" stroke="#00c853" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="check-mark"/>
          </svg>
        </div>
        <h2 style="margin-top:24px; color: var(--text-primary); font-size:24px;">Paiement réussi !</h2>
        <p style="color: var(--text-secondary); margin-bottom:28px; font-size:15px;">Votre billet a été confirmé et est prêt</p>
        <button class="btn btn-primary btn-lg" (click)="goBillet()">
          <span class="material-icons">confirmation_number</span> Voir mon billet
        </button>
      </div>

      <!-- Error State -->
      <div *ngIf="!loading() && hasError()" class="error-container animate-fade-in-up" style="opacity:0">
        <span class="material-icons error-icon">error</span>
        <h3 style="color: var(--error); margin-top:16px;">Paiement échoué</h3>
        <p style="color: var(--text-secondary); margin-bottom:20px;">{{ errorMsg() }}</p>
        <button class="btn btn-primary" (click)="retry()">
          <span class="material-icons">refresh</span> Réessayer
        </button>
      </div>

      <!-- Payment Form -->
      <div *ngIf="!loading() && !success() && !hasError() && reservation()" class="payment-layout">
        <!-- Payment Methods -->
        <div class="card stagger-2 animate-fade-in-up" style="opacity:0">
          <h3 style="margin-bottom:20px; font-size:16px; color: var(--text-primary); font-weight:600;">Méthode de paiement</h3>
          <div class="payment-methods">
            <div
              *ngFor="let m of methods"
              class="payment-card"
              [class.selected]="selectedMethod() === m.id"
              (click)="selectedMethod.set(m.id)"
            >
              <div class="payment-icon" [style.background]="m.color">
                <span style="font-weight:800; font-size:16px; color:#fff;">{{ m.icon }}</span>
              </div>
              <div>
                <strong style="font-size:15px; color: var(--text-primary);">{{ m.name }}</strong>
                <div style="font-size:12px; color:var(--text-muted); margin-top:3px;">Paiement mobile money</div>
              </div>
              <div class="radio-dot" *ngIf="selectedMethod() === m.id">
                <div class="radio-dot-inner"></div>
              </div>
            </div>
          </div>

          <!-- Numéro du compte mobile money, demandé après le choix du moyen de paiement -->
          <div class="phone-field" *ngIf="selectedMethod()">
            <label for="telephone-paiement">Numéro {{ methodName() }}</label>
            <div class="phone-input" [class.invalid]="telephone() && !telephoneValide()">
              <span class="phone-prefix">+221</span>
              <input id="telephone-paiement" type="tel" inputmode="numeric" maxlength="16" placeholder="77 123 45 67"
                     [value]="telephone()" (input)="telephone.set($any($event.target).value)" />
            </div>
            <small class="phone-error" *ngIf="telephone() && !telephoneValide()">Numéro invalide : 9 chiffres commençant par 70, 75, 76, 77 ou 78.</small>
            <small class="phone-hint" *ngIf="!telephone() || telephoneValide()">La demande de paiement sera envoyée sur ce numéro.</small>
          </div>
          <p class="phone-hint" *ngIf="!selectedMethod()">Choisissez votre moyen de paiement.</p>
        </div>

        <!-- Summary -->
        <div class="card stagger-3 animate-fade-in-up" style="opacity:0">
          <h3 style="margin-bottom:20px; font-size:16px; color: var(--text-primary); font-weight:600;">Récapitulatif</h3>
          <div class="receipt">
            <div class="receipt-row">
              <span>Départ</span>
              <strong>{{ reservation()!.trajet.gareDepart.ville }}</strong>
            </div>
            <div class="receipt-row">
              <span>Arrivée</span>
              <strong>{{ reservation()!.trajet.gareArrivee.ville }}</strong>
            </div>
            <div class="receipt-row">
              <span>Date</span>
              <span>{{ reservation()!.trajet.dateDepart | date:'d MMM yyyy' }}</span>
            </div>
            <div class="receipt-row">
              <span>Heure</span>
              <span>{{ reservation()!.trajet.heureDepart | slice:0:5 }}</span>
            </div>
            <div class="receipt-row">
              <span>Siège</span>
              <span class="seat-badge">N° {{ reservation()!.place.numero }}</span>
            </div>
            <div class="receipt-row">
              <span>Compagnie</span>
              <span>{{ reservation()!.trajet.compagnie.nomCompagnie }}</span>
            </div>
            <div class="receipt-row total">
              <span>Total</span>
              <span>{{ reservation()!.montantTotal | number:'1.0-0' }} FCFA</span>
            </div>
          </div>
          <button class="btn btn-primary btn-block btn-lg" style="margin-top:24px" (click)="pay()" [disabled]="paying() || !selectedMethod() || !telephoneValide()">
            <span *ngIf="paying()" class="spinner-spinner"></span>
            <span *ngIf="!paying()">
              <span class="material-icons">lock</span>
              Simuler le paiement
            </span>
          </button>
          <p style="text-align:center; font-size:11px; color:var(--text-muted); margin-top:12px;">
            <span class="material-icons secure-icon">lock</span> Paiement sécurisé et crypté
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }
    .back-link { display: inline-block; flex-shrink: 0; font-size: 13px; color: var(--primary, #1a73e8); text-decoration: none; font-weight: 600; }
    .back-link:hover { text-decoration: underline; }
    .page-header { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 32px; }
    .reservation-expiry-notice { margin: -20px 0 24px; color: var(--text-secondary); font-size: 13px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0 0 8px 0; }
    .page-subtitle { font-size: 15px; color: var(--text-secondary); margin: 0; }
    .payment-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; align-items: stretch; }
    .card { display: flex; flex-direction: column; padding: 28px; border-radius: 16px; background: var(--bg-card, #fff); border: 1px solid var(--border-light, #e8eaed); box-shadow: 0 2px 8px rgba(0,0,0,0.08); min-height: 450px; }
    .payment-methods { display: flex; flex-direction: column; gap: 12px; }
    .payment-card {
      display: flex; align-items: center; gap: 16px;
      padding: 18px 24px; border-radius: 14px;
      border: 2px solid var(--border-light, #e8eaed);
      background: var(--bg-card, #fff); cursor: pointer;
      transition: all 0.25s ease; position: relative;
    }
    .payment-card:hover { border-color: var(--primary, #1a73e8); transform: translateY(-2px); box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
    .payment-card.selected { border-color: var(--primary, #1a73e8); background: rgba(26,115,232,0.05); }
    .payment-icon { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .radio-dot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--primary, #1a73e8); display: flex; align-items: center; justify-content: center; margin-left: auto; }
    .radio-dot-inner { width: 10px; height: 10px; border-radius: 50%; background: var(--primary, #1a73e8); }
    .receipt { display: flex; flex-direction: column; gap: 2px; }
    .receipt-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; font-size: 14px; color: var(--text-secondary); border-bottom: 1px solid var(--border-light, #e8eaed); }
    .receipt-row strong { color: var(--text-primary); font-weight: 600; }
    .receipt-row.total { border-bottom: none; font-size: 22px; font-weight: 800; color: var(--primary, #1a73e8); padding-top: 16px; }
    .seat-badge { background: var(--primary, #1a73e8); color: #fff; padding: 3px 10px; border-radius: 8px; font-weight: 700; font-size: 13px; }
    .success-container { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 80px 20px; text-align: center; }
    .check-circle { stroke-dasharray: 226; stroke-dashoffset: 226; animation: drawCircle 0.6s ease forwards; }
    .check-mark { stroke-dasharray: 60; stroke-dashoffset: 60; animation: drawCheck 0.4s 0.5s ease forwards; }
    @keyframes drawCircle { to { stroke-dashoffset: 0; } }
    @keyframes drawCheck { to { stroke-dashoffset: 0; } }
    .error-container { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; text-align: center; }
    .error-icon { font-size: 48px; color: var(--danger); }
    .secure-icon { font-size: 13px; vertical-align: -2px; }
    .phone-field { margin-top: 20px; display: flex; flex-direction: column; gap: 6px; }
    .phone-field label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .phone-input { display: flex; align-items: center; border: 1.5px solid var(--border); border-radius: 12px; background: var(--bg-secondary); overflow: hidden; transition: border-color 0.2s; }
    .phone-input:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(var(--primary-rgb), 0.12); }
    .phone-input.invalid { border-color: var(--danger); }
    .phone-prefix { padding: 12px 12px 12px 16px; font-weight: 600; color: var(--text-secondary); border-right: 1px solid var(--border); }
    .phone-input input { flex: 1; min-width: 0; padding: 12px 16px; border: none; outline: none; background: transparent; color: var(--text-primary); font-size: 15px; letter-spacing: 0.5px; }
    .phone-error { font-size: 12px; color: var(--danger-text); }
    .phone-hint { font-size: 12px; color: var(--text-muted); margin: 12px 0 0; }
    .phone-field .phone-hint { margin: 0; }
    .shimmer-container { display: flex; flex-direction: column; gap: 24px; }
    .shimmer-card { border-radius: 16px; background: linear-gradient(90deg, var(--bg-card, #f0f0f0) 25%, rgba(0,0,0,0.06) 50%, var(--bg-card, #f0f0f0) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
    .spinner-spinner { display: inline-block; width: 18px; height: 18px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.6s linear infinite; margin-right: 8px; vertical-align: middle; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 768px) {
      .page-header { align-items: flex-start; }
      .payment-layout { grid-template-columns: 1fr; }
    }
    @media (max-width: 520px) { .page-header { flex-direction: column; gap: 12px; } }
  `],
})
export class PaiementComponent implements OnInit {
  // inject() récupère les services. ReservationHoldService mémorise la réservation provisoire
  // pour pouvoir la libérer si Awa ferme la page sans payer (voir reservation-hold.service.ts).
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private notify = inject(NotificationService);
  private reservationHold = inject(ReservationHoldService);

  // signal() = valeur surveillée par Angular : quand on la change (.set), l'écran se met à jour.
  // loading / paying / success / hasError pilotent l'état affiché ; telephone = numéro tapé.
  loading = signal(true);
  paying = signal(false);
  success = signal(false);
  hasError = signal(false);
  errorMsg = signal('');
  reservation = signal<ReservationDetail | null>(null);
  selectedMethod = signal<string>('');
  telephone = signal('');
  // computed() = valeur recalculée automatiquement : le nom du moyen choisi (« Wave »…).
  methodName = computed(() => this.methods.find(m => m.id === this.selectedMethod())?.name || '');
  // Numéro mobile sénégalais : 9 chiffres commençant par 70, 75, 76, 77 ou 78 (indicatif +221 facultatif)
  telephoneValide = computed(() => {
    let chiffres = this.telephone().replace(/\D/g, '');
    if (chiffres.length === 12 && chiffres.startsWith('221')) chiffres = chiffres.slice(3);
    return /^7[05678]\d{7}$/.test(chiffres);
  });
  reservationId = signal(0);
  billetId = signal(0);

  // Les deux moyens de paiement proposés (les mêmes que l'énumération MoyenPaiement du serveur).
  methods = [
    { id: 'WAVE', name: 'Wave', icon: 'W', color: '#1DC8F2' },
    { id: 'ORANGE_MONEY', name: 'Orange Money', icon: 'OM', color: '#FF6600' },
  ];

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // 1) On lit le numéro de réservation dans l'adresse ; s'il manque, retour à la recherche.
  // 2) On le mémorise dans ReservationHoldService (sessionStorage).
  // 3) GET /api/reservations/{id} pour afficher le récapitulatif (subscribe = écoute la réponse).
  //    Erreur : toast « Réservation introuvable ».
  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('reservationId');
    if (!id) { this.router.navigate(['/passager/recherche']); return; }
    this.reservationId.set(Number(id));
    this.reservationHold.remember(Number(id));
    this.api.get<ReservationDetail>(`/reservations/${id}`).subscribe({
      next: (data) => { 
        console.log('Données de réservation reçues:', data);
        console.log('Montant total:', data.montantTotal);
        this.reservation.set(data); 
        this.loading.set(false); 
      },
      error: () => { this.notify.error('Réservation introuvable'); this.loading.set(false); },
    });
  }

  // Clic sur « Simuler le paiement ».
  // Envoie POST /api/paiement/simuler?reservationId=45&moyenPaiement=WAVE.
  // Côté serveur : vérifie que la réservation est encore EN_ATTENTE et que les 10 minutes ne sont
  // pas dépassées, enregistre la transaction, passe la réservation en CONFIRMEE et crée le billet.
  // Succès : on affiche l'écran « Paiement réussi », on oublie la réservation provisoire
  // (clear : plus besoin de la libérer à la fermeture) et on garde billetId pour « Voir mon billet ».
  // Erreur (délai dépassé, déjà payée, place vendue entre-temps…) : on affiche le message du serveur.
  // Même si quelqu'un contourne cet écran, c'est le serveur qui décide si le paiement est accepté.
  pay(): void {
    if (!this.selectedMethod() || !this.telephoneValide()) return;
    this.paying.set(true);
    this.hasError.set(false);
    this.api.post<PaymentResponse>(`/paiement/simuler?reservationId=${this.reservationId()}&moyenPaiement=${this.selectedMethod()}`, {}).subscribe({
      next: (response) => {
        this.paying.set(false);
        this.success.set(true);
        this.reservationHold.clear();
        this.billetId.set(response.billetId);
        this.notify.success('Paiement réussi !');
      },
      error: (err) => { this.paying.set(false); this.hasError.set(true); this.errorMsg.set(err?.error?.message || 'Le paiement a échoué. Veuillez réessayer.'); },
    });
  }

  // Clic sur « Réessayer » : on cache l'erreur et on réaffiche le formulaire de paiement.
  retry(): void { this.hasError.set(false); }

  // Clic sur « Voir mon billet » : ouvre /passager/billet/:id avec le billet qui vient d'être créé.
  goBillet(): void { this.router.navigate(['/passager/billet', this.billetId()]); }
}
