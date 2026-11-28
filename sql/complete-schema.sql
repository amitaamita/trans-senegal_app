-- ==============================================
-- TRANS SÉNÉGAL - Schéma SQL complet autonome
-- Utilisable si on ne veut pas dépendre de JPA auto-create
-- Compatible avec les entités Spring Boot du projet
-- ==============================================

-- Les noms de tables correspondent aux annotations @Table des entités JPA
-- Hibernate ajoute automatiquement une colonne 'dtype' pour l'héritage JOINED

-- Nettoyage complet
DROP TABLE IF EXISTS controle_billets CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS billets CASCADE;
DROP TABLE IF EXISTS positions_bus CASCADE;
DROP TABLE IF EXISTS points_trajet CASCADE;
DROP TABLE IF EXISTS reservations CASCADE;
DROP TABLE IF EXISTS places CASCADE;
DROP TABLE IF EXISTS trajets CASCADE;
DROP TABLE IF EXISTS vehicules CASCADE;
DROP TABLE IF EXISTS gares CASCADE;
DROP TABLE IF EXISTS chauffeurs CASCADE;
DROP TABLE IF EXISTS compagnies CASCADE;
DROP TABLE IF EXISTS administrateurs CASCADE;
DROP TABLE IF EXISTS passagers CASCADE;
DROP TABLE IF EXISTS utilisateurs CASCADE;

-- ==============================================
-- ENUMS PostgreSQL
-- ==============================================
CREATE TYPE role_enum AS ENUM ('PASSAGER', 'COMPAGNIE', 'CHAUFFEUR', 'ADMINISTRATEUR');
CREATE TYPE statut_trajet AS ENUM ('PLANIFIE', 'EN_COURS', 'TERMINE');
CREATE TYPE statut_place AS ENUM ('LIBRE', 'RESERVEE', 'OCCUPEE');
CREATE TYPE statut_billet AS ENUM ('VALIDE', 'UTILISE', 'EXPIRE', 'ANNULE');
CREATE TYPE moyen_paiement AS ENUM ('WAVE', 'ORANGE_MONEY');
CREATE TYPE theme_enum AS ENUM ('CLAIR', 'SOMBRE');
CREATE TYPE type_vehicule AS ENUM ('BUS', 'MINIBUS', 'CAR');
CREATE TYPE statut_transaction AS ENUM ('EN_ATTENTE', 'EFFECTUEE', 'ECHOUEE', 'ANNULEE');
CREATE TYPE resultat_controle AS ENUM ('VALIDE', 'INVALIDE', 'DEJA_UTILISE');

-- ==============================================
-- TABLE UTILISATEURS (table parent - héritage JOINED)
-- ==============================================
CREATE TABLE utilisateurs (
    id BIGSERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telephone VARCHAR(20) NOT NULL UNIQUE,
    adresse VARCHAR(300),
    mot_de_passe VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    actif BOOLEAN DEFAULT TRUE,
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    dtype VARCHAR(50) NOT NULL DEFAULT 'Utilisateur'
);

CREATE INDEX idx_utilisateurs_email ON utilisateurs(email);
CREATE INDEX idx_utilisateurs_role ON utilisateurs(role);

-- ==============================================
-- TABLES ENFANTS
-- ==============================================
CREATE TABLE passagers (
    id BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    langue_preferee VARCHAR(10) DEFAULT 'fr',
    theme VARCHAR(20) DEFAULT 'CLAIR'
);

CREATE TABLE compagnies (
    id BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    nom_compagnie VARCHAR(200) NOT NULL,
    numero_agrement VARCHAR(100),
    logo VARCHAR(500),
    description TEXT
);

CREATE TABLE chauffeurs (
    id BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    numero_permis VARCHAR(50) NOT NULL,
    date_expiration_permis DATE,
    disponible BOOLEAN DEFAULT TRUE,
    compagnie_id BIGINT REFERENCES compagnies(id) ON DELETE SET NULL
);

CREATE TABLE administrateurs (
    id BIGINT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
    niveau_acces VARCHAR(50) DEFAULT 'SUPER'
);

-- ==============================================
-- TABLE GARES
-- ==============================================
CREATE TABLE gares (
    id BIGSERIAL PRIMARY KEY,
    nom VARCHAR(150) NOT NULL,
    ville VARCHAR(100) NOT NULL,
    adresse VARCHAR(300),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    CONSTRAINT uq_gare_nom_ville UNIQUE (nom, ville)
);
CREATE INDEX idx_gares_ville ON gares(ville);

