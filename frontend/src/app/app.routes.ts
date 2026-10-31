import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent) },
  {
    path: 'passager',
    canActivateChild: [authGuard, roleGuard('PASSAGER')],
    loadComponent: () => import('./shared/components/navbar/navbar.component').then(m => m.NavbarComponent),
    children: [
      { path: '', loadComponent: () => import('./features/passager/dashboard-passager/dashboard-passager.component').then(m => m.DashboardPassagerComponent) },
      { path: 'recherche', loadComponent: () => import('./features/passager/recherche/recherche.component').then(m => m.RechercheComponent) },
      { path: 'reservation/:trajetId', loadComponent: () => import('./features/passager/reservation/reservation.component').then(m => m.ReservationComponent) },
      { path: 'paiement/:reservationId', loadComponent: () => import('./features/passager/paiement/paiement.component').then(m => m.PaiementComponent) },
      { path: 'billet/:id', loadComponent: () => import('./features/passager/billet/billet.component').then(m => m.BilletComponent) },
      { path: 'historique', loadComponent: () => import('./features/passager/historique/historique.component').then(m => m.HistoriqueComponent) },
      { path: 'suivi/:trajetId', loadComponent: () => import('./features/passager/suivi/suivi.component').then(m => m.SuiviComponent) },
      { path: 'profil', loadComponent: () => import('./features/passager/profil/profil.component').then(m => m.ProfilComponent) }
    ]
  },
  {
    path: 'compagnie',
    canActivateChild: [authGuard, roleGuard('COMPAGNIE')],
    loadComponent: () => import('./shared/components/navbar/navbar.component').then(m => m.NavbarComponent),
    children: [
      { path: '', loadComponent: () => import('./features/compagnie/dashboard-compagnie/dashboard-compagnie.component').then(m => m.DashboardCompagnieComponent) },
      { path: 'trajets', loadComponent: () => import('./features/compagnie/gestion-trajets/gestion-trajets.component').then(m => m.GestionTrajetsComponent) },
      { path: 'vehicules', loadComponent: () => import('./features/compagnie/gestion-vehicules/gestion-vehicules.component').then(m => m.GestionVehiculesComponent) },
      { path: 'chauffeurs', loadComponent: () => import('./features/compagnie/gestion-chauffeurs/gestion-chauffeurs.component').then(m => m.GestionChauffeursComponent) },
      { path: 'scan', loadComponent: () => import('./features/compagnie/scan/scan.component').then(m => m.ScanComponent) },
      { path: 'reservations', loadComponent: () => import('./features/compagnie/reservations-compagnie/reservations-compagnie.component').then(m => m.ReservationsCompagnieComponent) },
      { path: 'profil', loadComponent: () => import('./features/passager/profil/profil.component').then(m => m.ProfilComponent) }
    ]
  },
  {
    path: 'chauffeur',
    canActivateChild: [authGuard, roleGuard('CHAUFFEUR')],
    loadComponent: () => import('./shared/components/navbar/navbar.component').then(m => m.NavbarComponent),
    children: [
      { path: '', loadComponent: () => import('./features/chauffeur/dashboard-chauffeur/dashboard-chauffeur.component').then(m => m.DashboardChauffeurComponent) },
      { path: 'trajets', loadComponent: () => import('./features/chauffeur/mes-trajets/mes-trajets.component').then(m => m.MesTrajetsComponent) },
      { path: 'gps/:trajetId', loadComponent: () => import('./features/chauffeur/gps/gps.component').then(m => m.GpsComponent) },
      { path: 'gps', redirectTo: '', pathMatch: 'full' },
      { path: 'profil', loadComponent: () => import('./features/passager/profil/profil.component').then(m => m.ProfilComponent) }
    ]
  },
  {
    path: 'admin',
    canActivateChild: [authGuard, roleGuard('ADMINISTRATEUR')],
    loadComponent: () => import('./shared/components/navbar/navbar.component').then(m => m.NavbarComponent),
    children: [
      { path: '', loadComponent: () => import('./features/admin/dashboard-admin/dashboard-admin.component').then(m => m.DashboardAdminComponent) },
      { path: 'utilisateurs', loadComponent: () => import('./features/admin/gestion-utilisateurs/gestion-utilisateurs.component').then(m => m.GestionUtilisateursComponent) },
      { path: 'gares', loadComponent: () => import('./features/admin/gestion-gares/gestion-gares.component').then(m => m.GestionGaresComponent) },
      { path: 'compagnies', loadComponent: () => import('./features/admin/gestion-compagnies-admin/gestion-compagnies-admin.component').then(m => m.GestionCompagniesAdminComponent) },
      { path: 'bus-carte', loadComponent: () => import('./features/admin/bus-carte/bus-carte.component').then(m => m.BusCarteComponent) },
      { path: 'profil', loadComponent: () => import('./features/passager/profil/profil.component').then(m => m.ProfilComponent) }
    ]
  },
  { path: '**', redirectTo: '/login' }
];