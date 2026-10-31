-- Migration pour ajouter CONFIRME à l'énumération statut_billet
-- Exécuter ce script sur la base de données PostgreSQL existante

-- Supprimer l'ancien type (nécessite de supprimer d'abord les contraintes)
ALTER TABLE billet ALTER COLUMN statut DROP DEFAULT;
ALTER TABLE billet ALTER COLUMN statut TYPE VARCHAR(20) USING statut::text;

-- Créer le nouveau type avec CONFIRME
DROP TYPE IF EXISTS statut_billet CASCADE;
CREATE TYPE statut_billet AS ENUM ('CONFIRME', 'VALIDE', 'UTILISE', 'EXPIRE', 'ANNULE');

-- Reconvertir la colonne
ALTER TABLE billet ALTER COLUMN statut TYPE statut_billet USING statut::statut_billet;
ALTER TABLE billet ALTER COLUMN statut SET DEFAULT 'VALIDE';

-- Mettre à jour les billets existants : ceux qui étaient VALIDE restent VALIDE
-- Si vous voulez marquer certains billets comme CONFIRME, vous pouvez le faire ici
UPDATE billet SET statut = 'VALIDE' WHERE statut = 'VALIDE';
