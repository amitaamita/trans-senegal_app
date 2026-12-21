# Trans Sénégal - Application de Gestion de Transport Interurbain

## Description

Application complète de gestion de transport interurbain au Sénégal. Permet la réservation de billets de bus en ligne, le suivi des véhicules en temps réel par GPS, la gestion des compagnies de transport, chauffeurs, gares et trajets. Le système inclut quatre rôles distincts : passager, compagnie de transport, chauffeur et administrateur.

## Technologies utilisées

- **Backend** : Spring Boot 3.2.5, Java 17, Spring Security, Spring Data JPA, JWT (JJWT 0.12.5), Lombok, ModelMapper, ZXing (QR Code), WebSocket + STOMP
- **Frontend** : Angular 17 (standalone components), Angular Material, TypeScript, Chart.js, ng2-charts, Leaflet (cartes), html5-qrcode (scan QR), SockJS + Stomp.js
- **Base de données** : PostgreSQL 15+
- **Conteneurisation** : Docker + Docker Compose

## Architecture du projet

```
trans-senegal/
├── backend/
│   ├── src/main/java/sn/transsenegal/
│   │   ├── TransSenegalApplication.java      → Point d'entrée Spring Boot
│   │   ├── controller/                        → API REST
│   │   │   ├── AuthController.java            → Connexion et inscription
│   │   │   ├── AdminController.java           → Endpoints administrateur
│   │   │   ├── TrajetController.java          → Recherche et consultation des trajets
│   │   │   ├── TrajetAdminController.java     → Gestion admin des trajets
│   │   │   ├── GareController.java            → Gestion des gares
│   │   │   ├── VehiculeController.java        → Gestion des véhicules
│   │   │   ├── ChauffeurController.java       → Gestion des chauffeurs
│   │   │   ├── ReservationController.java     → Réservations
│   │   │   ├── BilletController.java          → Billets et QR codes
│   │   │   ├── PaiementController.java        → Paiements
│   │   │   ├── ControleController.java        → Contrôle des billets
│   │   │   └── PositionController.java        → Position GPS des bus
│   │   ├── entity/                            → Modèles JPA avec héritage JOINED
│   │   │   ├── Utilisateur.java               → Classe mère abstraite
│   │   │   ├── Passager.java                  → Hérite de Utilisateur
│   │   │   ├── Compagnie.java                 → Hérite de Utilisateur
│   │   │   ├── Chauffeur.java                 → Hérite de Utilisateur
│   │   │   ├── Administrateur.java            → Hérite de Utilisateur
│   │   │   ├── Gare.java                      → Gares routières
│   │   │   ├── Trajet.java                    → Trajets (départ, arrivée, prix...)
│   │   │   ├── Vehicule.java                  → Bus avec places
│   │   │   ├── Place.java                     → Sièges du bus
│   │   │   ├── Reservation.java               → Réservations de places
│   │   │   ├── Billet.java                    → Billets générés après paiement
│   │   │   ├── Transaction.java               → Historique des paiements
│   │   │   ├── ControleBillet.java            → Contrôle de validité des billets
│   │   │   ├── PositionBus.java               → Positions GPS en temps réel
│   │   │   └── PointTrajet.java               → Points intermédiaires
│   │   ├── repository/                        → Spring Data JPA (16 repositories)
│   │   ├── service/                           → Logique métier (10 services)
│   │   ├── dto/                               → Objets de transfert de données
│   │   │   ├── AuthRequest.java               → Login
│   │   │   ├── AuthResponse.java              → Token JWT
│   │   │   ├── InscriptionRequest.java        → Inscription passager
│   │   │   ├── TrajetDTO.java / TrajetRechercheDTO.java
│   │   │   ├── GareDTO.java
│   │   │   ├── VehiculeDTO.java
│   │   │   ├── ChauffeurDTO.java
│   │   │   ├── ReservationDTO.java
│   │   │   └── PositionDTO.java
│   │   ├── security/                          → Sécurité JWT
│   │   │   ├── SecurityConfig.java            → Configuration Spring Security
│   │   │   ├── JwtUtils.java                  → Génération et validation des tokens
│   │   │   ├── JwtAuthenticationFilter.java   → Filtre JWT sur chaque requête
│   │   │   └── CustomUserDetailsService.java  → Chargement des utilisateurs
│   │   ├── config/                            → Configuration
│   │   │   ├── DataInitializer.java           → Données de test au démarrage
│   │   │   └── GlobalExceptionHandler.java    → Gestion des erreurs
│   │   ├── enums/                             → Énumérations métier
│   │   │   ├── Role.java                      → ADMINISTRATEUR, COMPAGNIE, CHAUFFEUR, PASSAGER
│   │   │   ├── StatutTrajet.java              → PLANIFIE, EN_COURS, TERMINE, ANNULE
│   │   │   ├── StatutPlace.java               → LIBRE, RESERVEE
│   │   │   ├── StatutBillet.java              → VALIDE, UTILISE, ANNULE, EXPIRE
│   │   │   ├── StatutTransaction.java         → EN_ATTENTE, COMPLETEE, ECHOUEE, REMBOURSEE
│   │   │   ├── MoyenPaiement.java             → MOBILE_MONEY, CARTE, ESPECES, WAVE, ORANGE_MONEY
│   │   │   ├── TypeVehicule.java              → BUS, MINIBUS, VEHICLE_LEGER
│   │   │   ├── ResultatControle.java          → VALIDE, INVALIDE, DEJA_CONTROLE
│   │   │   └── Theme.java                     → LIGHT, DARK
│   │   └── websocket/                         → WebSocket pour GPS
│   │       ├── PositionWebSocketConfig.java
│   │       └── PositionWebSocketHandler.java
│   └── src/main/resources/
│       └── application.yml                    → Configuration Spring Boot
├── frontend/
│   ├── src/app/
│   │   ├── main.ts                            → Point d'entrée Angular
│   │   ├── app.component.ts                   → Composant racine
│   │   ├── app.config.ts                      → Configuration Angular (providers)
│   │   ├── app.routes.ts                      → Routes de l'application
│   │   ├── core/
│   │   │   ├── guards/
│   │   │   │   ├── auth.guard.ts              → Guard d'authentification
│   │   │   │   └── role.guard.ts              → Guard par rôle
│   │   │   ├── interceptors/
│   │   │   │   └── jwt.interceptor.ts         → Ajout du token JWT aux requêtes
│   │   │   └── services/
│   │   │       ├── api.service.ts             → Service HTTP générique
│   │   │       ├── auth.service.ts            → Service d'authentification
│   │   │       ├── notification.service.ts    → Notifications toast
│   │   │       ├── theme.service.ts           → Mode sombre/clair
│   │   │       └── websocket.service.ts       → Connexion WebSocket
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   │   ├── login/                     → Page de connexion
│   │   │   │   └── register/                  → Page d'inscription passager
│   │   │   ├── admin/
│   │   │   │   ├── dashboard-admin/           → Tableau de bord avec statistiques
│   │   │   │   ├── gestion-gares/             → CRUD gares
│   │   │   │   ├── gestion-trajets-admin/     → CRUD trajets
│   │   │   │   ├── gestion-vehicules-admin/   → CRUD véhicules
│   │   │   │   ├── gestion-chauffeurs-admin/  → CRUD chauffeurs
│   │   │   │   ├── gestion-utilisateurs/      → Gestion des utilisateurs
│   │   │   │   └── bus-carte/                 → Carte des bus en temps réel
│   │   │   ├── passager/
│   │   │   │   ├── dashboard-passager/        → Accueil passager
│   │   │   │   ├── recherche/                 → Recherche de trajets
│   │   │   │   ├── reservation/               → Sélection de place et réservation
│   │   │   │   ├── paiement/                  → Paiement simulé
│   │   │   │   ├── billet/                    → Affichage du billet + QR code
│   │   │   │   ├── historique/                → Historique des réservations
│   │   │   │   ├── suivi/                     → Suivi GPS du bus en temps réel
│   │   │   │   └── profil/                    → Profil du passager
│   │   │   ├── compagnie/
│   │   │   │   ├── dashboard-compagnie/       → Dashboard compagnie
│   │   │   │   ├── gestion-trajets/           → Gestion des trajets
│   │   │   │   ├── gestion-vehicules/         → Gestion des véhicules
│   │   │   │   ├── gestion-chauffeurs/        → Gestion des chauffeurs
│   │   │   │   ├── reservations-compagnie/    → Suivi des réservations
│   │   │   │   └── scan/                      → Scan QR code des billets
│   │   │   └── chauffeur/
│   │   │       ├── dashboard-chauffeur/       → Dashboard chauffeur
│   │   │       ├── mes-trajets/               → Trajets assignés
│   │   │       └── gps/                       → Partage position GPS + carte
│   │   └── shared/components/
│   │       ├── navbar/                        → Barre de navigation
│   │       ├── sidebar/                       → Menu latéral
│   │       ├── seat-map/                      → Sélection de sièges
│   │       ├── billet-card/                   → Carte de billet
│   │       ├── stat-card/                     → Carte de statistique
│   │       ├── notification/                  → Composant notifications
│   │       └── loading/                       → Indicateur de chargement
│   ├── angular.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.app.json
│   ├── nginx.conf
│   └── Dockerfile
├── sql/
│   ├── complete-schema.sql                    → Schéma complet de la base
│   ├── init.sql                               → Script d'initialisation
│   └── data-only.sql                          → Données de test uniquement
├── docker-compose.yml                         → Docker Compose (3 services)
├── COMPTES_DE_TEST.md                         → Comptes de test
└── README.md
```

