-- ==============================================
-- TRANS SÉNÉGAL - Schéma de base de données complet
-- Base: transport_sn (PostgreSQL 15)
-- Auteur: Ndeye Anta Diop
-- ==============================================

-- Nettoyage
DROP TABLE IF EXISTS controle_billet CASCADE;
DROP TABLE IF EXISTS transaction CASCADE;
DROP TABLE IF EXISTS billet CASCADE;
DROP TABLE IF EXISTS position_bus CASCADE;
DROP TABLE IF EXISTS point_trajet CASCADE;
DROP TABLE IF EXISTS reservation CASCADE;
DROP TABLE IF EXISTS place CASCADE;
DROP TABLE IF EXISTS trajet CASCADE;
DROP TABLE IF EXISTS vehicule CASCADE;
DROP TABLE IF EXISTS gare CASCADE;
DROP TABLE IF EXISTS chauffeur CASCADE;
DROP TABLE IF EXISTS compagnie CASCADE;
DROP TABLE IF EXISTS administrateur CASCADE;
DROP TABLE IF EXISTS passager CASCADE;
DROP TABLE IF EXISTS utilisateur CASCADE;

-- ==============================================
-- TYPES ENUM
-- ==============================================
CREATE TYPE role_enum AS ENUM ('PASSAGER', 'COMPAGNIE', 'CHAUFFEUR', 'ADMINISTRATEUR');
CREATE TYPE statut_trajet AS ENUM ('PLANIFIE', 'EN_COURS', 'TERMINE');
CREATE TYPE statut_place AS ENUM ('LIBRE', 'RESERVEE', 'OCCUPEE');
CREATE TYPE statut_billet AS ENUM ('CONFIRME', 'VALIDE', 'UTILISE', 'EXPIRE', 'ANNULE');
CREATE TYPE moyen_paiement AS ENUM ('WAVE', 'ORANGE_MONEY');
CREATE TYPE theme_enum AS ENUM ('CLAIR', 'SOMBRE');
CREATE TYPE type_vehicule AS ENUM ('BUS', 'MINIBUS', 'CAR');
CREATE TYPE statut_transaction AS ENUM ('EN_ATTENTE', 'EFFECTUEE', 'ECHOUEE', 'ANNULEE');
CREATE TYPE resultat_controle AS ENUM ('VALIDE', 'INVALIDE', 'DEJA_UTILISE');

