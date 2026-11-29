package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les états d'un siège (colonne statut de la table places, en texte).
 * Attention : une place appartient à un VÉHICULE, pas à un trajet. Ce statut est
 * donc un simple indicateur. Pour savoir si un siège est libre sur UN trajet précis,
 * TrajetService recalcule l'état à partir des réservations de ce trajet.
 * QUI L'UTILISE : l'entité Place, ReservationService, PaiementService, TrajetService.
 */
public enum StatutPlace {
    // Siège disponible. Statut de départ, et statut remis quand une réservation
    // est annulée ou expirée (si aucune autre réservation active ne le bloque).
    LIBRE,
    // Siège bloqué par une réservation EN_ATTENTE (10 minutes pour payer).
    RESERVEE,
    // Siège vendu : la réservation est payée (CONFIRMEE).
    OCCUPEE
}
