-- Création de la table activites pour le journal des événements
CREATE TABLE IF NOT EXISTS activites (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    message VARCHAR(500) NOT NULL,
    date_creation TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    utilisateur_email VARCHAR(255),
    utilisateur_nom VARCHAR(255)
);

-- Index pour optimiser les requêtes de récupération des activités récentes
CREATE INDEX idx_activites_date_creation ON activites(date_creation DESC);

-- Commentaire sur la table
COMMENT ON TABLE activites IS 'Table de journalisation des activités du système Trans Sénégal';
COMMENT ON COLUMN activites.type IS 'Type d''activité (INSCRIPTION, CONNEXION, RESERVATION, etc.)';
COMMENT ON COLUMN activites.message IS 'Message décrivant l''activité';
COMMENT ON COLUMN activites.date_creation IS 'Date et heure de l''activité';
COMMENT ON COLUMN activites.utilisateur_email IS 'Email de l''utilisateur concerné (optionnel)';
COMMENT ON COLUMN activites.utilisateur_nom IS 'Nom complet de l''utilisateur concerné (optionnel)';
