import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Barre de menu du haut, commune aux 4 espaces : /passager, /compagnie, /chauffeur, /admin.
 * Dans app.routes.ts, chaque espace charge ce composant comme « parent » : la barre reste en haut
 * et la page demandée (ex. /compagnie/trajets) s'affiche dedans, à l'endroit du <router-outlet>.
 * Les liens changent selon le rôle de la personne connectée (PASSAGER, COMPAGNIE, CHAUFFEUR,
 * ADMINISTRATEUR). Elle contient aussi le bouton mode clair/sombre, le menu « Mon Profil /
 * Déconnexion » et, sur téléphone, un tiroir latéral (menu hamburger).
 * APPELLE LE SERVEUR : aucune adresse d'API. Le rôle et le nom viennent du localStorage
 * (enregistrés à la connexion) via AuthService.
 * DANS LE PARCOURS : visible sur toutes les pages après la connexion.
 * Attention : cacher un lien ne protège rien. Ce sont les gardes de route (roleGuard) et
 * surtout le serveur qui empêchent un passager d'ouvrir les pages ou l'API de l'admin.
 *
 * Vocabulaire : un composant = une classe TypeScript + son gabarit HTML + son style ;
 * Router = le service Angular qui change de page (router.navigate([...])).
 */
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  // Gabarit HTML inline. Le bloc <ng-template #navLinks> contient les liens de chaque rôle
  // (*ngIf="role === 'COMPAGNIE'" ...) ; il est réutilisé deux fois avec *ngTemplateOutlet :
  // dans la barre (ordinateur) et dans le tiroir (téléphone). routerLink="trajets" est relatif :
  // dans l'espace compagnie il mène à /compagnie/trajets. routerLinkActive colore le lien actif.
  // <router-outlet> = l'endroit où Angular affiche la page enfant.
  template: `
    <nav class="navbar" [class.scrolled]="scrolled">
      <div class="navbar-inner">
        <div class="navbar-brand" routerLink=".">
          <span class="material-icons brand-icon">directions_bus</span>
          <span class="brand-text">Trans <span class="brand-highlight">Sénégal</span></span>
        </div>

        <div class="navbar-center" [class.center-chauffeur]="role === 'CHAUFFEUR'" [class.center-passager]="role === 'PASSAGER'" [class.center-admin]="role === 'ADMINISTRATEUR'">
          <ng-container *ngTemplateOutlet="navLinks"></ng-container>
        </div>

        <ng-template #navLinks>
          <ng-container *ngIf="role === 'CHAUFFEUR'">
            <a routerLink="." routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}">
              <span class="material-icons">dashboard</span><span>Accueil</span>
            </a>
            <a routerLink="trajets" routerLinkActive="active">
              <span class="material-icons">route</span><span>Mes Trajets</span>
            </a>
          </ng-container>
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
              <span class="material-icons">dashboard</span><span>Tableau de bord</span>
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
        </ng-template>

        <div class="navbar-actions">
          <button class="theme-toggle" (click)="toggleTheme()" [attr.aria-label]="isDark ? 'Mode clair' : 'Mode sombre'">
            <span class="material-icons">{{isDark ? 'dark_mode' : 'light_mode'}}</span>
          </button>
          <div class="user-menu" (click)="menuOpen = !menuOpen">
            <div class="user-avatar">{{initials}}</div>
            <span class="user-name hide-mobile">{{displayName}}</span>
            <span class="material-icons">expand_more</span>
            @if (menuOpen) {
              <div class="dropdown-menu animate-scale-in">
                <a (click)="goProfile()"><span class="material-icons">person</span>Mon Profil</a>
                <hr>
                <a class="logout" (click)="logout()"><span class="material-icons">logout</span>Déconnexion</a>
              </div>
            }
          </div>
          <button class="hamburger" (click)="toggleMobileMenu()"
                  [attr.aria-label]="mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'"
                  [attr.aria-expanded]="mobileMenuOpen" aria-controls="mobile-drawer">
            <span class="material-icons">{{ mobileMenuOpen ? 'close' : 'menu' }}</span>
          </button>
        </div>
      </div>
    </nav>

    <!-- Tiroir latéral : mobile uniquement -->
    <div class="mobile-overlay" [class.open]="mobileMenuOpen" (click)="closeMobileMenu()"></div>
    <aside id="mobile-drawer" class="mobile-drawer" [class.open]="mobileMenuOpen" [attr.aria-hidden]="!mobileMenuOpen">
      <div class="drawer-user">
        <div class="user-avatar">{{initials}}</div>
        <span class="drawer-user-name">{{displayName}}</span>
      </div>
      <nav class="drawer-links" (click)="closeMobileMenu()">
        <ng-container *ngTemplateOutlet="navLinks"></ng-container>
      </nav>
      <div class="drawer-footer">
        <a (click)="goProfile()"><span class="material-icons">person</span>Mon Profil</a>
        <a class="logout" (click)="logout()"><span class="material-icons">logout</span>Déconnexion</a>
      </div>
    </aside>

    <main class="main-content"><router-outlet></router-outlet></main>
  `,
  styles: [`
    .navbar {
      position: fixed; top: 0; left: 0; right: 0; z-index: 1200;
      height: var(--navbar-height);
      background: var(--navbar-bg);
      border-bottom: 1px solid transparent;
      backdrop-filter: blur(20px);
      transition: var(--transition);
      animation: fadeInDown 0.5s ease;
    }
    :host-context([data-theme="sombre"]) .navbar { border-bottom-color: var(--border); }
    .navbar.scrolled { box-shadow: var(--shadow-lg); }
    .navbar-inner {
      max-width: 1400px; margin: 0 auto; height: 100%;
      display: flex; align-items: center; position: relative;
      padding: 0 20px; width: 100%; min-width: 0;
      gap: 16px;
    }
    .navbar-brand {
      display: flex; align-items: center; gap: 8px; flex-shrink: 0; cursor: pointer; text-decoration: none; white-space: nowrap;
    }
    .brand-icon { font-size: 26px; color: #fff; }
    .brand-text { font-family: var(--font-display); font-size: 1.15rem; font-weight: 700; color: #fff; }
    .brand-highlight { color: var(--secondary); }
    .navbar-center {
      position: relative; z-index: 3; display: flex; align-items: center;
      gap: 3px; min-width: 0; margin-left: 60px;
    }
    .navbar-center.center-chauffeur,
    .navbar-center.center-passager,
    .navbar-center.center-admin {
      position: absolute; left: 50%; transform: translateX(-50%); margin-left: 0;
    }
    .navbar-center a {
      display: flex; align-items: center; gap: 4px; padding: 6px 9px;
      border-radius: var(--radius-sm, 10px) !important; color: rgba(255,255,255,0.88);
      font-size: 0.85rem; font-weight: 500; text-decoration: none;
      transition: var(--transition-fast); white-space: nowrap; flex-shrink: 0;
    }
    .navbar-center a .material-icons { font-size: 17px; }
    .navbar-center a:hover { color: #fff; background: rgba(255,255,255,0.14); border-radius: var(--radius-sm, 10px) !important; }
    .navbar-center a.active { color: #fff; background: rgba(255,255,255,0.24); font-weight: 600; border-radius: var(--radius-sm, 10px) !important; }
    .navbar-actions {
      display: flex; align-items: center; gap: 12px; margin-left: auto; flex-shrink: 0;
    }
    .theme-toggle {
      width: 34px; height: 34px; border-radius: 50%; border: none;
      background: rgba(255,255,255,0.12); color: #fff; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: var(--transition-fast); flex-shrink: 0;
    }
    .theme-toggle:hover { background: rgba(255,255,255,0.2); transform: rotate(15deg); }
    .theme-toggle .material-icons { font-size: 18px; }
    .user-menu {
      position: relative; display: flex; align-items: center; gap: 8px;
      padding: 3px 10px 3px 3px; border-radius: 24px;
      background: rgba(255,255,255,0.12); cursor: pointer;
      transition: var(--transition-fast); flex-shrink: 0;
    }
    .user-menu:hover { background: rgba(255,255,255,0.2); }
    .user-avatar {
      width: 32px; height: 32px; border-radius: 50%;
      background: var(--secondary-dark); color: var(--on-secondary);
      display: flex; align-items: center; justify-content: center;
      font-size: 0.8rem; font-weight: 700; flex-shrink: 0;
    }
    .user-name { display: block; max-width: 150px; overflow: hidden; text-overflow: ellipsis; color: #fff; font-size: 0.82rem; font-weight: 500; line-height: 1.2; white-space: nowrap; }
    .user-menu .material-icons { color: rgba(255,255,255,0.7); font-size: 18px; }
    .dropdown-menu {
      position: absolute; top: calc(100% + 8px); right: 0; min-width: 200px;
      background: var(--bg-card); border-radius: var(--radius-sm);
      box-shadow: var(--shadow-lg); border: 1px solid var(--border);
      padding: 8px 0; z-index: 1201;
    }
    .dropdown-menu a {
      display: flex; align-items: center; gap: 10px; padding: 10px 18px;
      color: var(--text-primary); text-decoration: none; font-size: 0.875rem;
      transition: var(--transition-fast); cursor: pointer;
    }
    .dropdown-menu .material-icons { color: var(--text-secondary); }
    .dropdown-menu a:hover { background: var(--primary-light); color: var(--primary); }
    .dropdown-menu a:hover .material-icons { color: var(--primary); }
    .dropdown-menu a.logout:hover { background: var(--danger-light); color: var(--danger); }
    .dropdown-menu a.logout:hover .material-icons { color: var(--danger); }
    .dropdown-menu hr { border: none; border-top: 1px solid var(--border-light); margin: 4px 0; }
    .main-content { margin-top: var(--navbar-height); min-height: calc(100vh - var(--navbar-height)); }
    .hamburger, .mobile-overlay, .mobile-drawer { display: none; }
    @media (max-width: 820px) {
      .navbar-center { display: none; }
      .hide-mobile { display: none; }
      .navbar-inner { padding: 0 16px; gap: 8px; }
      .navbar-actions { gap: 8px; }
      .hamburger {
        display: flex; align-items: center; justify-content: center;
        width: 40px; height: 40px; border-radius: 10px; border: none;
        background: rgba(255,255,255,0.12); color: #fff; cursor: pointer; flex-shrink: 0;
      }
      .hamburger:hover { background: rgba(255,255,255,0.2); }
      .mobile-overlay {
        display: block; position: fixed; inset: var(--navbar-height) 0 0 0; z-index: 1150;
        background: rgba(0,0,0,0.45); opacity: 0; pointer-events: none; transition: opacity 0.25s ease;
      }
      .mobile-overlay.open { opacity: 1; pointer-events: auto; }
      .mobile-drawer {
        display: flex; flex-direction: column; position: fixed; z-index: 1190;
        top: var(--navbar-height); right: 0; bottom: 0; width: min(280px, 85vw);
        background: var(--bg-card); border-left: 1px solid var(--border); box-shadow: var(--shadow-lg);
        transform: translateX(100%); visibility: hidden;
        transition: transform 0.25s ease, visibility 0.25s;
        overflow-y: auto;
      }
      .mobile-drawer.open { transform: translateX(0); visibility: visible; }
      .drawer-user {
        display: flex; align-items: center; gap: 10px; padding: 16px;
        border-bottom: 1px solid var(--border-light);
      }
      .drawer-user-name { color: var(--text-primary); font-weight: 600; font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .drawer-links { display: flex; flex-direction: column; padding: 8px; gap: 2px; }
      .drawer-links a, .drawer-footer a {
        display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 10px;
        color: var(--text-primary); text-decoration: none; font-size: 0.92rem; cursor: pointer;
      }
      .drawer-links a .material-icons, .drawer-footer a .material-icons { color: var(--text-secondary); font-size: 20px; }
      .drawer-links a:hover, .drawer-footer a:hover { background: var(--primary-light); color: var(--primary); }
      .drawer-links a.active { background: var(--primary-light); color: var(--primary); font-weight: 600; }
      .drawer-links a.active .material-icons { color: var(--primary); }
      .drawer-footer { margin-top: auto; padding: 8px; border-top: 1px solid var(--border-light); }
      .drawer-footer a.logout:hover { background: var(--danger-light); color: var(--danger); }
    }
    @media (max-width: 1200px) and (min-width: 821px) {
      .navbar-inner { padding: 0 12px; gap: 8px; }
      .navbar-center { gap: 4px; margin-left: 16px; }
      .navbar-center a { padding: 5px 8px; font-size: 0.82rem; }
      .user-name { max-width: 100px; }
    }
  `]
})
// La classe de la barre. Les services sont reçus par le constructeur : AuthService (rôle, nom,
// déconnexion), ThemeService (mode clair/sombre), Router (changer de page).
export class NavbarComponent {
  // role : lu une fois à la création (ex. 'COMPAGNIE'). scrolled : la page a défilé de plus de
  // 20 px (la barre change d'aspect). menuOpen : menu utilisateur ouvert. mobileMenuOpen : tiroir ouvert.
  role = this.authService.getRole() || '';
  isDark = this.themeService.isDark();
  scrolled = false;
  menuOpen = false;
  mobileMenuOpen = false;