-- ==============================================
-- TABLE VÉHICULES
-- ==============================================
CREATE TABLE vehicules (
    id BIGSERIAL PRIMARY KEY,
    immatriculation VARCHAR(50) NOT NULL UNIQUE,
    marque VARCHAR(100) NOT NULL,
    modele VARCHAR(100) NOT NULL,
    nb_places INTEGER NOT NULL DEFAULT 50,
    type VARCHAR(20) DEFAULT 'BUS',
    annee INTEGER,
    compagnie_id BIGINT REFERENCES compagnies(id) ON DELETE SET NULL
);
CREATE INDEX idx_vehicules_compagnie ON vehicules(compagnie_id);

-- ==============================================
-- TABLE PLACES
-- ==============================================
CREATE TABLE places (
    id BIGSERIAL PRIMARY KEY,
    numero VARCHAR(10) NOT NULL,
    rangee INTEGER NOT NULL,
    colonne INTEGER NOT NULL,
    est_cote_fenetre BOOLEAN DEFAULT FALSE,
    statut VARCHAR(20) DEFAULT 'LIBRE',
    vehicule_id BIGINT REFERENCES vehicules(id) ON DELETE CASCADE,
    CONSTRAINT uq_place_vehicule_numero UNIQUE (vehicule_id, numero)
);
CREATE INDEX idx_places_vehicule ON places(vehicule_id);
CREATE INDEX idx_places_statut ON places(statut);

-- ==============================================
-- TABLE TRAJETS
-- ==============================================
CREATE TABLE trajets (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    gare_depart_id BIGINT REFERENCES gares(id),
    gare_arrivee_id BIGINT REFERENCES gares(id),
    date_depart TIMESTAMP NOT NULL,
    heure_depart TIME NOT NULL,
    prix DECIMAL(10,2) NOT NULL,
    statut VARCHAR(20) DEFAULT 'PLANIFIE',
    duree_estimee INTEGER DEFAULT 0,
    nb_places_total INTEGER NOT NULL DEFAULT 50,
    compagnie_id BIGINT REFERENCES compagnies(id),
    chauffeur_id BIGINT REFERENCES chauffeurs(id),
    vehicule_id BIGINT REFERENCES vehicules(id)
);
CREATE INDEX idx_trajets_depart ON trajets(gare_depart_id);
CREATE INDEX idx_trajets_arrivee ON trajets(gare_arrivee_id);
CREATE INDEX idx_trajets_compagnie ON trajets(compagnie_id);
CREATE INDEX idx_trajets_statut ON trajets(statut);

-- ==============================================
-- TABLE RÉSERVATIONS
-- ==============================================
CREATE TABLE reservations (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE,
    date_reservation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    statut_reservation VARCHAR(20) NOT NULL DEFAULT 'CONFIRMEE',
    date_expiration TIMESTAMP,
    montant_total DECIMAL(10,2),
    passager_id BIGINT REFERENCES passagers(id),
    trajet_id BIGINT REFERENCES trajets(id),
    place_id BIGINT REFERENCES places(id)
);
CREATE INDEX idx_reservations_passager ON reservations(passager_id);
CREATE INDEX idx_reservations_trajet ON reservations(trajet_id);
CREATE INDEX idx_reservations_expiration ON reservations(statut_reservation, date_expiration);

-- ==============================================
-- TABLE BILLETS
-- ==============================================
CREATE TABLE billets (
    id BIGSERIAL PRIMARY KEY,
    qr_code VARCHAR(500) UNIQUE NOT NULL,
    statut VARCHAR(20) DEFAULT 'VALIDE',
    date_emission TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_validation TIMESTAMP,
    reservation_id BIGINT UNIQUE REFERENCES reservations(id) ON DELETE CASCADE
);
CREATE INDEX idx_billets_qr ON billets(qr_code);

-- ==============================================
-- TABLE TRANSACTIONS
-- ==============================================
CREATE TABLE transactions (
    id BIGSERIAL PRIMARY KEY,
    reference VARCHAR(20) UNIQUE,
    montant DECIMAL(10,2),
    moyen_paiement VARCHAR(20),
    statut VARCHAR(20) DEFAULT 'EN_ATTENTE',
    date_transaction TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    est_simule BOOLEAN DEFAULT TRUE,
    reservation_id BIGINT REFERENCES reservations(id)
);

-- ==============================================
-- TABLE CONTRÔLE BILLETS
-- ==============================================
CREATE TABLE controle_billets (
    id BIGSERIAL PRIMARY KEY,
    date_controle TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resultat VARCHAR(20),
    message TEXT,
    billet_id BIGINT REFERENCES billets(id),
    compagnie_id BIGINT REFERENCES compagnies(id)
);

