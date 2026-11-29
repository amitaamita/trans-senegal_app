import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * L'écran d'inscription, à l'adresse /register (page publique, sans guard).
 * Un nouveau voyageur crée son compte : prénom, nom, e-mail, téléphone, mot de passe.
 * Un composant = un morceau d'écran (code + gabarit HTML + styles) ; « standalone: true » :
 * il déclare lui-même ce qu'il utilise dans « imports ».
 * APPELLE LE SERVEUR : POST /api/auth/inscription (via AuthService.register)
 * DANS LE PARCOURS : avant /login. Après l'inscription, on est renvoyé vers /login pour se connecter.
 */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  // Gabarit inline : formulaire relié à l'objet form ([formGroup]) ; chaque champ est relié
  // à une case du formulaire par formControlName. Le clic sur « Créer mon compte » déclenche onSubmit().
  template: `
    <div class="auth-page">
      <div class="auth-left animate-fade-in">
        <div class="auth-left-content">
          <div class="auth-logo animate-float">
            <span class="material-icons">directions_bus</span>
          </div>
          <h1>Rejoignez <span>Trans Sénégal</span></h1>
          <p>Créez votre compte et réservez votre premier trajet en quelques minutes</p>
        </div>
      </div>
      <div class="auth-right">
        <div class="auth-form-container animate-fade-in-up">
          <h2>Inscription</h2>
          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-row">
              <div class="form-group stagger-2 animate-fade-in-up">
                <label class="form-label">Prénom</label>
                <input class="form-control" formControlName="prenom" placeholder="Anta">
              </div>
              <div class="form-group stagger-3 animate-fade-in-up">
                <label class="form-label">Nom</label>
                <input class="form-control" formControlName="nom" placeholder="Diop">
              </div>
            </div>
            <div class="form-group stagger-4 animate-fade-in-up">
              <label class="form-label">Email</label>
              <input class="form-control" type="email" formControlName="email" placeholder="votre@email.com">
            </div>
            <div class="form-group stagger-5 animate-fade-in-up">
              <label class="form-label">Téléphone</label>
              <input class="form-control" formControlName="telephone" placeholder="+221 77 123 45 67">
            </div>
            <div class="form-group stagger-6 animate-fade-in-up">
              <label class="form-label">Mot de passe</label>
              <input class="form-control" type="password" formControlName="motDePasse" placeholder="••••••••">
            </div>
            @if (error) {
              <div class="auth-error animate-scale-in"><span class="material-icons">error</span>{{error}}</div>
            }
            <button class="btn btn-primary btn-block btn-lg stagger-7 animate-fade-in-up" type="submit" [disabled]="loading">
              @if (loading) { <span class="spinner spinner-sm" style="border-color:rgba(255,255,255,.3);border-top-color:#fff;"></span> }
              @else { Créer mon compte }
            </button>
          </form>
          <p class="auth-footer">Déjà inscrit ? <a routerLink="/login">Se connecter</a></p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-page { display: flex; min-height: 100vh; }
    .auth-left {
      flex: 1; background: var(--gradient-dark); color: #fff;
      display: flex; align-items: center; justify-content: center; padding: 60px;
      position: relative; overflow: hidden;
    }
    .auth-left::before {
      content: ''; position: absolute; width: 400px; height: 400px;
      background: radial-gradient(circle, rgba(var(--primary-rgb),0.3), transparent 70%);
      bottom: -100px; left: -100px; border-radius: 50%;
    }
    .auth-left-content { position: relative; z-index: 1; max-width: 420px; }
    .auth-logo {
      width: 80px; height: 80px; background: var(--gradient-primary);
      border-radius: var(--radius-lg); display: flex; align-items: center;
      justify-content: center; margin-bottom: 24px; box-shadow: 0 8px 32px rgba(var(--primary-rgb),0.4);
    }
    .auth-logo .material-icons { font-size: 40px; color: #fff; }
    .auth-left h1 { font-family: var(--font-display); font-size: 2.25rem; font-weight: 800; margin-bottom: 12px; }
    .auth-left h1 span { color: var(--secondary); }
    .auth-left p { color: rgba(255,255,255,0.7); font-size: 1rem; line-height: 1.6; }
    .auth-right { flex: 1; display: flex; align-items: center; justify-content: center; background: var(--bg-primary); padding: 40px; overflow-y: auto; }
    .auth-form-container { width: 100%; max-width: 460px; opacity: 0; }
    .auth-form-container h2 { font-family: var(--font-display); font-size: 1.75rem; font-weight: 700; margin-bottom: 24px; }
    .form-row { display: flex; gap: 12px; }
    .form-row .form-group { flex: 1; }
    .auth-error {
      display: flex; align-items: center; gap: 8px; padding: 12px 16px;
      background: var(--danger-light); color: var(--danger); border-radius: var(--radius-sm);
      font-size: 0.875rem; margin-bottom: 16px;
    }
    .auth-error .material-icons { font-size: 20px; }
    .auth-footer { text-align: center; margin-top: 24px; color: var(--text-secondary); font-size: 0.938rem; }
    .auth-footer a { color: var(--primary); font-weight: 600; text-decoration: none; }
    .auth-footer a:hover { text-decoration: underline; }
    @media (max-width: 900px) {
      .auth-page { flex-direction: column; }
      .auth-left { padding: 40px 24px; min-height: auto; }
      .auth-left h1 { font-size: 1.75rem; }
    }
    @media (max-width: 480px) {
      .form-row { flex-direction: column; gap: 0; }
    }
  `]
})
export class RegisterComponent {
  // form = formulaire réactif (FormGroup) ; loading = attente de la réponse ; error = message affiché.
  form: FormGroup;
  loading = false;
  error = '';

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private ns: NotificationService,
    private router: Router
  ) {
    // Validators : tous les champs sont obligatoires, l'e-mail doit être valide et le mot de passe
    // faire au moins 6 caractères. Le champ role n'apparaît pas à l'écran : il vaut toujours
    // 'PASSAGER', car cet écran sert à créer des comptes passagers.
    // Le serveur revérifie ces données (un e-mail déjà utilisé sera refusé, par exemple).
    this.form = this.fb.group({
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', Validators.required],
      motDePasse: ['', [Validators.required, Validators.minLength(6)]],
      role: ['PASSAGER', Validators.required]
    });
  }


  // Appelée au clic sur « Créer mon compte ».
  // Si le formulaire est invalide, rien ne part. Sinon : POST /api/auth/inscription.
  // Succès : toast « Compte créé » puis Router.navigate vers /login (on ne connecte pas automatiquement).
  // Erreur : on affiche le message renvoyé par le serveur, sinon un message générique.
  onSubmit(): void {
    if (this.form.invalid) return;
    this.loading = true;
    this.error = '';
    this.auth.register(this.form.value).subscribe({
      next: () => {
        this.ns.success('Compte créé avec succès ! Connectez-vous.');
        this.router.navigate(['/login']);
      },
      error: (e) => { this.error = e.error?.message || 'Erreur lors de l\'inscription'; this.loading = false; },
      complete: () => { this.loading = false; }
    });
  }
}