## Prérequis

| Outil | Version minimum | Lien de téléchargement |
|-------|----------------|----------------------|
| Java JDK | 17 | https://adoptium.net/temurin/releases/?version=17 |
| Maven | 3.8+ | https://maven.apache.org/download.cgi |
| Node.js | 18+ (LTS recommandé) | https://nodejs.org/en/download |
| PostgreSQL | 15+ | https://www.postgresql.org/download/windows/ |
| Docker (optionnel) | 20+ | https://www.docker.com/products/docker-desktop/ |

## Installation

### Lancer avec Docker Compose

À la racine du projet, créer le fichier `.env` à partir du modèle, puis démarrer les services :

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Le fichier `.env` contient les paramètres locaux de PostgreSQL, CORS et JWT. Il est ignoré par Git; partage le fichier `.env.example` plutôt que ton `.env` personnel. Compose lie les ports à `127.0.0.1` par défaut; un reverse proxy configuré sur la machine hôte peut être placé devant les services.

## Configuration développement / production

Le profil `dev` est le profil Spring par défaut pour le lancement local. Il utilise PostgreSQL sur `localhost:5432`, `ddl-auto: update`, `show-sql: true` et l’origine locale `http://localhost:4200`. `update` laisse Hibernate ajuster le schéma pendant le développement; `show-sql: true` aide au débogage, mais produit beaucoup de journaux et peut révéler des détails internes.

