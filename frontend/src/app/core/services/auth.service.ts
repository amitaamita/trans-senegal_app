import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

interface AuthResponse {
	token: string;
	id: number;
	email: string;
	role: string;
	nom: string;
	prenom: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
	constructor(private http: HttpClient, private router: Router) {}

	login(credentials: { email: string; motDePasse: string }): Observable<AuthResponse> {
		return this.http.post<AuthResponse>('http://localhost:8080/api/auth/connexion', credentials).pipe(
			tap(user => {
				localStorage.setItem('ts_token', user.token);
				const { token, ...profile } = user;
				localStorage.setItem('ts_user', JSON.stringify(profile));
			})
		);
	}

	getUserInfo(): Omit<AuthResponse, 'token'> | null {
		const raw = localStorage.getItem('ts_user');
		if (!raw) return null;
		try {
			return JSON.parse(raw);
		} catch {
			return null;
		}
	}

	getRole(): string | null {
		return this.getUserInfo()?.role ?? null;
	}

	getRoleRoute(): string {
		const routes: Record<string, string> = {
			PASSAGER: '/passager', COMPAGNIE: '/compagnie',
			CHAUFFEUR: '/chauffeur', ADMINISTRATEUR: '/admin',
		};
		return routes[this.getRole() ?? ''] ?? '/login';
	}

	isAuthenticated(): boolean {
		return !!localStorage.getItem('ts_token');
	}

	logout(): void {
		localStorage.removeItem('ts_token');
		localStorage.removeItem('ts_user');
		this.router.navigate(['/login']);
	}
}
