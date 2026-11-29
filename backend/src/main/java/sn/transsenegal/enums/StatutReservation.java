package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les états d'une réservation (colonne statut de la table reservations, en texte).
 * Cycle de vie : EN_ATTENTE (place bloquée 10 min) → CONFIRMEE (payée)
 *                                                  → ANNULEE (abandon)
 *                                                  → EXPIREE (délai dépassé)
 * Seule une réservation CONFIRMEE "vend" la place : l'index unique partiel
 * (trajet_id, place_id) WHERE statut = 'CONFIRMEE' empêche de vendre 2 fois le même siège.
 * QUI L'UTILISE : l'entité Reservation, ReservationService, PaiementService,
 * TrajetService, ReservationRepository (requêtes), contrôleurs compagnie et public.
 */
public enum StatutReservation {
    // Réservation provisoire : le passager a choisi un siège, il a 10 minutes pour payer.
    // Pendant ce temps la place est bloquée pour les autres (date_expiration remplie).
    EN_ATTENTE,
    // Paiement réussi : la place est vendue, un billet est généré, date_expiration repasse à NULL.
    CONFIRMEE,
    // Le passager a abandonné (ou l'administrateur a nettoyé les réservations jamais payées).
    // La place est libérée.
    ANNULEE,
    // Les 10 minutes sont passées sans paiement. Une tâche automatique
    // (toutes les 30 secondes) met ce statut et libère la place.
    EXPIREE
}