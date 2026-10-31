import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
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
          <p class="auth-subtitle">Choisissez votre profil</p>
          <div class="role-selector stagger-1 animate-fade-in-up">
            <div class="role-card" [class.active]="form.get('role')?.value === 'PASSAGER'" (click)="setRole('PASSAGER')">
              <span class="material-icons">person</span><span>Passager</span>
            </div>
            <div class="role-card" [class.active]="form.get('role')?.value === 'CHAUFFEUR'" (click)="setRole('CHAUFFEUR')">
              <span class="material-icons">drive_eta</span><span>Chauffeur</span>
            </div>
            <div class="role-card" [class.active]="form.get('role')?.value === 'COMPAGNIE'" (click)="setRole('COMPAGNIE')">
              <span class="material-icons">business</span><span>Compagnie</span>
            </div>
          </div>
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
    .auth-form-container h2 { font-family: var(--font-display); font-size: 1.75rem; font-weight: 700; margin-bottom: 4px; }
    .auth-subtitle { color: var(--text-secondary); margin-bottom: 24px; }
    .role-selector { display: flex; gap: 12px; margin-bottom: 24px; }
    .role-card {
      flex: 1; padding: 16px 12px; border: 2px solid var(--border); border-radius: var(--radius-sm);
      text-align: center; cursor: pointer; transition: var(--transition);
      background: var(--bg-card); opacity: 0;
    }
    .role-card:hover { border-color: var(--primary); }
    .role-card.active { border-color: var(--primary); background: var(--primary-light); }
    .role-card .material-icons { font-size: 28px; color: var(--primary); display: block; margin-bottom: 6px; }
    .role-card span:last-child { font-size: 0.813rem; font-weight: 600; color: var(--text-primary); }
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
      .role-selector { flex-direction: column; }
      .form-row { flex-direction: column; gap: 0; }
    }
  `]
})
export class RegisterComponent {
  form: FormGroup;
  loading = false;
  error = '';

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private ns: NotificationService,
    private router: Router
  ) {
    this.form = this.fb.group({
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', Validators.required],
      motDePasse: ['', [Validators.required, Validators.minLength(6)]],
      role: ['PASSAGER', Validators.required]
    });
  }

  setRole(role: string): void { this.form.patchValue({ role }); }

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
