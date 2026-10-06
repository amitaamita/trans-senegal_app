import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <nav class="navbar" [class.scrolled]="scrolled">
      <div class="navbar-inner">
        <div class="navbar-brand" routerLink=".">
          <span class="material-icons brand-icon">directions_bus</span>
          <span class="brand-text">Trans <span class="brand-highlight">Sénégal</span></span>
        </div>

        <div class="navbar-center" *ngIf="role !== 'CHAUFFEUR'">
          <ng-container *ngIf="role === 'PASSAGER'">
            <a routerLink="." routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              <span class="material-icons">dashboard</span><span>Accueil</span>
            </a>
            <a routerLink="recherche" routerLinkActive="active">
              <span class="material-icons">search</span><span>Rechercher</span>
            </a>
            <a routerLink="historique" routerLinkActive="active">
              <span class="material-icons">history</span><span>Historique</span>
            </a>
            <a routerLink="profil" routerLinkActive="active">
              <span class="material-icons">person</span><span>Profil</span>
            </a>
          </ng-container>
          <ng-container *ngIf="role === 'COMPAGNIE'">
            <a routerLink="." routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              <span class="material-icons">dashboard</span><span>Tableau de bord</span>
            </a>
            <a routerLink="trajets" routerLinkActive="active">
              <span class="material-icons">route</span><span>Trajets</span>
            </a>
            <a routerLink="vehicules" routerLinkActive="active">
              <span class="material-icons">directions_bus</span><span>Véhicules</span>
            </a>
            <a routerLink="chauffeurs" routerLinkActive="active">
              <span class="material-icons">badge</span><span>Chauffeurs</span>
            </a>
            <a routerLink="reservations" routerLinkActive="active">
              <span class="material-icons">receipt_long</span><span>Réservations</span>
            </a>
            <a routerLink="scan" routerLinkActive="active">
              <span class="material-icons">qr_code_scanner</span><span>Scanner</span>
            </a>
          </ng-container>
          <ng-container *ngIf="role === 'ADMINISTRATEUR'">
            <a routerLink="." routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              <span class="material-icons">dashboard</span><span>Dashboard</span>
            </a>
            <a routerLink="utilisateurs" routerLinkActive="active">
              <span class="material-icons">people</span><span>Utilisateurs</span>
            </a>
            <a routerLink="gares" routerLinkActive="active">
              <span class="material-icons">location_on</span><span>Gares</span>
            </a>
            <a routerLink="compagnies" routerLinkActive="active">
              <span class="material-icons">business</span><span>Compagnies</span>
            </a>
            <a routerLink="bus-carte" routerLinkActive="active">
              <span class="material-icons">map</span><span>Carte Bus</span>
            </a>
          </ng-container>
        </div>

        <div class="navbar-actions">
          <button class="theme-toggle" (click)="toggleTheme()" [attr.aria-label]="isDark ? 'Mode clair' : 'Mode sombre'">
            <span class="material-icons" [@iconAnim]="isDark ? 'moon' : 'sun'">{{isDark ? 'dark_mode' : 'light_mode'}}</span>
          </button>
          <div class="user-menu" (click)="menuOpen = !menuOpen">
            <div class="user-avatar">{{initials}}</div>
            @if (role === 'COMPAGNIE') {
              <span class="user-name hide-mobile">Transport Dakar<br>Dem Dikk</span>
            } @else {
              <span class="user-name hide-mobile">{{userName}}</span>
            }
            <span class="material-icons">expand_more</span>
            @if (menuOpen) {
              <div class="dropdown-menu animate-scale-in">
                <a (click)="goProfile()"><span class="material-icons">person</span>Mon Profil</a>
                <hr>
                <a class="logout" (click)="logout()"><span class="material-icons">logout</span>Déconnexion</a>
              </div>
            }
          </div>
        </div>
      </div>
    </nav>
    <main class="main-content"><router-outlet></router-outlet></main>
  `,
  styles: [`
    .navbar {
      position: fixed; top: 0; left: 0; right: 0; z-index: 100;
      height: var(--navbar-height);
      background: rgba(var(--primary-rgb), 0.95);
      backdrop-filter: blur(20px);
      transition: var(--transition);
      animation: fadeInDown 0.5s ease;
    }
    [data-theme="sombre"] .navbar { background: rgba(13,17,23,0.95); }
    .navbar.scrolled { box-shadow: var(--shadow-lg); }
    .navbar-inner {
      max-width: none; margin: 0 auto; height: 100%;
      display: grid; grid-template-columns: 260px minmax(0, 1fr) 350px; align-items: center;
      padding: 0 24px; column-gap: 24px; width: 100%; min-width: 0;
    }
    .navbar-brand {
      display: flex; align-items: center; gap: 10px; width: 260px; cursor: pointer; text-decoration: none; white-space: nowrap;
    }
    .brand-icon { font-size: 32px; color: #fff; }
    .brand-text { font-family: var(--font-display); font-size: 1.25rem; font-weight: 700; color: #fff; }
    .brand-highlight { color: var(--secondary); }
    .navbar-center { position: relative; z-index: 3; display: flex; align-items: center; justify-content: center; gap: 8px; min-width: 0; padding: 0 8px 0 40px; }
    .navbar-center a { flex: 0 0 auto; }
    .navbar-center a:last-child { margin-right: 80px; }
    .navbar-center a {
      display: flex; align-items: center; gap: 5px; padding: 8px 8px;
      border-radius: var(--radius-sm); color: rgba(255,255,255,0.8);
      text-decoration: none; font-size: 0.875rem; font-weight: 500;
      transition: var(--transition-fast); white-space: nowrap;
    }
    .navbar-center a:hover { background: rgba(255,255,255,0.12); color: #fff; }
    .navbar-center a.active { background: rgba(255,255,255,0.2); color: #fff; font-weight: 600; }
    .navbar-center .material-icons { font-size: 20px; }
    .navbar-actions { position: relative; z-index: 2; justify-self: end; display: flex; align-items: center; justify-content: flex-end; gap: 10px; width: 350px; white-space: nowrap; }
    .theme-toggle {
      background: rgba(255,255,255,0.15); border: none; color: #fff;
      width: 40px; height: 40px; border-radius: 50%; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: var(--transition); margin-left: 40px;
    }
    .theme-toggle:hover { background: rgba(255,255,255,0.25); transform: rotate(30deg); }
    .theme-toggle .material-icons { font-size: 22px; }
    .user-menu {
      position: relative; display: flex; align-items: center; gap: 8px; min-height: 48px; margin-left: 0; transform: translateX(0);
      cursor: pointer; padding: 4px 12px 4px 4px; border-radius: 50px;
      background: rgba(255,255,255,0.1); transition: var(--transition-fast);
    }
    .user-menu:hover { background: rgba(255,255,255,0.2); }
    .user-avatar {
      width: 34px; height: 34px; border-radius: 50%;
      background: var(--gradient-secondary); color: #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 0.8rem; font-weight: 700;
    }
    .user-name { display: block; width: 190px; color: #fff; font-size: 0.82rem; font-weight: 500; line-height: 1.2; white-space: normal; }
    .user-menu .material-icons { color: rgba(255,255,255,0.7); font-size: 18px; }
    .dropdown-menu {
      position: absolute; top: calc(100% + 8px); right: 0; min-width: 200px;
      background: var(--bg-card); border-radius: var(--radius-sm);
      box-shadow: var(--shadow-lg); border: 1px solid var(--border);
      padding: 8px 0; z-index: 200;
    }
    .dropdown-menu a {
      display: flex; align-items: center; gap: 10px; padding: 10px 18px;
      color: var(--text-primary); text-decoration: none; font-size: 0.875rem;
      transition: var(--transition-fast); cursor: pointer;
    }
    .dropdown-menu a:hover { background: var(--primary-light); color: var(--primary); }
    .dropdown-menu a.logout:hover { background: var(--danger-light); color: var(--danger); }
    .dropdown-menu hr { border: none; border-top: 1px solid var(--border-light); margin: 4px 0; }
    .main-content { margin-top: var(--navbar-height); min-height: calc(100vh - var(--navbar-height)); }
    @media (max-width: 768px) {
      .navbar-center { display: none; }
      .hide-mobile { display: none; }
    }
    @media (max-width: 1180px) and (min-width: 769px) {
      .navbar-inner { grid-template-columns: 210px minmax(0, 1fr) 280px; padding: 0 14px; column-gap: 12px; }
      .navbar-brand { width: 210px; }
      .navbar-center { gap: 2px; }
      .navbar-actions { width: 280px; gap: 8px; }
      .navbar-actions { gap: 8px; }
      .navbar-center a { padding: 8px 8px; }
      .user-name { width: 132px; }
    }
  `]
})
export class NavbarComponent {
  role = this.authService.getRole() || '';
  userName = `${this.authService.getUserInfo()?.prenom || ''} ${this.authService.getUserInfo()?.nom || ''}`;
  initials = this.userName.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
  isDark = this.themeService.isDark();
  scrolled = false;
  menuOpen = false;

  constructor(private authService: AuthService, private themeService: ThemeService, private router: Router) {
    window.addEventListener('scroll', () => { this.scrolled = window.scrollY > 20; });
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
    this.isDark = !this.isDark;
  }

  goProfile(): void {
    this.menuOpen = false;
    this.router.navigate([this.authService.getRoleRoute(), 'profil']);
  }

  logout(): void { this.authService.logout(); }
}