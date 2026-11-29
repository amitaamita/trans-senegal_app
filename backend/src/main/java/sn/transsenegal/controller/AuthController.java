package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.AuthRequest;
import sn.transsenegal.dto.AuthResponse;
import sn.transsenegal.dto.InscriptionRequest;
import sn.transsenegal.dto.ProfilRequest;
import sn.transsenegal.entity.Utilisateur;
import sn.transsenegal.service.AuthService;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est la porte d'entrée de l'application : inscription, connexion,
 * lecture et modification de son propre profil.
 * Quand la connexion réussit, le serveur renvoie un JETON JWT : une longue
 * chaîne signée qui contient l'email et le rôle de la personne. Angular la garde
 * et la renvoie à chaque appel (en-tête Authorization) : c'est comme un badge.
 * Préfixe d'URL commun : /api/auth
 * Rôle requis (SecurityConfig) : aucun pour /inscription et /connexion (tout le monde,
 * sinon personne ne pourrait se connecter) ; /api/auth/me demande d'être connecté.
 * QUI L'APPELLE : features/auth/register (inscription), features/auth/login (connexion),
 * core/services/auth.service.ts, et features/passager/profil (écran profil, partagé par les 4 rôles).
 * DANS LE PARCOURS : tout au début (créer un compte, se connecter), puis à tout
 * moment depuis l'écran « Mon profil ».
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP envoyées par Angular et
 *   renvoie une réponse. Il ne contient pas la logique métier : il la délègue au service (AuthService).
 * - Endpoint (adresse d'API) : une URL + une méthode HTTP, par ex. « POST /api/auth/connexion ».
 * - @PostMapping / @GetMapping / @PutMapping : indique quelle méthode HTTP déclenche la fonction
 *   (POST = créer/envoyer, GET = lire, PUT = modifier).
 * - @RequestBody : les données JSON envoyées par le formulaire Angular sont transformées en objet Java.
 * - @Valid : on vérifie les règles écrites dans le DTO (@NotBlank, @Email...) ; si une règle
 *   n'est pas respectée, Spring répond tout de suite 400 (requête incorrecte).
 * - ResponseEntity : la réponse complète (code HTTP + contenu JSON).
 * - Codes HTTP : 200 = OK, 201 = créé, 400 = demande refusée/incorrecte, 401 = pas connecté
 *   ou mauvais mot de passe, 403 = interdit pour ce rôle, 404 = introuvable, 409 = conflit (doublon).
 * - Les erreurs « throw new RuntimeException(...) » du service sont transformées en 400 avec
 *   le message par GlobalExceptionHandler (dossier config).
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    /*
     * POST /api/auth/inscription
     * QUI L'APPELLE : l'écran features/auth/register (bouton « Créer mon compte »).
     * REÇOIT : nom, prénom, email, téléphone, mot de passe et rôle (InscriptionRequest).
     * FAIT : @Valid contrôle les champs obligatoires, puis AuthService.inscription :
     *   1. refuse un email déjà utilisé (RG02) et un téléphone déjà utilisé (RG03) ;
     *   2. chiffre le mot de passe (BCrypt) : on ne stocke jamais le mot de passe en clair ;
     *   3. crée le compte, enregistre l'activité « INSCRIPTION » et fabrique un jeton JWT.
     * RG05 : le formulaire Angular envoie toujours role = PASSAGER. Les compagnies sont
     *   créées par l'administrateur (AdminController) et les chauffeurs par leur compagnie
     *   (CompagnieEspaceController). Attention : AuthService accepte aussi les rôles
     *   COMPAGNIE et CHAUFFEUR si on les envoie à la main ; seul ADMINISTRATEUR est refusé.
     * RENVOIE : 201 (créé) + le jeton et les infos de la personne (AuthResponse).
     * ERREURS : 400 si un champ est invalide, si l'email ou le téléphone existe déjà.
     */
    @PostMapping("/inscription")
    public ResponseEntity<AuthResponse> inscription(@Valid @RequestBody InscriptionRequest request) {
        AuthResponse response = authService.inscription(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /*
     * POST /api/auth/connexion
     * QUI L'APPELLE : l'écran features/auth/login (bouton « Se connecter »).
     * REÇOIT : email + mot de passe (AuthRequest).
     * FAIT : AuthService.connexion demande à Spring Security de comparer le mot de passe
     *   avec la version chiffrée en base. Si c'est bon, il fabrique un jeton JWT qui contient
     *   l'email, le rôle et l'identifiant, et enregistre l'activité « CONNEXION ».
     * RENVOIE : 200 + le jeton, le rôle, le nom... Angular utilise le rôle pour envoyer
     *   la personne vers son espace (/passager, /compagnie, /chauffeur ou /admin) : RG09.
     * ERREURS : 401 « Email ou mot de passe incorrect » ; 400 si un champ est vide.
     */
    @PostMapping("/connexion")
    public ResponseEntity<AuthResponse> connexion(@Valid @RequestBody AuthRequest request) {
        AuthResponse response = authService.connexion(request);
        return ResponseEntity.ok(response);
    }

    /*
     * GET /api/auth/me
     * QUI L'APPELLE : core/services/auth.service.ts (pour relire la personne connectée).
     * REÇOIT : rien dans l'URL ; l'identité vient uniquement du jeton JWT envoyé dans l'en-tête.
     * FAIT : AuthService.getCurrentUser lit l'email placé dans le contexte de sécurité par
     *   le filtre JWT, puis charge l'utilisateur en base.
     * RENVOIE : 200 + l'utilisateur connecté.
     * ERREURS : 401 si aucun jeton valide (SecurityConfig exige d'être connecté ici).
     */
    @GetMapping("/me")
    public ResponseEntity<Utilisateur> getCurrentUser() {
        Utilisateur utilisateur = authService.getCurrentUser();
        return ResponseEntity.ok(utilisateur);
    }

    /*
     * PUT /api/auth/me
     * QUI L'APPELLE : l'écran features/passager/profil (utilisé aussi par la compagnie,
     *   le chauffeur et l'admin), bouton « Enregistrer ».
     * REÇOIT : nom, prénom, email, téléphone (ProfilRequest).
     * FAIT : AuthService.updateProfil modifie UNIQUEMENT le compte du jeton JWT
     *   (on ne peut pas modifier le profil de quelqu'un d'autre) :
     *   1. refuse un nouvel email déjà pris (RG02) ou un nouveau téléphone déjà pris (RG03) ;
     *   2. un chauffeur ne peut pas changer son nom/prénom (géré par sa compagnie) ;
     *   3. fabrique un NOUVEAU jeton, car l'email (contenu dans le jeton) a pu changer.
     * RENVOIE : 200 + le nouveau jeton et les infos à jour.
     * ERREURS : 400 (champ manquant, email ou téléphone déjà utilisé), 401 si pas connecté.
     */
    @PutMapping("/me")
    public ResponseEntity<AuthResponse> updateProfil(@Valid @RequestBody ProfilRequest request) {
        return ResponseEntity.ok(authService.updateProfil(request));
    }
}
