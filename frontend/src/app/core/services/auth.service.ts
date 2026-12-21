import { API_URL } from '../constants/api-url';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Router } from '@angular/router';

// Formes des données échangées avec le serveur (interfaces TypeScript = « modèles » de données).
// LoginRequest : ce qu'on envoie pour se connecter. AuthResponse : ce que le serveur renvoie
// (le jeton JWT + les infos de l'utilisateur). UserInfo : ce qu'on garde en mémoire sur lui.
export interface LoginRequest { email: string; motDePasse: string; }
export interface RegisterRequest { nom: string; prenom: string; email: string; telephone: string; motDePasse: string; role: string; }
export interface AuthResponse { token: string; email: string; role: string; nom: string; prenom: string; nomCompagnie?: string; id?: number; }
export interface UserInfo { id?: number; email: string; role: string; nom: string; prenom: string; telephone?: string; nomCompagnie?: string; }

const API_BASE = API_URL;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Service qui gère la connexion : se connecter, s'inscrire, lire/modifier son profil,
 * se déconnecter, et savoir qui est connecté avec quel rôle.
 * Il stocke le jeton JWT et l'utilisateur dans le localStorage (mémoire du navigateur
 * qui survit à la fermeture de l'onglet), sous les clés « ts_token » et « ts_user ».
 * APPELLE LE SERVEUR : POST /api/auth/connexion, POST /api/auth/inscription,
 *                      GET /api/auth/me, PUT /api/auth/me
 * DANS LE PARCOURS : utilisé par /login, /register, /…/profil, les guards et l'intercepteur.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private tokenKey = 'ts_token';
  private userKey = 'ts_user';
  // BehaviorSubject = une valeur qu'on peut « écouter » : ici true/false (connecté ou non).
  // Au démarrage elle vaut true s'il reste un jeton enregistré. Les écrans peuvent s'y abonner
  // via isAuthenticated$ (le $ indique par convention que c'est un Observable).
  private authSubject = new BehaviorSubject<boolean>(!!localStorage.getItem(this.tokenKey));
  public isAuthenticated$ = this.authSubject.asObservable();

  // HttpClient pour les requêtes, Router pour changer de page (navigate).
  constructor(private http: HttpClient, private router: Router) {}

  // Connexion : appelée par l'écran /login quand on clique sur « Se connecter ».
  // Envoie POST /api/auth/connexion avec { email, motDePasse }.
  // tap(...) : si le serveur accepte, on enregistre tout de suite le jeton (handleAuth)
  // avant de rendre la réponse à l'écran. Si le mot de passe est faux, c'est l'écran qui gère l'erreur.
  login(data: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_BASE}/auth/connexion`, data).pipe(
      tap(res => this.handleAuth(res))
    );
  }

  // Inscription : appelée par l'écran /register. Envoie POST /api/auth/inscription.
  // Ne connecte pas automatiquement : l'utilisateur devra ensuite se connecter.
  register(data: RegisterRequest): Observable<any> {
    return this.http.post(`${API_BASE}/auth/inscription`, data);
  }

  // Lit le profil complet de l'utilisateur connecté (GET /api/auth/me). Le serveur sait
  // de qui il s'agit grâce au jeton ajouté par l'intercepteur.
  getProfile(): Observable<UserInfo> {
    return this.http.get<UserInfo>(`${API_BASE}/auth/me`);
  }

  // Modifie le profil (PUT /api/auth/me), appelée depuis l'écran profil. Le serveur répond
  // comme à la connexion (jeton + infos à jour) : on réenregistre tout avec handleAuth,
  // pour que le nom affiché dans le menu soit à jour (et l'e-mail s'il a changé).
  updateProfile(data: { nom: string; prenom: string; email: string; telephone: string }): Observable<AuthResponse> {
    return this.http.put<AuthResponse>(`${API_BASE}/auth/me`, data).pipe(
      tap(res => this.handleAuth(res))
    );
  }

  // Enregistre le résultat d'une connexion réussie dans le localStorage :
  // le jeton (lu ensuite par l'intercepteur) et les infos utilisateur dont le rôle
  // (lu ensuite par roleGuard). Puis on prévient les abonnés : « connecté = true ».
  private handleAuth(res: AuthResponse): void {
    localStorage.setItem(this.tokenKey, res.token);
    localStorage.setItem(this.userKey, JSON.stringify({
      id: res.id,
      email: res.email,
      role: res.role,
      nom: res.nom,
      prenom: res.prenom,
      nomCompagnie: res.nomCompagnie
    }));
    this.authSubject.next(true);
  }

  // Renvoie le jeton enregistré, ou null si personne n'est connecté.
  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  // Connecté = il existe un jeton. (Le serveur, lui, vérifie aussi qu'il est valide et pas expiré.)
  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  // Relit les infos utilisateur enregistrées (texte JSON transformé en objet).
  getUserInfo(): UserInfo | null {
    const data = localStorage.getItem(this.userKey);
    return data ? JSON.parse(data) : null;
  }

  // Renvoie le rôle : 'PASSAGER', 'COMPAGNIE', 'CHAUFFEUR' ou 'ADMINISTRATEUR'.
  getRole(): string | null {
    const user = this.getUserInfo();
    return user?.role || null;
  }

  // Déconnexion : appelée par le bouton « Déconnexion » ou par l'intercepteur si le serveur
  // répond 401. On efface jeton et infos, on prévient les abonnés, et on revient à /login.
  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.authSubject.next(false);
    this.router.navigate(['/login']);
  }

  // Donne l'adresse de l'espace correspondant au rôle. Utilisée pour la redirection
  // après connexion (ex. Awa, passagère → /passager) et par roleGuard.
  getRoleRoute(): string {
    const role = this.getRole();
    switch (role) {
      case 'PASSAGER': return '/passager';
      case 'COMPAGNIE': return '/compagnie';
      case 'CHAUFFEUR': return '/chauffeur';
      case 'ADMINISTRATEUR': return '/admin';
      default: return '/login';
    }
  }
}