  // Le constructeur écoute le défilement de la page pour mettre à jour « scrolled ».
  constructor(private authService: AuthService, private themeService: ThemeService, private router: Router) {
    window.addEventListener('scroll', () => { this.scrolled = window.scrollY > 20; });
  }

  // Clic sur le bouton hamburger (téléphone) : ouvre ou ferme le tiroir et ferme le menu utilisateur.
  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
    this.menuOpen = false;
  }

  // Ferme le tiroir (clic sur le fond gris, sur un lien, ou touche Échap).
  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  // @HostListener : Angular appelle cette méthode quand on appuie sur Échap dans la page.
  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMobileMenu();
  }

  // Referme le tiroir si l'écran repasse en taille desktop
  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth > 820) this.closeMobileMenu();
  }

  // Nom affiché en haut à droite : le nom de la compagnie pour une COMPAGNIE,
  // sinon « prénom nom » (ex. « Moussa Ndiaye »), sinon l'email.
  get displayName(): string {
    const info = this.authService.getUserInfo();
    if (this.role === 'COMPAGNIE') {
      return info?.nomCompagnie || info?.nom || 'Compagnie';
    }
    const name = `${info?.prenom || ''} ${info?.nom || ''}`.trim();
    return name || info?.email || 'Utilisateur';
  }

  // Initiales dans le rond de l'avatar (ex. « Moussa Ndiaye » -> « MN »), « TS » par défaut.
  get initials(): string {
    const name = this.displayName;
    return name.split(' ').map(w => w[0]).filter(Boolean).join('').substring(0, 2).toUpperCase() || 'TS';
  }

  // Clic sur l'icône soleil/lune : bascule entre mode clair et mode sombre (ThemeService).
  toggleTheme(): void {
    this.themeService.toggleTheme();
    this.isDark = !this.isDark;
  }

  // Clic sur « Mon Profil » : ferme les menus et va vers la page profil de l'espace
  // (ex. /chauffeur/profil ou /compagnie/profil).
  goProfile(): void {
    this.menuOpen = false;
    this.mobileMenuOpen = false;
    this.router.navigate([this.authService.getRoleRoute(), 'profil']);
  }

  // Clic sur « Déconnexion » : AuthService efface le jeton et l'utilisateur du localStorage
  // puis renvoie vers /login.
  logout(): void { this.authService.logout(); }
}