-- ==============================================
-- TABLE UTILISATEUR (héritage JOINED)
-- ==============================================
CREATE TABLE utilisateur (
    id BIGSERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telephone VARCHAR(20) NOT NULL,
    adresse VARCHAR(300),
    mot_de_passe VARCHAR(255) NOT NULL,
    role role_enum NOT NULL,
    actif BOOLEAN DEFAULT TRUE,
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================
-- TABLES ENFANTS (HÉRITAGE)
-- ==============================================
CREATE TABLE passager (
    id BIGINT PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    langue_preferee VARCHAR(10) DEFAULT 'fr',
    theme theme_enum DEFAULT 'CLAIR'
);

CREATE TABLE compagnie (
    id BIGINT PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    nom_compagnie VARCHAR(200) NOT NULL,
    numero_agrement VARCHAR(100),
    logo VARCHAR(500),
    description TEXT
);

CREATE TABLE chauffeur (
    id BIGINT PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    numero_permis VARCHAR(50) NOT NULL,
    date_expiration_permis DATE,
    disponible BOOLEAN DEFAULT TRUE,
    compagnie_id BIGINT REFERENCES compagnie(id) ON DELETE SET NULL
);

CREATE TABLE administrateur (
    id BIGINT PRIMARY KEY REFERENCES utilisateur(id) ON DELETE CASCADE,
    niveau_acces VARCHAR(50) DEFAULT 'SUPER'
);

-- ==============================================
-- TABLE GARE
-- ==============================================
CREATE TABLE gare (
    id BIGSERIAL PRIMARY KEY,
    nom VARCHAR(200) NOT NULL,
    ville VARCHAR(100) NOT NULL,
    adresse TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION
);

-- ==============================================
-- TABLE VÉHICULE
-- ==============================================
CREATE TABLE vehicule (
    id BIGSERIAL PRIMARY KEY,
    immatriculation VARCHAR(50) NOT NULL UNIQUE,
    marque VARCHAR(100) NOT NULL,
    modele VARCHAR(100) NOT NULL,
    nb_places INTEGER NOT NULL DEFAULT 50,
    type type_vehicule DEFAULT 'BUS',
    annee INTEGER,
    compagnie_id BIGINT REFERENCES compagnie(id) ON DELETE SET NULL
);

-- ==============================================
-- TABLE PLACE
-- ==============================================
CREATE TABLE place (
    id BIGSERIAL PRIMARY KEY,
    numero VARCHAR(10) NOT NULL,
    rangee INTEGER NOT NULL,
    colonne INTEGER NOT NULL,
    est_cote_fenetre BOOLEAN DEFAULT FALSE,
    statut statut_place DEFAULT 'LIBRE',
    vehicule_id BIGINT REFERENCES vehicule(id) ON DELETE CASCADE
);

-- ==============================================
-- TABLE TRAJET
-- ==============================================
CREATE TABLE trajet (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE,
    date_depart TIMESTAMP NOT NULL,
    heure_depart TIME,
    prix DECIMAL(10,2) NOT NULL,
    statut statut_trajet DEFAULT 'PLANIFIE',
    duree_estimee INTEGER DEFAULT 0,
    nb_places_total INTEGER DEFAULT 50,
    gare_depart_id BIGINT REFERENCES gare(id),
    gare_arrivee_id BIGINT REFERENCES gare(id),
    compagnie_id BIGINT REFERENCES compagnie(id),
    chauffeur_id BIGINT REFERENCES chauffeur(id),
    vehicule_id BIGINT REFERENCES vehicule(id)
);

-- ==============================================
-- TABLE RÉSERVATION
-- ==============================================
CREATE TABLE reservation (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE,
    date_reservation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    montant_total DECIMAL(10,2),
    passager_id BIGINT REFERENCES passager(id),
    trajet_id BIGINT REFERENCES trajet(id),
    place_id BIGINT REFERENCES place(id)
);

-- ==============================================
-- TABLE BILLET
-- ==============================================
CREATE TABLE billet (
    id BIGSERIAL PRIMARY KEY,
    qr_code VARCHAR(500) UNIQUE NOT NULL,
    statut statut_billet DEFAULT 'VALIDE',
    date_emission TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_validation TIMESTAMP,
    reservation_id BIGINT UNIQUE REFERENCES reservation(id) ON DELETE CASCADE
);

-- ==============================================
-- TABLE TRANSACTION
-- ==============================================
CREATE TABLE transaction (
    id BIGSERIAL PRIMARY KEY,
    reference VARCHAR(20) UNIQUE,
    montant DECIMAL(10,2),
    moyen_paiement moyen_paiement,
    statut statut_transaction DEFAULT 'EN_ATTENTE',
    date_transaction TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    est_simule BOOLEAN DEFAULT TRUE,
    reservation_id BIGINT REFERENCES reservation(id)
);

-- ==============================================
-- TABLE CONTRÔLE BILLET
-- ==============================================
CREATE TABLE controle_billet (
    id BIGSERIAL PRIMARY KEY,
    date_controle TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resultat resultat_controle,
    message TEXT,
    billet_id BIGINT REFERENCES billet(id),
    compagnie_id BIGINT REFERENCES compagnie(id)
);

-- ==============================================
-- TABLE POSITION BUS (GPS)
-- ==============================================
CREATE TABLE position_bus (
    id BIGSERIAL PRIMARY KEY,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    est_simule BOOLEAN DEFAULT TRUE,
    trajet_id BIGINT REFERENCES trajet(id)
);

-- ==============================================
-- TABLE POINT TRAJET (itinéraire)
-- ==============================================
CREATE TABLE point_trajet (
    id BIGSERIAL PRIMARY KEY,
    ordre INTEGER NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    nom_point VARCHAR(200),
    trajet_id BIGINT REFERENCES trajet(id)
);

-- ==============================================
-- INDEX
-- ==============================================
CREATE INDEX idx_utilisateur_email ON utilisateur(email);
CREATE INDEX idx_utilisateur_role ON utilisateur(role);
CREATE INDEX idx_trajet_gare_depart ON trajet(gare_depart_id);
CREATE INDEX idx_trajet_gare_arrivee ON trajet(gare_arrivee_id);
CREATE INDEX idx_trajet_compagnie ON trajet(compagnie_id);
CREATE INDEX idx_trajet_statut ON trajet(statut);
CREATE INDEX idx_reservation_passager ON reservation(passager_id);
CREATE INDEX idx_reservation_trajet ON reservation(trajet_id);
CREATE INDEX idx_place_vehicule ON place(vehicule_id);
CREATE INDEX idx_place_statut ON place(statut);
CREATE INDEX idx_position_trajet ON position_bus(trajet_id);
CREATE INDEX idx_position_timestamp ON position_bus(timestamp);
CREATE INDEX idx_billet_qr ON billet(qr_code);
CREATE INDEX idx_vehicule_compagnie ON vehicule(compagnie_id);
CREATE INDEX idx_chauffeur_compagnie ON chauffeur(compagnie_id);
CREATE INDEX idx_gare_ville ON gare(ville);

-- ==============================================
-- DONNÉES INITIALES
-- ==============================================

-- 1. Gares du Sénégal
INSERT INTO gare (nom, ville, adresse, latitude, longitude) VALUES
('Gare de Dakar', 'Dakar', 'Avenue de la Liberté, Dakar', 14.6937, -17.4441),
('Gare de Pikine', 'Pikine', 'Route de Rufisque, Pikine', 14.7645, -17.3993),
('Gare de Thiès', 'Thiès', 'Avenue du Président Lamine Guèye, Thiès', 14.7936, -16.9509),
('Gare de Saint-Louis', 'Saint-Louis', 'Avenue Jean Mermoz, Saint-Louis', 16.0366, -16.4833),
('Gare de Ziguinchor', 'Ziguinchor', 'Route de Nyassia, Ziguinchor', 12.5817, -16.2305),
('Gare de Kaolack', 'Kaolack', 'Avenue de la République, Kaolack', 14.1815, -16.0742),
('Gare de Touba', 'Touba', 'Route de Diourbel, Touba', 14.8533, -15.8897),
('Gare de Diourbel', 'Diourbel', 'Avenue Habib Bourguiba, Diourbel', 14.6565, -16.2356),
('Gare de Louga', 'Louga', 'Route de Saint-Louis, Louga', 15.6171, -16.2226),
('Gare de Fatick', 'Fatick', 'Avenue de l''Indépendance, Fatick', 14.3286, -16.4089);

-- 2. Utilisateurs avec mots de passe BCrypt
-- Mot de passe par défaut: Admin@123 (bcrypt hash)
-- Pour les tests: Passager@123, Compagnie@123, Chauffeur@123

-- Administrateur
INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, role, actif) VALUES
('Admin', 'Système', 'admin@transsenegal.sn', '+221770000001',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ADMINISTRATEUR', TRUE);
INSERT INTO administrateur (id, niveau_acces) VALUES (1, 'SUPER');

-- Compagnie: Dakar Dem Dikk
INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, role, actif) VALUES
('Ndiaye', 'Moussa', 'dakar-demdikk@transsenegal.sn', '+221770000010',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'COMPAGNIE', TRUE);
INSERT INTO compagnie (id, nom_compagnie, numero_agrement, logo, description) VALUES
(2, 'Dakar Dem Dikk', 'AGR-DDD-2024', NULL, 'Compagnie de transport interurbain au Sénégal, créée en 2018.');

