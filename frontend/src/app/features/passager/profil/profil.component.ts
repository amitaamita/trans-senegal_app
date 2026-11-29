import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ThemeService } from '../../../core/services/theme.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/services/auth.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran « Mon Profil ». Le même composant sert aux 4 rôles : /passager/profil,
 * /compagnie/profil, /chauffeur/profil et /admin/profil (voir app.routes.ts).
 * Il affiche une carte d'identité (initiales, nom, rôle, infos propres au rôle), un formulaire
 * pour modifier nom, prénom, e-mail et téléphone, et le choix du thème clair / sombre.
 * APPELLE LE SERVEUR : GET /api/auth/me (lire le profil), PUT /api/auth/me (l'enregistrer)
 * DANS LE PARCOURS : accessible depuis le menu, à tout moment. « Retour » ramène à l'accueil du rôle.
 */

// Un composant = un morceau d'écran ; « standalone: true » : il déclare lui-même ses imports
// (ReactiveFormsModule pour le formulaire réactif).
@Component({
  selector: 'app-profil',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
  // Gabarit inline : carte de profil (infos « Agrément » pour une compagnie, « Permis » pour
  // un chauffeur), formulaire relié à form ([formGroup]) qui appelle save() à l'envoi, et
  // les deux cartes de thème qui appellent setTheme(). Le bouton « Enregistrer » reste grisé
  // tant que le formulaire est invalide ou que rien n'a été modifié (modifie()).
  template: `
    <div class="page-container">
      <div class="page-header stagger-1 animate-fade-in-up" style="opacity:0">
        <h1 class="page-title"><span class="material-icons page-title-icon">person</span>Mon Profil</h1>
        <a class="back-link" [routerLink]="homeRoute">
          <span class="material-icons">arrow_back</span>
          Retour
        </a>
      </div>

      <div class="profile-grid">
        <!-- Profile Card -->
        <div class="card profile-card stagger-2 animate-fade-in-up" style="opacity:0">
          <div class="avatar-circle">{{ initials() }}</div>
          <h2 class="profile-name">{{ displayName() }}</h2>
          <p class="profile-email">{{ user()?.email }}</p>
          <span class="badge" [ngClass]="'badge-' + role().toLowerCase()">{{ roleLabel() }}</span>

          <div class="profile-infos">
            <ng-container *ngIf="role() === 'COMPAGNIE'">
              <div class="info-row"><span>Agrément</span><strong>{{ user()?.numeroAgrement || '—' }}</strong></div>
              <div class="info-row"><span>Responsable</span><strong>{{ user()?.prenom }} {{ user()?.nom }}</strong></div>
              <div class="info-row" *ngIf="user()?.adresse"><span>Adresse</span><strong>{{ user()?.adresse }}</strong></div>
            </ng-container>
            <ng-container *ngIf="role() === 'CHAUFFEUR'">
              <div class="info-row"><span>Compagnie</span><strong>{{ user()?.compagnie?.nomCompagnie || '—' }}</strong></div>
              <div class="info-row"><span>N° permis</span><strong>{{ user()?.numeroPermis || '—' }}</strong></div>
              <div class="info-row">
                <span>Expiration permis</span>
                <strong [class.expire]="permisExpire()">
                  {{ user()?.dateExpirationPermis ? (user()?.dateExpirationPermis | date:'dd/MM/yyyy') : '—' }}{{ permisExpire() ? ' (expiré)' : '' }}
                </strong>
              </div>
            </ng-container>
            <div class="info-row" *ngIf="user()?.dateCreation"><span>Membre depuis</span><strong>{{ user()?.dateCreation | date:'dd/MM/yyyy' }}</strong></div>
          </div>
        </div>

        <!-- Edit Form -->
        <div class="card form-card stagger-3 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Modifier mes informations</h3>
          <form [formGroup]="form" (ngSubmit)="save()" class="profile-form">
            <div class="form-row">
              <div class="form-group">
                <label>{{ role() === 'COMPAGNIE' ? 'Prénom du responsable' : 'Prénom' }}</label>
                <input type="text" formControlName="prenom" class="form-control" placeholder="Prénom" />
              </div>
              <div class="form-group">
                <label>{{ role() === 'COMPAGNIE' ? 'Nom du responsable' : 'Nom' }}</label>
                <input type="text" formControlName="nom" class="form-control" placeholder="Nom" />
              </div>
            </div>
            <p class="field-hint" *ngIf="role() === 'CHAUFFEUR'">
              <span class="material-icons">info</span>Votre nom est géré par votre compagnie.
            </p>
            <div class="form-group">
              <label>Email</label>
              <input type="email" formControlName="email" class="form-control" placeholder="Email" />
            </div>
            <div class="form-group">
              <label>Téléphone</label>
              <input type="tel" formControlName="telephone" class="form-control" placeholder="+221 7X XXX XX XX" />
            </div>
            <button type="submit" class="btn btn-primary btn-block" [disabled]="form.invalid || !modifie() || saving()">
              <span class="material-icons">save</span> Enregistrer les modifications
            </button>
          </form>
        </div>

        <!-- Theme -->
        <div class="card theme-card stagger-4 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Apparence</h3>
          <div class="theme-options">
            <div class="theme-option" [class.active]="currentTheme() === 'clair'" (click)="setTheme('clair')">
              <span class="material-icons theme-icon">light_mode</span>
              <span>Clair</span>
            </div>
            <div class="theme-option" [class.active]="currentTheme() === 'sombre'" (click)="setTheme('sombre')">
              <span class="material-icons theme-icon">dark_mode</span>
              <span>Sombre</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { max-width: 900px; margin: 0 auto; padding: 32px 24px; }
    .page-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 32px; }
    .page-title { font-size: 28px; font-weight: 800; color: var(--text-primary); margin: 0; }
    .back-link { display: inline-flex; align-items: center; gap: 6px; color: var(--primary); text-decoration: none; font-weight: 600; white-space: nowrap; }
    .back-link:hover { color: var(--primary-dark); }
    .profile-grid { display: grid; grid-template-columns: 280px 1fr; gap: 24px; align-items: start; }
    .profile-card { text-align: center; padding: 40px 24px 28px; grid-row: span 2; display: flex; flex-direction: column; align-items: center; }
    .avatar-circle {
      width: 90px; height: 90px; border-radius: 50%; background: var(--secondary-dark); color: var(--on-secondary);
      display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 800; margin-bottom: 16px; letter-spacing: 1px;
    }
    .profile-name { font-size: 20px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; overflow-wrap: anywhere; }
    .profile-email { font-size: 14px; color: var(--text-muted); margin: 0 0 16px 0; overflow-wrap: anywhere; }
    .badge { padding: 4px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; }
    .badge-administrateur { background: rgba(156,39,176,0.12); color: var(--purple-text); }
    .badge-compagnie { background: rgba(26,115,232,0.12); color: var(--primary); }
    .badge-chauffeur { background: rgba(255,152,0,0.12); color: var(--warning-text); }
    .badge-passager { background: rgba(0,200,83,0.12); color: var(--success-text); }
    .profile-infos { width: 100%; margin-top: 24px; border-top: 1px solid var(--border-light); text-align: left; }
    .profile-infos:empty { display: none; }
    .info-row { display: flex; flex-direction: column; gap: 2px; padding: 10px 0; border-bottom: 1px solid var(--border-light); }
    .info-row:last-child { border-bottom: none; padding-bottom: 0; }
    .info-row span { font-size: 12px; color: var(--text-muted); }
    .info-row strong { font-size: 14px; color: var(--text-primary); overflow-wrap: anywhere; }
    .info-row strong.expire { color: var(--danger-text); }
    .card-title { font-size: 16px; font-weight: 700; color: var(--text-primary); margin: 0 0 20px 0; }
    .form-card { padding: 28px; }
    .profile-form { display: flex; flex-direction: column; gap: 16px; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-group label { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
    .form-control {
      padding: 12px 16px; border-radius: 12px; border: 1.5px solid var(--border, #e8eaed);
      background: var(--bg-secondary, #f5f5f5); color: var(--text-primary); font-size: 14px;
      transition: all 0.2s; outline: none;
    }
    .form-control:focus { border-color: var(--primary, #1a73e8); box-shadow: 0 0 0 3px rgba(26,115,232,0.1); }
    .form-control:disabled { opacity: 0.6; cursor: not-allowed; }
    .field-hint { display: flex; align-items: center; gap: 6px; margin: -6px 0 0; font-size: 12px; color: var(--text-muted); }
    .field-hint .material-icons { font-size: 16px; }
    .theme-card { padding: 28px; }
    .theme-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .theme-option {
      display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-radius: 14px;
      border: 2px solid var(--border-light, #e8eaed); cursor: pointer; transition: all 0.25s; font-weight: 600; color: var(--text-primary);
    }
    .theme-option:hover { border-color: var(--primary, #1a73e8); transform: translateY(-2px); }
    .theme-option.active { border-color: var(--primary, #1a73e8); background: rgba(26,115,232,0.06); }
    .theme-icon { font-size: 24px; color: var(--primary); }
    @media (max-width: 768px) {
      .profile-grid { grid-template-columns: 1fr; }
      .profile-card { grid-row: auto; }
      .form-row { grid-template-columns: 1fr; }
    }
  `],
})
export class ProfilComponent implements OnInit {
  // inject() récupère les services utilisés par l'écran.
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private themeService = inject(ThemeService);
  private notify = inject(NotificationService);

