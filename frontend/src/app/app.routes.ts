import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le « plan du site » : pour chaque adresse (URL), il dit quel écran afficher.
 * Ex. /passager/reservation/7 affiche l'écran de réservation du trajet n° 7.
 * Le site est découpé en 4 espaces, un par rôle : passager, compagnie, chauffeur, admin.
 * Chaque espace est protégé par deux guards (gardiens) : authGuard (« es-tu connecté ? »)
 * puis roleGuard('…') (« as-tu le bon rôle ? »).
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : consulté par le Router à chaque changement de page.
 *
 * loadComponent = chargement paresseux (lazy loading) : le code d'un écran n'est téléchargé
 * que la première fois qu'on visite cette page. Le site démarre donc plus vite.
 */
export const routes: Routes = [
  // Adresse vide (http://localhost:4200/) : on renvoie vers la page de connexion.
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  // Pages publiques (sans guard) : connexion et inscription, accessibles sans être connecté.
  { path: 'login', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent) },
  // ===== ESPACE PASSAGER (/passager/...) =====
  // canActivateChild : les guards sont vérifiés avant d'ouvrir CHACUNE des pages enfants.
  // Si Awa n'est pas connectée, authGuard la renvoie vers /login.
  // Si un chauffeur tape /passager/recherche, roleGuard le renvoie vers son espace /chauffeur.
  // Le composant parent NavbarComponent affiche la barre de menu ; la page enfant s'affiche dedans.
  // Attention : ces guards ne font que guider l'affichage. La vraie sécurité est sur le serveur,
  // qui vérifie le jeton et le rôle à chaque requête : même en contournant un guard, l'API refusera.
  {
    path: 'passager',
    canActivateChild: [authGuard, roleGuard('PASSAGER')],
    loadComponent: () => import('./shared/components/navbar/navbar.component').then(m => m.NavbarComponent),
    children: [
      // Ordre du parcours passager : tableau de bord → recherche → réservation (choix du siège)
      // → paiement → billet (QR code). Puis historique, suivi GPS du bus et profil.
      // « :trajetId », « :reservationId », « :id » sont des paramètres lus dans l'adresse.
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
  // ===== ESPACE COMPAGNIE (/compagnie/...) : réservé au rôle COMPAGNIE =====
  // Gestion des trajets, véhicules, chauffeurs, scan des billets, réservations.
  // La page profil réutilise le même composant que le passager.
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
  // ===== ESPACE CHAUFFEUR (/chauffeur/...) : réservé au rôle CHAUFFEUR =====
  // Le chauffeur voit ses trajets et envoie sa position GPS (gps/:trajetId).
  {
    path: 'chauffeur',
    canActivateChild: [authGuard, roleGuard('CHAUFFEUR')],
    loadComponent: () => import('./shared/components/navbar/navbar.component').then(m => m.NavbarComponent),
    children: [
      { path: '', loadComponent: () => import('./features/chauffeur/dashboard-chauffeur/dashboard-chauffeur.component').then(m => m.DashboardChauffeurComponent) },
      { path: 'trajets', loadComponent: () => import('./features/chauffeur/mes-trajets/mes-trajets.component').then(m => m.MesTrajetsComponent) },
      { path: 'gps/:trajetId', loadComponent: () => import('./features/chauffeur/gps/gps.component').then(m => m.GpsComponent) },
      // /chauffeur/gps sans numéro de trajet n'a pas de sens : on renvoie au tableau de bord chauffeur.
      { path: 'gps', redirectTo: '', pathMatch: 'full' },
      { path: 'profil', loadComponent: () => import('./features/passager/profil/profil.component').then(m => m.ProfilComponent) }
    ]
  },
  // ===== ESPACE ADMIN (/admin/...) : réservé au rôle ADMINISTRATEUR =====
  // Utilisateurs, gares, compagnies et carte de tous les bus en circulation.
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
  // '**' = n'importe quelle autre adresse inconnue : retour à la page de connexion.
  { path: '**', redirectTo: '/login' }
];