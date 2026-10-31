-- Script de nettoyage pour corriger les billets avec le statut CONFIRME
-- Exécuter ce script sur la base de données PostgreSQL existante

-- Mettre à jour tous les billets avec le statut CONFIRME pour les remplacer par VALIDE
UPDATE billet SET statut = 'VALIDE' WHERE statut = 'CONFIRME';

-- Vérifier qu'il n'y a plus de billets avec le statut CONFIRME
SELECT COUNT(*) as billets_confirme_restants FROM billet WHERE statut = 'CONFIRME';

-- Afficher les statuts actuels des billets
SELECT statut, COUNT(*) as nombre FROM billet GROUP BY statut;
