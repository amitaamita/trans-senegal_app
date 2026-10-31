import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Router } from '@angular/router';

export interface LoginRequest { email: string; motDePasse: string; }
export interface RegisterRequest { nom: string; prenom: string; email: string; telephone: string; motDePasse: string; role: string; }
export interface AuthResponse { token: string; email: string; role: string; nom: string; prenom: string; nomCompagnie?: string; id?: number; }
export interface UserInfo { id?: number; email: string; role: string; nom: string; prenom: string; telephone?: string; nomCompagnie?: string; }

const API_BASE = 'http://localhost:8080/api';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private tokenKey = 'ts_token';
  private userKey = 'ts_user';
  private authSubject = new BehaviorSubject<boolean>(!!localStorage.getItem(this.tokenKey));
  public isAuthenticated$ = this.authSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {}

  login(data: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_BASE}/auth/connexion`, data).pipe(
      tap(res => this.handleAuth(res))
    );
  }

  register(data: RegisterRequest): Observable<any> {
    return this.http.post(`${API_BASE}/auth/inscription`, data);
  }

  getProfile(): Observable<UserInfo> {
    return this.http.get<UserInfo>(`${API_BASE}/auth/me`);
  }

  updateProfile(data: { nom: string; prenom: string; email: string; telephone: string }): Observable<AuthResponse> {
    return this.http.put<AuthResponse>(`${API_BASE}/auth/me`, data).pipe(
      tap(res => this.handleAuth(res))
    );
  }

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

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  getUserInfo(): UserInfo | null {
    const data = localStorage.getItem(this.userKey);
    return data ? JSON.parse(data) : null;
  }

  getRole(): string | null {
    const user = this.getUserInfo();
    return user?.role || null;
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.authSubject.next(false);
    this.router.navigate(['/login']);
  }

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