Le profil `prod` est défini dans `backend/src/main/resources/application-prod.yml`. Il exige `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `JWT_SECRET` et `APP_CORS_ALLOWED_ORIGINS`; il configure HikariCP, `ddl-auto: validate`, `show-sql: false` et `open-in-view: false`. `validate` vérifie le schéma sans le modifier : la base doit donc être préparée et migrée avant le démarrage. La création et l’évolution du schéma de production doivent être contrôlées séparément.

`DataInitializer` est limité au profil `dev` : les comptes et données de démonstration ne sont pas créés automatiquement par l’application en profil `prod`. `.env.example` contient des valeurs de développement uniquement. Pour Compose en production, définir `SPRING_PROFILES_ACTIVE=prod` et fournir les paramètres requis depuis le gestionnaire de secrets de l’hébergeur. Ne pas réutiliser les identifiants de démonstration.

## 4.2 bis — Secret JWT

La valeur de repli du secret dans `application.yml` est réservée au développement local; elle ne doit jamais servir en production. Le profil `prod` exige `JWT_SECRET` et `JwtUtils` arrête le démarrage si la valeur n’est pas un secret Base64 valide d’au moins 64 octets aléatoires ou si elle correspond au secret de développement. Générer une clé avec :

```sh
openssl rand -base64 64
```

Placer le résultat dans le gestionnaire de secrets de l’hébergeur, jamais dans Git ni dans un `.env` partagé. Lors d’une rotation, remplacer le secret invalide tous les jetons signés avec l’ancienne clé et oblige les utilisateurs à se reconnecter. En cas de fuite, effectuer la rotation immédiatement. Une rotation progressive avec coexistence de plusieurs clés nécessiterait une gestion multi-clés, qui n’est pas implémentée.

## 4.5 — WebSocket / STOMP et suivi GPS

Le backend expose l’endpoint SockJS `/ws`, utilise `/app` comme préfixe applicatif et `/topic` comme préfixe de diffusion. `enableSimpleBroker("/topic")` active le **broker simple en mémoire fourni par Spring**. Il convient au développement et à une instance backend unique; il ne distribue pas les messages entre plusieurs instances.

Le frontend utilise `@stomp/stompjs` avec `sockjs-client` (Option A). Il transmet le JWT dans l’en-tête STOMP `Authorization` au `CONNECT`. Le `ChannelInterceptor` valide ce jeton, exige une session authentifiée et limite les abonnements aux topics `/topic/positions/{trajetId}`. Les envois STOMP client sont refusés : le chauffeur envoie sa position par `POST /api/position` avec son JWT; le backend enregistre cette position puis la diffuse sur le topic correspondant. La position GPS utilisée par la démonstration est simulée, pas issue d’un appareil GPS réel.

Pour une V2 multi-instance ou à plus forte charge, remplacer le broker simple par un **STOMP broker relay** connecté à RabbitMQ ou ActiveMQ, et fournir les paramètres du broker par secrets. Avant un déploiement public, les URL API et WebSocket actuellement codées en `localhost` dans le frontend devront être adaptées au domaine déployé ou passer par un reverse proxy.

### Étape 1 : Installer les outils

**Java 17** : Télécharger et installer depuis https://adoptium.net/temurin/releases/?version=17. Vérifier avec `java -version`.

**Maven** : Télécharger `apache-maven-3.9.x-bin.zip` depuis https://maven.apache.org/download.cgi. Extraire dans `C:\`. Ajouter au PATH Windows :
- Variable `MAVEN_HOME` = `C:\apache-maven-3.9.16`
- Ajouter `C:\apache-maven-3.9.16\bin` à la variable `Path`
- Vérifier avec `mvn -version` (dans un nouveau terminal)

**Node.js** : Télécharger le fichier `.msi` depuis https://nodejs.org/en/download. Installer. Puis dans PowerShell (Administrateur) : `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`. Vérifier avec `node --version` et `npm --version`.

**PostgreSQL** : Télécharger depuis https://www.postgresql.org/download/windows/. Installer avec le mot de passe `postgres` pour l'utilisateur `postgres`. Après installation, créer la base de données :
```
psql -U postgres -c "CREATE DATABASE transport_sn;"
```

### Étape 2 : Configurer la base de données

Les paramètres par défaut dans `application.yml` sont :

```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/transport_sn
    username: postgres
    password: postgres