  // Adresse de l'accueil du rôle (ex. /passager), utilisée par le lien « Retour ».
  homeRoute = this.authService.getRoleRoute();
  currentTheme = signal<string>('clair');
  // Formulaire réactif (FormGroup) : nom et prénom obligatoires, e-mail obligatoire et valide
  // (Validators). Le téléphone est facultatif ici.
  form = this.fb.group({
    nom: ['', Validators.required],
    prenom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telephone: [''],
  });

  // signal() = valeur surveillée par Angular : quand on la change avec .set(), l'écran se met à jour.
  // initial garde une copie du formulaire de départ pour savoir si quelque chose a changé.
  user = signal<any>(null);
  role = signal('PASSAGER');
  displayName = signal('');
  initials = signal('U');
  roleLabel = signal('Passager');
  saving = signal(false);
  private initial = '';

  // Traduction des rôles techniques en texte lisible.
  private readonly roleLabels: Record<string, string> = {
    ADMINISTRATEUR: 'Administrateur', COMPAGNIE: 'Compagnie', CHAUFFEUR: 'Chauffeur', PASSAGER: 'Passager',
  };

  // Remplit l'écran avec les infos d'un utilisateur : signals, formulaire, nom affiché, initiales.
  // Pour un chauffeur, nom et prénom sont verrouillés (disable) : c'est sa compagnie qui les gère.
  private applyUser(user: any): void {
    this.user.set(user);
    if (user.role) {
      this.role.set(user.role);
      this.roleLabel.set(this.roleLabels[user.role] || user.role);
    }
    this.form.reset({ nom: user.nom || '', prenom: user.prenom || '', email: user.email || '', telephone: user.telephone || '' });
    this.initial = JSON.stringify(this.form.getRawValue());
    if (this.role() === 'CHAUFFEUR') {
      this.form.get('nom')!.disable();
      this.form.get('prenom')!.disable();
    }
    // Même nom et mêmes initiales que dans la barre de navigation
    const name = this.role() === 'COMPAGNIE'
      ? (user.nomCompagnie || user.nom || 'Compagnie')
      : (`${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || 'Utilisateur');
    this.displayName.set(name);
    this.initials.set(name.split(' ').map((w: string) => w[0]).filter(Boolean).join('').substring(0, 2).toUpperCase() || 'TS');
  }

  // ngOnInit est appelé automatiquement une fois, à l'ouverture de l'écran.
  // 1) Affichage immédiat avec les infos déjà enregistrées dans le localStorage (« ts_user »).
  // 2) Puis loadProfile() demande au serveur la version complète et à jour.
  // 3) On récupère le thème actuel pour cocher la bonne carte.
  ngOnInit(): void {
    const raw = localStorage.getItem('ts_user');
    if (raw) {
      try { this.applyUser(JSON.parse(raw)); } catch { /* ignore */ }
    }
    this.loadProfile();
    this.currentTheme.set(this.themeService.getTheme());
  }

  // Envoie GET /api/auth/me ; à la réception, on remplit l'écran avec la réponse.
  private loadProfile(): void {
    this.authService.getProfile().subscribe({ next: (user) => this.applyUser(user) });
  }

  // Vrai si le formulaire est différent de sa valeur de départ (sert à activer le bouton).
  modifie(): boolean {
    return JSON.stringify(this.form.getRawValue()) !== this.initial;
  }

  // Vrai si le permis du chauffeur a dépassé sa date d'expiration (affiché « (expiré) »).
  permisExpire(): boolean {
    const date = this.user()?.dateExpirationPermis;
    return !!date && new Date(date).getTime() < Date.now();
  }

  // Clic sur une carte de thème : si ce n'est pas déjà le thème actuel, on bascule (ThemeService).
  setTheme(t: string): void {
    if (t === this.currentTheme()) return;
    this.themeService.toggleTheme();
    this.currentTheme.set(this.themeService.getTheme());
  }

  // Clic sur « Enregistrer les modifications ».
  // Envoie PUT /api/auth/me via authService.updateProfile (qui réenregistre aussi le jeton).
  // Succès : on recharge le profil et on affiche un toast vert.
  // Erreur (ex. e-mail déjà utilisé par un autre compte) : toast rouge avec le message du serveur.
  // Le serveur revérifie tout : l'écran ne fait que guider la saisie.
  save(): void {
    if (this.form.invalid || !this.modifie()) return;
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.authService.updateProfile({ nom: v.nom!, prenom: v.prenom!, email: v.email!, telephone: v.telephone || '' }).subscribe({
      next: () => {
        this.saving.set(false);
        this.loadProfile();
        this.notify.success('Profil mis à jour avec succès !');
      },
      error: (e) => {
        this.saving.set(false);
        this.notify.error(e.error?.message || 'Erreur lors de la mise à jour du profil');
      },
    });
  }
}
