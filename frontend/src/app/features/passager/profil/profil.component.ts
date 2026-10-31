import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ThemeService } from '../../../core/services/theme.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-profil',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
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
          <div class="avatar-circle">
            {{ initials() }}
          </div>
          <h2 class="profile-name">{{ form.get('prenom')?.value }} {{ form.get('nom')?.value }}</h2>
          <p class="profile-email">{{ form.get('email')?.value }}</p>
          <div class="profile-badge">
            <span class="badge badge-info">{{ roleLabel() }}</span>
          </div>
        </div>

        <!-- Edit Form -->
        <div class="card form-card stagger-3 animate-fade-in-up" style="opacity:0">
          <h3 class="card-title">Modifier mes informations</h3>
          <form [formGroup]="form" (ngSubmit)="save()" class="profile-form">
            <div class="form-row">
              <div class="form-group">
                <label>Prénom</label>
                <input type="text" formControlName="prenom" class="form-control" placeholder="Prénom" />
              </div>
              <div class="form-group">
                <label>Nom</label>
                <input type="text" formControlName="nom" class="form-control" placeholder="Nom" />
              </div>
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" formControlName="email" class="form-control" placeholder="Email" />
            </div>
            <div class="form-group">
              <label>Téléphone</label>
              <input type="tel" formControlName="telephone" class="form-control" placeholder="+221 7X XXX XX XX" />
            </div>
            <button type="submit" class="btn btn-primary btn-block" [disabled]="form.invalid">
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
    .profile-grid { display: grid; grid-template-columns: 280px 1fr; gap: 24px; }
    .profile-card { text-align: center; padding: 40px 24px; grid-row: span 2; display: flex; flex-direction: column; align-items: center; }
    .avatar-circle {
      width: 90px; height: 90px; border-radius: 50%; background: linear-gradient(135deg, var(--primary, #1a73e8), #6c5ce7);
      display: flex; align-items: center; justify-content: center; color: #fff; font-size: 32px; font-weight: 800; margin-bottom: 16px; letter-spacing: 1px;
    }
    .profile-name { font-size: 20px; font-weight: 800; color: var(--text-primary); margin: 0 0 6px 0; }
    .profile-email { font-size: 14px; color: var(--text-muted); margin: 0 0 16px 0; }
    .profile-badge { margin-top: 8px; }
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
    .theme-card { padding: 28px; }
    .theme-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .theme-option {
      display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-radius: 14px;
      border: 2px solid var(--border-light, #e8eaed); cursor: pointer; transition: all 0.25s; font-weight: 600; color: var(--text-primary);
    }
    .theme-option:hover { border-color: var(--primary, #1a73e8); transform: translateY(-2px); }
    .theme-option.active { border-color: var(--primary, #1a73e8); background: rgba(26,115,232,0.06); }
    .theme-icon { font-size: 24px; color: var(--primary); }
    .badge { padding: 4px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; }
    .badge-info { background: rgba(26,115,232,0.12); color: #1a73e8; }
    @media (max-width: 768px) {
      .profile-grid { grid-template-columns: 1fr; }
      .profile-card { grid-row: auto; }
      .form-row { grid-template-columns: 1fr; }
    }
  `],
})
export class ProfilComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private themeService = inject(ThemeService);
  private notify = inject(NotificationService);

  homeRoute = this.authService.getRoleRoute();
  currentTheme = signal<string>('clair');
  form = this.fb.group({
    nom: ['', Validators.required],
    prenom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telephone: [''],
  });

  initials = signal('U');
  roleLabel = signal('Passager');

  private readonly roleLabels: Record<string, string> = {
    ADMINISTRATEUR: 'Administrateur', COMPAGNIE: 'Compagnie', CHAUFFEUR: 'Chauffeur', PASSAGER: 'Passager',
  };

  private applyUser(user: any): void {
    this.form.patchValue({ nom: user.nom || '', prenom: user.prenom || '', email: user.email || '', telephone: user.telephone || '' });
    this.initials.set(((user.prenom?.[0] || '') + (user.nom?.[0] || '')).toUpperCase() || 'U');
    if (user.role) this.roleLabel.set(this.roleLabels[user.role] || user.role);
  }

  ngOnInit(): void {
    const raw = localStorage.getItem('ts_user');
    if (raw) {
      try { this.applyUser(JSON.parse(raw)); } catch { /* ignore */ }
    }
    this.authService.getProfile().subscribe({ next: (user) => this.applyUser(user) });
    this.currentTheme.set(this.themeService.getTheme());
  }

  setTheme(t: string): void {
    if (t === this.currentTheme()) return;
    this.themeService.toggleTheme();
    this.currentTheme.set(this.themeService.getTheme());
  }

  save(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.authService.updateProfile({ nom: v.nom!, prenom: v.prenom!, email: v.email!, telephone: v.telephone || '' }).subscribe({
      next: (res) => {
        this.applyUser({ ...res, telephone: v.telephone });
        this.notify.success('Profil mis à jour avec succès !');
      },
      error: (e) => this.notify.error(e.error?.message || 'Erreur lors de la mise à jour du profil'),
    });
  }
}
