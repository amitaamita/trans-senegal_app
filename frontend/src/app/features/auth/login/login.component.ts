import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="auth-left animate-fade-in">
        <div class="auth-left-content">
          <div class="auth-logo animate-float">
            <span class="material-icons">directions_bus</span>
          </div>
          <h1>Trans <span>Sénégal</span></h1>
          <p>Réservez vos billets de transport interurbain en quelques clics</p>
          <div class="auth-features">
            <div class="auth-feature stagger-1 animate-fade-in-up">
              <span class="material-icons">search</span>
              <span>Recherche de trajets</span>
            </div>
            <div class="auth-feature stagger-2 animate-fade-in-up">
              <span class="material-icons">payment</span>
              <span>Paiement Mobile Money</span>
            </div>
            <div class="auth-feature stagger-3 animate-fade-in-up">
              <span class="material-icons">map</span>
              <span>Suivi GPS en temps réel</span>
            </div>
          </div>
        </div>
      </div>
      <div class="auth-right">
        <div class="auth-form-container animate-fade-in-up">
          <h2>Connexion</h2>
          <p class="auth-subtitle">Accédez à votre espace</p>
          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-group stagger-1 animate-fade-in-up">
              <label class="form-label">Adresse email</label>
              <input class="form-control" type="email" formControlName="email" placeholder="votre@email.com">
            </div>
            <div class="form-group stagger-2 animate-fade-in-up">
              <label class="form-label">Mot de passe</label>
              <div class="password-input-wrapper">
                <input class="form-control" [type]="showPassword ? 'text' : 'password'" formControlName="motDePasse" placeholder="••••••••">
                <button class="toggle-password" type="button" (click)="showPassword = !showPassword" [attr.aria-label]="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'">
                  <span class="material-icons">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
            </div>
            @if (error) {
              <div class="auth-error animate-scale-in">
                <span class="material-icons">error</span>{{error}}
              </div>
            }
            <button class="btn btn-primary btn-block btn-lg stagger-3 animate-fade-in-up" type="submit" [disabled]="loading">
              @if (loading) { <span class="spinner spinner-sm" style="border-color:rgba(255,255,255,.3);border-top-color:#fff;"></span> }
              @else { Se connecter }
            </button>
          </form>
          <p class="auth-footer">Pas encore de compte ? <a routerLink="/register">Créer un compte</a></p>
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
      top: -100px; right: -100px; border-radius: 50%;
    }
    .auth-left-content { position: relative; z-index: 1; max-width: 420px; }
    .auth-logo {
      width: 80px; height: 80px; background: var(--gradient-primary);
      border-radius: var(--radius-lg); display: flex; align-items: center;
      justify-content: center; margin-bottom: 24px; box-shadow: 0 8px 32px rgba(var(--primary-rgb),0.4);
    }
    .auth-logo .material-icons { font-size: 40px; color: #fff; }
    .auth-left h1 { font-family: var(--font-display); font-size: 2.5rem; font-weight: 800; margin-bottom: 12px; }
    .auth-left h1 span { color: var(--secondary); }
    .auth-left p { color: rgba(255,255,255,0.7); font-size: 1.063rem; line-height: 1.6; margin-bottom: 40px; }
    .auth-features { display: flex; flex-direction: column; gap: 16px; }
    .auth-feature {
      display: flex; align-items: center; gap: 12px; font-size: 0.938rem;
      color: rgba(255,255,255,0.85); opacity: 0;
    }
    .auth-feature .material-icons { color: var(--accent); font-size: 22px; }
    .auth-right {
      flex: 1; display: flex; align-items: center; justify-content: center;
      background: var(--bg-primary); padding: 40px;
    }
    .auth-form-container { width: 100%; max-width: 420px; opacity: 0; }
    .auth-form-container h2 { font-family: var(--font-display); font-size: 1.75rem; font-weight: 700; margin-bottom: 4px; }
    .auth-subtitle { color: var(--text-secondary); margin-bottom: 32px; }
    .password-input-wrapper { position: relative; }
    .password-input-wrapper .form-control { padding-right: 48px; }
    .toggle-password {
      position: absolute; top: 50%; right: 12px; transform: translateY(-50%);
      display: flex; align-items: center; justify-content: center; padding: 4px;
      border: 0; background: transparent; color: var(--text-muted); cursor: pointer;
    }
    .toggle-password:hover { color: var(--primary); }
    .toggle-password .material-icons { font-size: 20px; }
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
      .auth-features { display: none; }
    }
  `]
})
export class LoginComponent {
  form: FormGroup;
  loading = false;
  error = '';
  showPassword = false;

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private ns: NotificationService,
    private router: Router
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      motDePasse: ['', Validators.required]
    });
  }

  onSubmit(): void {
    if (this.form.invalid) return;
    this.loading = true;
    this.error = '';
    this.auth.login(this.form.value).subscribe({
      next: () => {
        this.ns.success('Connexion réussie !');
        this.router.navigate([this.auth.getRoleRoute()]);
      },
      error: (e) => {
        this.error = e.error?.message || 'Identifiants incorrects';
        this.loading = false;
      },
      complete: () => { this.loading = false; }
    });
  }
}