-- ==============================================
-- TABLE POSITIONS BUS (GPS)
-- ==============================================
CREATE TABLE positions_bus (
    id BIGSERIAL PRIMARY KEY,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    est_simule BOOLEAN DEFAULT TRUE,
    trajet_id BIGINT REFERENCES trajets(id)
);
CREATE INDEX idx_positions_trajet ON positions_bus(trajet_id);
CREATE INDEX idx_positions_timestamp ON positions_bus(timestamp);

-- ==============================================
-- TABLE POINTS TRAJET
-- ==============================================
CREATE TABLE points_trajet (
    id BIGSERIAL PRIMARY KEY,
    ordre INTEGER NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    nom_point VARCHAR(200),
    trajet_id BIGINT REFERENCES trajets(id)
);

-- ==============================================
-- TABLE ACTIVITES (journal des événements affiché sur le tableau de bord admin)
-- ==============================================
CREATE TABLE activites (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    message VARCHAR(500) NOT NULL,
    date_creation TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    utilisateur_email VARCHAR(255),
    utilisateur_nom VARCHAR(255)
);
CREATE INDEX idx_activites_date_creation ON activites(date_creation DESC);

-- ==============================================
-- DONNÉES INITIALES
-- ==============================================

-- Gares du Sénégal
INSERT INTO gares (nom, ville, adresse, latitude, longitude) VALUES
('Gare de Dakar', 'Dakar', 'Avenue de la République, Dakar', 14.6937, -17.4441),
('Gare de Pikine', 'Pikine', 'Route de Rufisque, Pikine', 14.7645, -17.3904),
('Gare de Thiès', 'Thiès', 'Avenue du 4 Septembre, Thiès', 14.7936, -16.9261),
('Gare de Saint-Louis', 'Saint-Louis', 'Avenue Blaise Diagne, Saint-Louis', 16.0288, -16.4833),
('Gare de Ziguinchor', 'Ziguinchor', 'Boulevard de la République, Ziguinchor', 12.5833, -16.2667),
('Gare de Kaolack', 'Kaolack', 'Avenue de l''Indépendance, Kaolack', 14.1819, -16.0736),
('Gare de Touba', 'Touba', 'Route de Darou Mousty, Touba', 14.8525, -15.8797),
('Gare de Diourbel', 'Diourbel', 'Avenue du Général de Gaulle, Diourbel', 14.6506, -16.2367);

-- Administrateur
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype) VALUES
('Admin', 'Système', 'admin@transsenegal.sn', '+221770000000',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ADMINISTRATEUR', TRUE, CURRENT_TIMESTAMP, 'Administrateur');
INSERT INTO administrateurs (id, niveau_acces) VALUES ((SELECT id FROM utilisateurs WHERE email = 'admin@transsenegal.sn'), 'SUPER');

-- Compagnie Dakar Dem Dikk
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype) VALUES
('Ndiaye', 'Moussa', 'contact@dakardemdikk.sn', '+221338600000',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'COMPAGNIE', TRUE, CURRENT_TIMESTAMP, 'Compagnie');
INSERT INTO compagnies (id, nom_compagnie, numero_agrement, logo, description)
VALUES ((SELECT id FROM utilisateurs WHERE email = 'contact@dakardemdikk.sn'), 'Dakar Dem Dikk', 'AGR-DDD-2024-001', NULL,
 'Compagnie de transport interurbain leader au Sénégal.');

-- Chauffeurs
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype) VALUES
('Ndiaye', 'Moussa', 'moussa.ndiaye@transsenegal.sn', '+221771234567',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE, CURRENT_TIMESTAMP, 'Chauffeur'),
('Diop', 'Ibrahima', 'ibrahima.diop@transsenegal.sn', '+221779876543',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE, CURRENT_TIMESTAMP, 'Chauffeur');
INSERT INTO chauffeurs (id, numero_permis, date_expiration_permis, disponible, compagnie_id)
VALUES
((SELECT id FROM utilisateurs WHERE email = 'moussa.ndiaye@transsenegal.sn'), 'PERM-2020-00123', '2028-12-31', TRUE, (SELECT id FROM compagnies LIMIT 1)),
((SELECT id FROM utilisateurs WHERE email = 'ibrahima.diop@transsenegal.sn'), 'PERM-2021-00456', '2027-06-30', TRUE, (SELECT id FROM compagnies LIMIT 1));

-- Véhicules
INSERT INTO vehicules (immatriculation, marque, modele, nb_places, type, annee, compagnie_id) VALUES
('DK-1234-AB', 'Mercedes-Benz', 'Sprinter', 50, 'BUS', 2022, (SELECT id FROM compagnies LIMIT 1)),
('DK-5678-CD', 'Mercedes-Benz', 'Tourismo', 50, 'BUS', 2023, (SELECT id FROM compagnies LIMIT 1));

