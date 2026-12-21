import { API_URL } from '../constants/api-url';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Un intercepteur est un « péage » par lequel passe chaque requête HTTP envoyée par l'application.
 * Celui-ci ajoute automatiquement l'en-tête « Authorization: Bearer <jeton> » à chaque requête
 * vers le serveur (http://localhost:8080). Ainsi aucun écran n'a besoin de le faire à la main.
 * Le jeton JWT est la « carte d'identité » reçue à la connexion ; le serveur la vérifie
 * pour savoir qui fait la demande et avec quel rôle.
 * APPELLE LE SERVEUR : il ne crée pas de requête, il modifie celles des autres (toutes les /api/...).
 * DANS LE PARCOURS : actif partout, après la connexion. Branché dans app.config.ts.
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  // Le jeton a été enregistré dans le localStorage par AuthService au moment de la connexion.
  // localStorage = petite mémoire du navigateur qui reste même si on ferme l'onglet.
  const token = localStorage.getItem('ts_token');
  // On n'ajoute le jeton que pour notre propre serveur (jamais vers un site externe, ex. les tuiles de carte).
  // req.clone : une requête Angular ne se modifie pas directement, on en fait une copie modifiée.
  const request = token && req.url.startsWith(API_URL)
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;
  // next(request) envoie la requête. Si le serveur répond 401 (« jeton invalide ou expiré »),
  // on déconnecte l'utilisateur (retour à /login). L'erreur est ensuite transmise à l'écran.
  return next(request).pipe(
    catchError(err => {
      if (token && err.status === 401) auth.logout();
      return throwError(() => err);
    })
  );
};
