package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les 4 types de comptes de l'application. Le rôle est rangé en texte
 * dans la colonne role de la table utilisateurs (ex. "PASSAGER").
 * Il est aussi mis dans le jeton JWT à la connexion : SecurityConfig s'en sert
 * pour décider qui a le droit d'ouvrir quelle adresse (ex. /api/admin/** = ADMINISTRATEUR).
 * QUI L'UTILISE : l'entité Utilisateur, AuthService (inscription/connexion),
 * JwtUtils, CustomUserDetailsService et SecurityConfig.
 */
public enum Role {
    // Voyageur : cherche un trajet, réserve une place, paie, reçoit son billet.
    PASSAGER,
    // Compagnie de transport : gère ses véhicules, ses trajets, scanne les billets.
    COMPAGNIE,
    // Conducteur du bus : démarre le trajet et envoie sa position GPS.
    CHAUFFEUR,
    // Administrateur de la plateforme : voit tout, gère les gares et les comptes.
    ADMINISTRATEUR
}