-- Places (50 par véhicule)
DO $$ 
DECLARE v_vid INT;
BEGIN
    FOR v_vid IN SELECT id FROM vehicules LOOP
        FOR i IN 1..50 LOOP
            INSERT INTO places (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
            VALUES (i::TEXT, CEIL(i/4.0)::INT, ((i-1)%4)+1, (((i-1)%4)+1 IN (1,4)), 'LIBRE', v_vid);
        END LOOP;
    END LOOP;
END $$;

-- Trajets
INSERT INTO trajets (code, gare_depart_id, gare_arrivee_id, date_depart, heure_depart, prix, statut, duree_estimee, nb_places_total, compagnie_id, chauffeur_id, vehicule_id)
VALUES
('TRAJ-001',
    (SELECT id FROM gares WHERE ville='Dakar' LIMIT 1),
    (SELECT id FROM gares WHERE ville='Saint-Louis' LIMIT 1),
    CURRENT_TIMESTAMP + INTERVAL '1 day', '07:00', 15000, 'PLANIFIE', 240, 50,
    (SELECT id FROM compagnies LIMIT 1),
    (SELECT id FROM chauffeurs ORDER BY id LIMIT 1),
    (SELECT id FROM vehicules ORDER BY id LIMIT 1)),
('TRAJ-002',
    (SELECT id FROM gares WHERE ville='Dakar' LIMIT 1),
    (SELECT id FROM gares WHERE ville='Ziguinchor' LIMIT 1),
    CURRENT_TIMESTAMP + INTERVAL '2 days', '08:30', 25000, 'PLANIFIE', 480, 50,
    (SELECT id FROM compagnies LIMIT 1),
    (SELECT id FROM chauffeurs ORDER BY id DESC LIMIT 1),
    (SELECT id FROM vehicules ORDER BY id DESC LIMIT 1)),
('TRAJ-003',
    (SELECT id FROM gares WHERE ville='Thiès' LIMIT 1),
    (SELECT id FROM gares WHERE ville='Dakar' LIMIT 1),
    CURRENT_TIMESTAMP + INTERVAL '1 day', '06:30', 5000, 'PLANIFIE', 90, 50,
    (SELECT id FROM compagnies LIMIT 1),
    (SELECT id FROM chauffeurs ORDER BY id LIMIT 1),
    (SELECT id FROM vehicules ORDER BY id DESC LIMIT 1)),
('TRAJ-004',
    (SELECT id FROM gares WHERE ville='Dakar' LIMIT 1),
    (SELECT id FROM gares WHERE ville='Kaolack' LIMIT 1),
    CURRENT_TIMESTAMP + INTERVAL '3 days', '09:00', 10000, 'PLANIFIE', 180, 50,
    (SELECT id FROM compagnies LIMIT 1),
    (SELECT id FROM chauffeurs ORDER BY id DESC LIMIT 1),
    (SELECT id FROM vehicules ORDER BY id LIMIT 1));

-- Positions GPS simulées pour le trajet TRAJ-001
INSERT INTO positions_bus (latitude, longitude, timestamp, est_simule, trajet_id) VALUES
(14.6937, -17.4441, CURRENT_TIMESTAMP - INTERVAL '2 hours', TRUE, (SELECT id FROM trajets WHERE code='TRAJ-001')),
(14.7645, -17.3904, CURRENT_TIMESTAMP - INTERVAL '1 hour 30 minutes', TRUE, (SELECT id FROM trajets WHERE code='TRAJ-001')),
(14.9000, -17.0000, CURRENT_TIMESTAMP - INTERVAL '1 hour', TRUE, (SELECT id FROM trajets WHERE code='TRAJ-001')),
(15.0000, -16.7000, CURRENT_TIMESTAMP - INTERVAL '30 minutes', TRUE, (SELECT id FROM trajets WHERE code='TRAJ-001'));

-- Points trajet Dakar-Saint-Louis
INSERT INTO points_trajet (ordre, latitude, longitude, nom_point, trajet_id) VALUES
(1, 14.6937, -17.4441, 'Dakar', (SELECT id FROM trajets WHERE code='TRAJ-001')),
(2, 14.7645, -17.3904, 'Pikine', (SELECT id FROM trajets WHERE code='TRAJ-001')),
(3, 14.7936, -16.9261, 'Thiès', (SELECT id FROM trajets WHERE code='TRAJ-001')),
(4, 15.6171, -16.2226, 'Louga', (SELECT id FROM trajets WHERE code='TRAJ-001')),
(5, 16.0288, -16.4833, 'Saint-Louis', (SELECT id FROM trajets WHERE code='TRAJ-001'));

-- Fin
SELECT 'Trans Sénégal - Base de données initialisée avec succès' AS resultat;