-- Compagnie: Meyru Express
INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, role, actif) VALUES
('Sow', 'Aminata', 'meyru-express@transsenegal.sn', '+221770000011',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'COMPAGNIE', TRUE);
INSERT INTO compagnie (id, nom_compagnie, numero_agrement, logo, description) VALUES
(3, 'Meyru Express', 'AGR-ME-2024', NULL, 'Service de transport rapide et confortable entre les grandes villes sénégalaises.');

-- Chauffeurs
INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, role, actif) VALUES
('Diop', 'Ibrahima', 'ibrahima.diop@transsenegal.sn', '+221770000020',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE),
('Fall', 'Omar', 'omar.fall@transsenegal.sn', '+221770000021',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE),
('Ba', 'Mamadou', 'mamadou.ba@transsenegal.sn', '+221770000022',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE),
('Sy', 'Abdoulaye', 'abdoulaye.sy@transsenegal.sn', '+221770000023',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE);
INSERT INTO chauffeur (id, numero_permis, date_expiration_permis, disponible, compagnie_id) VALUES
(4, 'PERM-2024-001', '2028-12-31', TRUE, 2),
(5, 'PERM-2024-002', '2027-06-30', TRUE, 2),
(6, 'PERM-2024-003', '2029-03-15', TRUE, 3),
(7, 'PERM-2024-004', '2026-09-30', FALSE, 3);

-- Passagers de test
INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, role, actif) VALUES
('Diop', 'Ndeye Anta', 'anta.diop@email.sn', '+221778901234',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'PASSAGER', TRUE),
('Sarr', 'Fatou', 'fatou.sarr@email.sn', '+221778905678',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'PASSAGER', TRUE),
('Kane', 'Moussa', 'moussa.kane@email.sn', '+221778901111',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'PASSAGER', TRUE);
INSERT INTO passager (id, langue_preferee, theme) VALUES
(8, 'fr', 'CLAIR'),
(9, 'fr', 'SOMBRE'),
(10, 'wolof', 'CLAIR');