```

Si tu as utilisé un mot de passe différent pendant l'installation de PostgreSQL, modifie le fichier `backend/src/main/resources/application.yml` en conséquence.

### Étape 3 : Lancer le backend

Ouvrir un terminal dans le dossier du projet :

```powershell
cd trans-senegal\backend
mvn spring-boot:run
```

La première exécution télécharge toutes les dépendances Maven (2 à 3 minutes). Le backend démarre sur le port **8080**. Les tables sont créées automatiquement et les données de test sont insérées au démarrage.

Attendre le message : `Started TransSenegalApplication`

**Laisser ce terminal ouvert.**

### Étape 4 : Lancer le frontend

Ouvrir un **deuxième terminal** :

```powershell
cd trans-senegal\frontend
npm install
npx ng serve
```

Le frontend démarre sur le port **4200**.

Attendre le message : `** Angular Live Development Server is listening on localhost:4200, open your browser on http://localhost:4200/ **`

### Étape 5 : Accéder à l'application

Ouvrir le navigateur à l'adresse : **http://localhost:4200**

## Comptes de test

| Rôle | Email | Mot de passe | Fonctionnalités |
|------|-------|-------------|----------------| |    
| Administrateur | admin@transsenegal.sn |  Dashboard, gestion gares/trajets/véhicules/chauffeurs/utilisateurs, contrôle billets |
| Compagnie | contact@dakardemdikk.sn |  Dashboard, gestion trajets/véhicules/chauffeurs, réservations, scan billets |  
| Chauffeur | moussa.ndiaye@transsenegal.sn | Dashboard, mes trajets, GPS temps réel |        
| Chauffeur | ibrahima.diop@transsenegal.sn | Dashboard, mes trajets, GPS temps réel |                                   
| Passager | Créer via inscription | — | Recherche trajets, réservation, billets, suivi GPS, profil |       
mots de passe communiqués sur demande
## Données initialisées automatiquement

