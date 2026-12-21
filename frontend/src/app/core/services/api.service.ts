import { API_URL } from '../constants/api-url';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Service « raccourci » pour parler au serveur Spring Boot. Un service est une classe
 * partagée par plusieurs écrans (@Injectable providedIn: 'root' = une seule instance
 * pour toute l'application). Les écrans écrivent api.get('/trajets') au lieu de
 * répéter l'adresse complète http://localhost:8080/api/trajets.
 * APPELLE LE SERVEUR : toutes les adresses commençant par http://localhost:8080/api.
 * DANS LE PARCOURS : utilisé par presque tous les écrans.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
	private readonly baseUrl = API_URL;

	// HttpClient = l'outil d'Angular pour envoyer des requêtes HTTP. Le jeton est ajouté par l'intercepteur.
	constructor(private http: HttpClient) {}

	// Chaque méthode renvoie un Observable : une « promesse de réponse » qui n'arrive que plus tard.
	// La requête ne part vraiment que quand l'écran fait .subscribe(...) pour écouter la réponse.
	// get = lire des données (ex. GET /api/trajets/7).
	get<T>(path: string): Observable<T> {
		return this.http.get<T>(`${this.baseUrl}${path}`);
	}

	// post = créer quelque chose (ex. POST /api/reservations pour réserver un siège).
	post<T = unknown>(path: string, body: unknown): Observable<T> {
		return this.http.post<T>(`${this.baseUrl}${path}`, body);
	}

	// put = modifier quelque chose qui existe déjà.
	put<T = unknown>(path: string, body: unknown): Observable<T> {
		return this.http.put<T>(`${this.baseUrl}${path}`, body);
	}

	// delete = supprimer.
	delete<T = unknown>(path: string): Observable<T> {
		return this.http.delete<T>(`${this.baseUrl}${path}`);
	}
}