-- ==============================================
-- 3. VÉHICULES
-- ==============================================
INSERT INTO vehicule (immatriculation, marque, modele, nb_places, type, annee, compagnie_id) VALUES
('DK-1234-A', 'Mercedes-Benz', 'Sprinter 516', 50, 'BUS', 2022, 2),
('DK-5678-B', 'Mercedes-Benz', 'Tourismo', 50, 'BUS', 2023, 2),
('DK-9012-C', 'Toyota', 'Coaster', 30, 'MINIBUS', 2021, 2),
('DK-3456-D', 'Hyundai', 'Universe', 45, 'BUS', 2023, 3),
('DK-7890-E', 'Isuzu', 'LT134', 35, 'MINIBUS', 2022, 3);

-- ==============================================
-- 4. PLACES pour chaque véhicule
-- ==============================================
-- Générer 50 places pour véhicule 1 (Sprinter)
DO $$
DECLARE
    v_id INTEGER;
    v_num TEXT;
    v_row INTEGER;
    v_col INTEGER;
BEGIN
    FOR v_id IN 1..50 LOOP
        v_row := CEIL(v_id / 5.0);
        v_col := ((v_id - 1) % 5) + 1;
        v_num := v_id::TEXT;
        INSERT INTO place (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
        VALUES (v_num, v_row, v_col,
                (v_col = 1 OR v_col = 5),
                'LIBRE', 1);
    END LOOP;
END $$;

-- 50 places pour véhicule 2 (Tourismo)
DO $$
DECLARE
    v_id INTEGER;
BEGIN
    FOR v_id IN 1..50 LOOP
        INSERT INTO place (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
        VALUES (v_id::TEXT, CEIL(v_id / 5.0), ((v_id - 1) % 5) + 1,
                (((v_id - 1) % 5) + 1 IN (1, 5)),
                'LIBRE', 2);
    END LOOP;
END $$;

-- 30 places pour véhicule 3 (Coaster)
DO $$
DECLARE
    v_id INTEGER;
BEGIN
    FOR v_id IN 1..30 LOOP
        INSERT INTO place (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
        VALUES (v_id::TEXT, CEIL(v_id / 5.0), ((v_id - 1) % 5) + 1,
                (((v_id - 1) % 5) + 1 IN (1, 5)),
                'LIBRE', 3);
    END LOOP;
END $$;

-- 45 places pour véhicule 4
DO $$
DECLARE
    v_id INTEGER;
BEGIN
    FOR v_id IN 1..45 LOOP
        INSERT INTO place (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
        VALUES (v_id::TEXT, CEIL(v_id / 5.0), ((v_id - 1) % 5) + 1,
                (((v_id - 1) % 5) + 1 IN (1, 5)),
                'LIBRE', 4);
    END LOOP;
END $$;

-- 35 places pour véhicule 5
DO $$
DECLARE
    v_id INTEGER;
BEGIN
    FOR v_id IN 1..35 LOOP
        INSERT INTO place (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
        VALUES (v_id::TEXT, CEIL(v_id / 5.0), ((v_id - 1) % 5) + 1,
                (((v_id - 1) % 5) + 1 IN (1, 5)),
                'LIBRE', 5);
    END LOOP;
END $$;

-- ==============================================
-- 5. TRAJETS
-- ==============================================
INSERT INTO trajet (code, date_depart, heure_depart, prix, statut, duree_estimee, nb_places_total,
    gare_depart_id, gare_arrivee_id, compagnie_id, chauffeur_id, vehicule_id) VALUES
('TRAJ-001', CURRENT_TIMESTAMP + INTERVAL '1 day', '07:00', 15000, 'PLANIFIE', 240, 50,
    1, 4, 2, 4, 1),
('TRAJ-002', CURRENT_TIMESTAMP + INTERVAL '1 day', '08:30', 20000, 'PLANIFIE', 360, 50,
    1, 5, 2, 5, 2),
('TRAJ-003', CURRENT_TIMESTAMP + INTERVAL '2 days', '06:00', 8000, 'PLANIFIE', 90, 30,
    3, 1, 2, 4, 3),
('TRAJ-004', CURRENT_TIMESTAMP + INTERVAL '2 days', '09:00', 10000, 'PLANIFIE', 120, 50,
    1, 6, 3, 6, 4),
('TRAJ-005', CURRENT_TIMESTAMP + INTERVAL '3 days', '07:30', 18000, 'PLANIFIE', 300, 45,
    1, 4, 3, 7, 4),
('TRAJ-006', CURRENT_TIMESTAMP + INTERVAL '3 days', '14:00', 12000, 'PLANIFIE', 180, 50,
    6, 1, 2, 5, 1),
('TRAJ-007', CURRENT_TIMESTAMP + INTERVAL '4 days', '06:30', 5000, 'PLANIFIE', 60, 30,
    2, 3, 2, 4, 3),
('TRAJ-008', CURRENT_TIMESTAMP + INTERVAL '5 days', '08:00', 15000, 'PLANIFIE', 180, 45,
    1, 9, 3, 6, 4),
('TRAJ-009', CURRENT_TIMESTAMP - INTERVAL '1 day', '07:00', 15000, 'TERMINE', 240, 50,
    1, 4, 2, 4, 1),
('TRAJ-010', CURRENT_TIMESTAMP, '06:00', 10000, 'EN_COURS', 120, 50,
    1, 6, 3, 6, 4);

-- ==============================================
-- 6. POINTS TRAJET (itinéraires)
-- ==============================================
-- Trajet Dakar - Saint-Louis
INSERT INTO point_trajet (ordre, latitude, longitude, nom_point, trajet_id) VALUES
(1, 14.6937, -17.4441, 'Dakar', 1),
(2, 14.7645, -17.3993, 'Pikine', 1),
(3, 15.1291, -16.9464, 'Thiès', 1),
(4, 15.6171, -16.2226, 'Louga', 1),
(5, 16.0366, -16.4833, 'Saint-Louis', 1);

-- Trajet Dakar - Ziguinchor
INSERT INTO point_trajet (ordre, latitude, longitude, nom_point, trajet_id) VALUES
(1, 14.6937, -17.4441, 'Dakar', 2),
(2, 14.3286, -16.4089, 'Fatick', 2),
(3, 14.1815, -16.0742, 'Kaolack', 2),
(4, 12.5817, -16.2305, 'Ziguinchor', 2);

-- ==============================================
-- 7. RÉSERVATIONS DE TEST
-- ==============================================
INSERT INTO reservation (code, date_reservation, montant_total, passager_id, trajet_id, place_id) VALUES
('RES-001', CURRENT_TIMESTAMP - INTERVAL '2 days', 15000, 8, 9, 1),
('RES-002', CURRENT_TIMESTAMP - INTERVAL '1 day', 10000, 8, 10, 51),
('RES-003', CURRENT_TIMESTAMP, 20000, 9, 2, 56);

-- ==============================================
-- 8. BILLETS DE TEST
-- ==============================================
INSERT INTO billet (qr_code, statut, date_emission, reservation_id) VALUES
('BILLET-RES001-QR-ABC123', 'UTILISE', CURRENT_TIMESTAMP - INTERVAL '2 days', 1),
('BILLET-RES002-QR-DEF456', 'VALIDE', CURRENT_TIMESTAMP - INTERVAL '1 day', 2),
('BILLET-RES003-QR-GHI789', 'VALIDE', CURRENT_TIMESTAMP, 3);

-- ==============================================
-- 9. TRANSACTIONS DE TEST
-- ==============================================
INSERT INTO transaction (reference, montant, moyen_paiement, statut, date_transaction, est_simule, reservation_id) VALUES
('TXN-001', 15000, 'WAVE', 'EFFECTUEE', CURRENT_TIMESTAMP - INTERVAL '2 days', TRUE, 1),
('TXN-002', 10000, 'ORANGE_MONEY', 'EFFECTUEE', CURRENT_TIMESTAMP - INTERVAL '1 day', TRUE, 2),
('TXN-003', 20000, 'WAVE', 'EFFECTUEE', CURRENT_TIMESTAMP, TRUE, 3);

-- ==============================================
-- 10. POSITION BUS SIMULÉES (pour le trajet en cours #10)
-- ==============================================
INSERT INTO position_bus (latitude, longitude, timestamp, est_simule, trajet_id) VALUES
(14.6937, -17.4441, CURRENT_TIMESTAMP - INTERVAL '2 hours', TRUE, 10),
(14.7645, -17.3993, CURRENT_TIMESTAMP - INTERVAL '1 hour 30 minutes', TRUE, 10),
(14.8000, -17.0000, CURRENT_TIMESTAMP - INTERVAL '1 hour', TRUE, 10),
(14.9000, -16.7000, CURRENT_TIMESTAMP - INTERVAL '30 minutes', TRUE, 10),
(14.9500, -16.5000, CURRENT_TIMESTAMP, TRUE, 10);

-- ==============================================
-- FIN DU SCRIPT
-- ==============================================