Au premier démarrage, le backend crée automatiquement :

- **1 administrateur** : admin@transsenegal.sn
- **1 compagnie** : Dakar Dem Dikk (contact@dakardemdikk.sn)
- **2 chauffeurs** : Moussa Ndiaye et Ibrahima Diop
- **2 véhicules** : 2 bus Mercedes-Benz de 50 places chacun (100 places au total)
- **8 gares** : Dakar, Pikine, Thiès, Saint-Louis, Ziguinchor, Kaolack, Touba, Diourbel
- **4 trajets** : Dakar-Saint-Louis, Dakar-Ziguinchor, Thiès-Dakar, Dakar-Kaolack

## Fonctionnalités détaillées

### Passager
- **Recherche de trajets** : Par gare de départ, gare d'arrivée et date de voyage
- **Sélection de place** : Carte interactive des sièges du bus (places libres/réservées, côté fenêtre/couloir)
- **Réservation** : Réservation d'une ou plusieurs places sur un trajet
- **Paiement simulé** : Choix du moyen de paiement (Orange Money, Wave, carte, espèces)
- **Billet avec QR code** : Génération d'un billet avec QR code unique
- **Historique** : Liste de toutes les réservations passées et à venir
- **Suivi GPS** : Suivi en temps réel de la position du bus sur une carte Leaflet
- **Profil** : Modification des informations personnelles

### Compagnie de transport
- **Dashboard** : Statistiques (revenus, réservations, trajets actifs)
- **Gestion des trajets** : Créer, modifier, annuler des trajets
- **Gestion des véhicules** : Ajouter et gérer les bus de la compagnie
- **Gestion des chauffeurs** : Ajouter et gérer les chauffeurs
- **Suivi des réservations** : Voir les réservations sur les trajets de la compagnie
- **Scan de billets** : Scanner le QR code d'un billet pour vérifier sa validité
- **Profil** : Informations de la compagnie (agrément, responsable), modification du responsable

### Chauffeur
- **Dashboard** : Résumé des trajets du jour et statistiques personnelles
- **Mes trajets** : Liste des trajets assignés avec statut
- **GPS temps réel** : Partage de la position GPS du bus via WebSocket, affichage sur carte Leaflet
- **Profil** : Consultation de sa compagnie et de son permis, modification de l'email et du téléphone (le nom est géré par la compagnie)

### Administrateur
- **Dashboard** : Statistiques générales (utilisateurs, trajets, revenus, graphiques Chart.js)
- **Gestion des gares** : CRUD complet des gares routières avec coordonnées GPS
- **Gestion des trajets** : CRUD de tous les trajets du système
- **Gestion des véhicules** : CRUD de tous les véhicules
- **Gestion des chauffeurs** : CRUD de tous les chauffeurs
- **Gestion des utilisateurs** : Liste et gestion de tous les utilisateurs du système
- **Carte des bus** : Vue cartographique de tous les bus en circulation
- **Profil** : Modification des informations personnelles

## API REST

