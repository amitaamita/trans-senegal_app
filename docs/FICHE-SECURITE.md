# Fiche de révision — Sécurité (Trans Sénégal)

Fiche personnelle pour la soutenance. Elle résume ce qui est en place, pourquoi, et comment répondre aux questions du jury.

---

## 1. En une phrase

L'application protège ses données sur **trois niveaux** :

1. **Qui es-tu ?** → authentification par jeton JWT.
2. **Que peux-tu faire ?** → rôles (RBAC) : passager, compagnie, chauffeur, administrateur.
3. **Est-ce bien à toi ?** → contrôle du propriétaire sur chaque donnée personnelle.

La vraie sécurité est **côté serveur (Spring)**. Le front Angular ne fait que guider l'affichage.

---

## 2. Ce qui est en place

### Authentification
- Connexion par email + mot de passe. Si c'est bon, le serveur fabrique un **jeton JWT** signé (algorithme HS256) avec une clé secrète.
- Le jeton contient l'email et une date d'expiration (24 h). À chaque requête, le front l'envoie dans l'en-tête `Authorization: Bearer ...`.
- Mots de passe **hachés avec BCrypt** (avec sel). On ne stocke jamais le mot de passe en clair, et il n'est **jamais renvoyé** au navigateur (`@JsonProperty WRITE_ONLY`).

### Autorisation — RBAC (rôles)
- Chaque espace d'URL est réservé à un rôle dans `SecurityConfig` :
  - `/api/admin/**` → `ADMINISTRATEUR`
  - `/api/compagnie/**` → `COMPAGNIE`
  - `/api/chauffeur/**` → `CHAUFFEUR`
  - le reste (réservations, billets…) → simplement connecté.
- Côté Angular, des **guards** (`authGuard`, `roleGuard`) renvoient l'utilisateur vers son espace. C'est du **confort d'affichage** : la vraie barrière est côté serveur.

### Contrôle du propriétaire (anti-IDOR)
- Un passager ne peut consulter/agir que sur **ses** réservations, **ses** billets, **ses** paiements.
- Une compagnie ne peut modifier que **ses** trajets, véhicules et chauffeurs.
- Un chauffeur n'envoie la position GPS que pour **un trajet qui lui est attribué**.

### Sessions et divers
- **Stateless** : le serveur ne garde aucune session en mémoire, tout repose sur le jeton.
- **Compte désactivé** : l'utilisateur est **rechargé en base à chaque requête** → un compte coupé est refusé même si son jeton n'a pas encore expiré. (Point fort.)
- **CORS** limité aux origines autorisées.
- **CSRF désactivé** — c'est correct ici (pas de cookie d'authentification).
- **Validation** des données reçues avec `@Valid` sur les DTO.
- **WebSocket** (suivi GPS temps réel) : jeton obligatoire à la connexion, abonnement en lecture seule, publication interdite au client.

---

## 3. La faille qu'on a trouvée et corrigée (à raconter en soutenance)

**Faille IDOR** (*Insecure Direct Object Reference*) : le serveur vérifiait qu'on était connecté, mais pas que la donnée demandée nous appartenait.

- Trois routes passager renvoyaient la donnée de **n'importe qui** à partir de son numéro (id) :
  - détail d'une réservation, affichage d'un billet (avec QR code), paiement d'une réservation.
- Deux routes renvoyaient trop d'informations : une liste de **toutes** les réservations, et un billet via son QR code.

**Correction appliquée :**
- Ajout d'un contrôle du propriétaire : `reservation.getPassager().getId().equals(utilisateurConnecté)`, sinon refus.
- Suppression des deux routes trop ouvertes (aucun écran ne les utilisait).
- Ajout d'un test automatique (`ProprietaireSecuriteTest`) qui prouve qu'un passager ne peut pas accéder aux données d'un autre.

**La leçon :** le rôle (RBAC) dit *qui* peut utiliser une fonction ; le contrôle du propriétaire dit *sur quelles données*. Il faut **les deux**.

---

## 4. Questions pièges probables du jury (+ réponses)

**« Où est stocké le jeton côté navigateur ? »**
Dans le `localStorage`. C'est simple, mais sensible au XSS. Angular échappe le HTML par défaut, ce qui limite le risque.

**« Pourquoi avoir désactivé le CSRF ? »**
Parce que l'authentification passe par un jeton dans l'en-tête, pas par un cookie. L'attaque CSRF vise les cookies de session, qu'on n'utilise pas.

**« Peut-on révoquer un jeton avant son expiration ? »**
Non, car l'appli est stateless. C'est une limite connue ; une version plus avancée ajouterait un *refresh token* et une liste de révocation.

**« Et contre la force brute sur le mot de passe ? »**
Pas de limitation du nombre de tentatives pour l'instant. Amélioration possible (blocage temporaire après N échecs).

**« La différence entre 401 et 403 ? »**
401 = pas connecté (jeton absent ou invalide). 403 = connecté mais pas le bon rôle / pas le propriétaire.

**« Le mot de passe peut-il fuiter dans une réponse JSON ? »**
Non, il est marqué `WRITE_ONLY` : le navigateur peut l'envoyer (inscription) mais le serveur ne le renvoie jamais.

**« Où est la clé secrète du JWT ? »**
Dans `application.yml` (pas en dur dans le code). En production, l'idéal est une variable d'environnement.

---

## 5. Pistes d'amélioration à citer (montre du recul)

- Stocker le jeton dans un cookie `HttpOnly` plutôt que le `localStorage`.
- Ajouter une limitation des tentatives de connexion (anti-force brute).
- Mettre en place un *refresh token* et la révocation des jetons.
- Réserver la lecture des listes de chauffeurs/véhicules aux rôles admin et compagnie.
- Forcer HTTPS en production (déjà prévu côté nginx).

---

## 6. Schéma à retenir — le trajet d'une requête sécurisée

```
Angular  →  Authorization: Bearer <jeton>
   │
   1. JwtAuthenticationFilter   : lit et vérifie le jeton
   2. CustomUserDetailsService  : recharge l'utilisateur + son rôle depuis la base
   3. SecurityConfig            : ce rôle a-t-il le droit sur cette URL ?
   4. Service                   : cette donnée appartient-elle bien à l'utilisateur ?
   │
   → réponse, ou 401 (pas connecté) / 403 (pas autorisé)
```
