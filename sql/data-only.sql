-- ==============================================
-- TRANS SÉNÉGAL - Données initiales uniquement
-- À exécuter APRÈS le premier démarrage de l'application
-- (JPA crée les tables via ddl-auto: update)
-- ==============================================

-- 1. Gares du Sénégal
INSERT INTO gares (nom, ville, adresse, latitude, longitude) VALUES
('Gare de Dakar', 'Dakar', 'Avenue de la Liberté, Dakar', 14.6937, -17.4441),
('Gare de Pikine', 'Pikine', 'Route de Rufisque, Pikine', 14.7645, -17.3993),
('Gare de Thiès', 'Thiès', 'Avenue Président Lamine Guèye, Thiès', 14.7936, -16.9509),
('Gare de Saint-Louis', 'Saint-Louis', 'Avenue Jean Mermoz, Saint-Louis', 16.0366, -16.4833),
('Gare de Ziguinchor', 'Ziguinchor', 'Route de Nyassia, Ziguinchor', 12.5817, -16.2305),
('Gare de Kaolack', 'Kaolack', 'Avenue de la République, Kaolack', 14.1815, -16.0742),
('Gare de Touba', 'Touba', 'Route de Diourbel, Touba', 14.8533, -15.8897),
('Gare de Diourbel', 'Diourbel', 'Avenue Habib Bourguiba, Diourbel', 14.6565, -16.2356),
('Gare de Louga', 'Louga', 'Route de Saint-Louis, Louga', 15.6171, -16.2226),
('Gare de Fatick', 'Fatick', 'Avenue de l''Indépendance, Fatick', 14.3286, -16.4089)
ON CONFLICT DO NOTHING;

-- 2. Administrateur (mot de passe: Admin@123)
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype)
VALUES ('Admin', 'Système', 'admin@transsenegal.sn', '+221770000001',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'ADMINISTRATEUR', TRUE, CURRENT_TIMESTAMP, 'Administrateur')
ON CONFLICT (email) DO NOTHING;
INSERT INTO administrateurs (id, niveau_acces) 
SELECT id, 'SUPER' FROM utilisateurs WHERE email = 'admin@transsenegal.sn' AND role = 'ADMINISTRATEUR'
ON CONFLICT DO NOTHING;

-- 3. Compagnie: Dakar Dem Dikk
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype)
VALUES ('Ndiaye', 'Moussa', 'dakar-demdikk@transsenegal.sn', '+221770000010',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'COMPAGNIE', TRUE, CURRENT_TIMESTAMP, 'Compagnie')
ON CONFLICT (email) DO NOTHING;
INSERT INTO compagnies (id, nom_compagnie, numero_agrement, description)
SELECT id, 'Dakar Dem Dikk', 'AGR-DDD-2024', 'Compagnie de transport interurbain au Sénégal'
FROM utilisateurs WHERE email = 'dakar-demdikk@transsenegal.sn' AND role = 'COMPAGNIE'
ON CONFLICT DO NOTHING;

-- 4. Compagnie: Meyru Express
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype)
VALUES ('Sow', 'Aminata', 'meyru-express@transsenegal.sn', '+221770000011',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'COMPAGNIE', TRUE, CURRENT_TIMESTAMP, 'Compagnie')
ON CONFLICT (email) DO NOTHING;
INSERT INTO compagnies (id, nom_compagnie, numero_agrement, description)
SELECT id, 'Meyru Express', 'AGR-ME-2024', 'Service de transport rapide et confortable'
FROM utilisateurs WHERE email = 'meyru-express@transsenegal.sn' AND role = 'COMPAGNIE'
ON CONFLICT DO NOTHING;