### Authentification (publique)
- `POST /api/auth/login` — Connexion (retourne un token JWT)
- `POST /api/auth/inscription` — Inscription d'un passager

### Profil (utilisateur connecté)
- `GET /api/auth/me` — Informations du compte connecté
- `PUT /api/auth/me` — Modification du profil

### Trajets (publique en lecture)
- `GET /api/trajets/recherche?depart=X&arrivee=Y&date=Z` — Rechercher des trajets
- `GET /api/trajets/{id}` — Détails d'un trajet

### Gares (publique en lecture)
- `GET /api/gares` — Liste de toutes les gares
- `GET /api/gares/{id}` — Détails d'une gare

### Passager (authentifié)
- `POST /api/reservations` — Créer une réservation
- `GET /api/reservations/mes-reservations` — Mes réservations
- `GET /api/billets/{id}` — Voir un billet
- `GET /api/billets/{id}/qr` — Télécharger le QR code

### Compagnie (rôle COMPAGNIE)
- `GET /api/compagnie/dashboard` — Statistiques compagnie
- `GET /api/compagnie/trajets` — Trajets de la compagnie
- `GET /api/compagnie/reservations` — Réservations de la compagnie
- `POST /api/compagnie/scan` — Scanner un billet

### Chauffeur (rôle CHAUFFEUR)
- `GET /api/chauffeur/dashboard` — Statistiques personnelles
- `GET /api/chauffeur/trajets` — Mes trajets assignés
- `POST /api/chauffeur/position` — Envoyer ma position GPS

### Administrateur (rôle ADMINISTRATEUR)
- `GET /api/admin/dashboard` — Statistiques générales
- `GET/POST/PUT/DELETE /api/admin/gares/**` — Gestion des gares
- `GET/POST/PUT/DELETE /api/admin/trajets/**` — Gestion des trajets
- `GET/POST/PUT/DELETE /api/admin/vehicules/**` — Gestion des véhicules
- `GET/POST/PUT/DELETE /api/admin/chauffeurs/**` — Gestion des chauffeurs
- `GET /api/admin/utilisateurs` — Liste des utilisateurs

### WebSocket
- `ws://localhost:8080/ws/position` — Canal de position GPS en temps réel

## Configuration

Le fichier `backend/src/main/resources/application.yml` contient tous les paramètres :

- **Port du serveur** : 8080
- **Base de données** : PostgreSQL sur localhost:5432
- **JWT** : Clé secrète et durée d'expiration (24h)
- **CORS** : Origine autorisée http://localhost:4200
- **Fuseau horaire** : Africa/Dakar

## Méthode alternative : Docker

Si tu as Docker, tu peux tout lancer avec une seule commande sans installer Java, Maven, Node.js ni PostgreSQL :

```bash
cd trans-senegal
docker-compose up --build
```

Accès : http://localhost:4200

Pour arrêter : `Ctrl+C` ou `docker-compose down`

## Dépannage

**Port 8080 ou 4200 déjà utilisé :**
```powershell
Get-Process -Id (Get-NetTCPConnection -LocalPort 8080).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force
Get-Process -Id (Get-NetTCPConnection -LocalPort 4200).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force
```

**Erreur de compilation Maven :**
```powershell
cd trans-senegal\backend
mvn clean install -DskipTests
```

**Erreur npm / Angular :**
```powershell
cd trans-senegal\frontend
Remove-Item -Recurse -Force node_modules
npm install
npx ng build
```

**Connexion refusée à PostgreSQL :**
```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "SELECT 1;"
```

**Erreur d'authentification PostgreSQL :**
Vérifier le mot de passe dans `backend/src/main/resources/application.yml` correspond à celui configuré pendant l'installation de PostgreSQL.

**Problème de CORS (erreur 403 sur les requêtes frontend) :**
Vérifier que le frontend tourne bien sur http://localhost:4200 (l'origine CORS autorisée).

---
Stop-Process -Id (Get-NetTcpConnection -LocalPort 8080).OwningProcess -Force
cd backend;  mvn spring-boot:run
cd frontend; ng serve --host 0.0.0.0
docker compose up --build -d

test unitaire
mvnw.cmd test