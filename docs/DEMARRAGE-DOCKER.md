# Démarrer l'application avec Docker

Guide pour lancer **Trans Sénégal** sur n'importe quelle machine (Windows, Mac ou Linux)
sans installer Java, Node ni PostgreSQL. Docker s'occupe de tout.

---

## 1. Prérequis

Une seule chose à installer sur la machine :

- **Docker Desktop** installé **et démarré** (vérifie que l'icône Docker est active).

Pas besoin de Java, Node ou PostgreSQL : Docker fournit les trois.

---

## 2. Étapes de lancement

```bash
# 1. Se placer dans le dossier du projet (clé USB, zip ou git clone)
cd trans-senegal_app

# 2. Créer le fichier de configuration à partir du modèle fourni
cp .env.example .env
#    Sur Windows PowerShell :  Copy-Item .env.example .env

# 3. Ouvrir .env et vérifier/remplir les valeurs (voir section 3)

# 4. Construire et lancer les 3 services (base + backend + frontend)
docker compose up --build

# 5. Ouvrir dans le navigateur
#    http://localhost:4200
```

> La première fois, garde le `--build` : il fabrique les images à partir du code.
> Les fois suivantes, `docker compose up` suffit.

---

## 3. Le fichier `.env`

Docker lit ce fichier automatiquement. Il n'est **pas** versionné sur GitHub
(il contient des secrets), d'où le modèle `.env.example` à copier.

Valeurs à renseigner :

| Variable | Rôle | Exemple |
|----------|------|---------|
| `SPRING_PROFILES_ACTIVE` | profil Spring | `dev` |
| `POSTGRES_DB` | nom de la base | `ma_base` |
| `POSTGRES_USER` | utilisateur base | `postgres` |
| `POSTGRES_PASSWORD` | mot de passe base | un mot de passe |
| `JWT_SECRET` | clé de signature des jetons | une **longue** chaîne au hasard |
| `APP_CORS_ALLOWED_ORIGINS` | origines autorisées | `http://localhost:4200` |
| `DOCKER_BIND_ADDRESS` | adresse d'écoute | `127.0.0.1` |
| `POSTGRES_PORT` | port base | `5432` |
| `BACKEND_PORT` | port backend | `8080` |
| `FRONTEND_PORT` | port frontend | `4200` |

> Sans ce fichier, `docker compose up` refuse de démarrer et affiche
> des messages du type « Set POSTGRES_DB in .env ». C'est voulu : la config est obligatoire.

---

## 4. Arrêter l'application

```bash
# Arrêter (Ctrl+C dans le terminal qui tourne), puis :
docker compose down
```

`docker compose down` arrête et supprime les conteneurs. Les données de la base
sont conservées dans un volume Docker (`postgres_data`).

---

## 5. Pièges courants

- **Conflit de port 5432** : si un PostgreSQL est déjà installé sur la machine
  (service Windows), il occupe le port 5432 et Docker ne pourra pas l'utiliser.
  Solution : couper le PostgreSQL natif, ou changer `POSTGRES_PORT` dans `.env`.
- **Même piège pour 8080 et 4200** : un backend ou un frontend déjà lancé
  (hors Docker) bloque le port. Fermer l'autre d'abord.
- **Docker non démarré** : si Docker Desktop n'est pas lancé, `docker compose`
  renvoie une erreur de connexion au « daemon ». Démarrer Docker Desktop d'abord.

---

## 6. Natif ou Docker : les deux mènent au même résultat

| | En développement (VS Code) | Avec Docker |
|---|---|---|
| Ce qu'il faut installer | Java + Node + PostgreSQL | Docker Desktop seulement |
| Lancement | backend + frontend à la main | `docker compose up` |
| Usage conseillé | coder au quotidien | démo / déploiement sur une machine neuve |

Choisir **un seul mode à la fois** sur une même machine (sinon conflit de ports).