-- 5. Chauffeurs
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype) VALUES
('Diop', 'Ibrahima', 'ibrahima.diop@transsenegal.sn', '+221770000020',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE, CURRENT_TIMESTAMP, 'Chauffeur'),
('Fall', 'Omar', 'omar.fall@transsenegal.sn', '+221770000021',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE, CURRENT_TIMESTAMP, 'Chauffeur'),
('Ba', 'Mamadou', 'mamadou.ba@transsenegal.sn', '+221770000022',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', TRUE, CURRENT_TIMESTAMP, 'Chauffeur'),
('Sy', 'Abdoulaye', 'abdoulaye.sy@transsenegal.sn', '+221770000023',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'CHAUFFEUR', FALSE, CURRENT_TIMESTAMP, 'Chauffeur')
ON CONFLICT (email) DO NOTHING;

INSERT INTO chauffeurs (id, numero_permis, date_expiration_permis, disponible, compagnie_id)
SELECT u.id, 'PERM-2024-' || ROW_NUMBER() OVER (), 
       (CURRENT_DATE + INTERVAL '2 years' * (ROW_NUMBER() OVER ()))::date,
       CASE WHEN ROW_NUMBER() OVER () <= 3 THEN TRUE ELSE FALSE END,
       c.id
FROM utilisateurs u 
CROSS JOIN compagnies c 
WHERE u.role = 'CHAUFFEUR' AND u.email LIKE 'ibrahima%'
ON CONFLICT DO NOTHING;

-- 6. Passagers de test
INSERT INTO utilisateurs (nom, prenom, email, telephone, mot_de_passe, role, actif, date_creation, dtype) VALUES
('Diop', 'Ndeye Anta', 'anta.diop@email.sn', '+221778901234',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'PASSAGER', TRUE, CURRENT_TIMESTAMP, 'Passager'),
('Sarr', 'Fatou', 'fatou.sarr@email.sn', '+221778905678',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'PASSAGER', TRUE, CURRENT_TIMESTAMP, 'Passager'),
('Kane', 'Moussa', 'moussa.kane@email.sn', '+221778901111',
 '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
 'PASSAGER', TRUE, CURRENT_TIMESTAMP, 'Passager')
ON CONFLICT (email) DO NOTHING;

INSERT INTO passagers (id, langue_preferee, theme)
SELECT id, 'fr', 'CLAIR' FROM utilisateurs WHERE email = 'anta.diop@email.sn'
ON CONFLICT DO NOTHING;
INSERT INTO passagers (id, langue_preferee, theme)
SELECT id, 'fr', 'SOMBRE' FROM utilisateurs WHERE email = 'fatou.sarr@email.sn'
ON CONFLICT DO NOTHING;
INSERT INTO passagers (id, langue_preferee, theme)
SELECT id, 'wolof', 'CLAIR' FROM utilisateurs WHERE email = 'moussa.kane@email.sn'
ON CONFLICT DO NOTHING;

-- 7. Véhicules
INSERT INTO vehicules (immatriculation, marque, modele, nb_places, type, annee, compagnie_id) VALUES
('DK-1234-A', 'Mercedes-Benz', 'Sprinter 516', 50, 'BUS', 2022, (SELECT id FROM compagnies WHERE nom_compagnie = 'Dakar Dem Dikk' LIMIT 1)),
('DK-5678-B', 'Mercedes-Benz', 'Tourismo', 50, 'BUS', 2023, (SELECT id FROM compagnies WHERE nom_compagnie = 'Dakar Dem Dikk' LIMIT 1)),
('DK-9012-C', 'Toyota', 'Coaster', 30, 'MINIBUS', 2021, (SELECT id FROM compagnies WHERE nom_compagnie = 'Dakar Dem Dikk' LIMIT 1)),
('DK-3456-D', 'Hyundai', 'Universe', 45, 'BUS', 2023, (SELECT id FROM compagnies WHERE nom_compagnie = 'Meyru Express' LIMIT 1)),
('DK-7890-E', 'Isuzu', 'LT134', 35, 'MINIBUS', 2022, (SELECT id FROM compagnies WHERE nom_compagnie = 'Meyru Express' LIMIT 1))
ON CONFLICT DO NOTHING;

-- 8. Places pour chaque véhicule (générées en batch)
DO $$ 
DECLARE 
    v_vehicule_id INTEGER;
    v_nb_places INTEGER;
BEGIN
    FOR v_vehicule_id, v_nb_places IN SELECT id, nb_places FROM vehicules LOOP
        FOR i IN 1..v_nb_places LOOP
            INSERT INTO places (numero, rangee, colonne, est_cote_fenetre, statut, vehicule_id)
            VALUES (i::TEXT, CEIL(i / 5.0)::INT, ((i - 1) % 5) + 1,
                    (((i - 1) % 5) + 1 IN (1, 5)), 'LIBRE', v_vehicule_id)
            ON CONFLICT DO NOTHING;
        END LOOP;
    END LOOP;
END $$;
