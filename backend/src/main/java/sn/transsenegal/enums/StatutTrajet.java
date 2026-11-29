package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les états d'un trajet (colonne statut de la table trajets, en texte).
 * Cycle de vie : PLANIFIE → EN_COURS (à l'heure de départ) → TERMINE (arrivée).
 * Les changements sont faits automatiquement par TrajetDisponibiliteService
 * d'après la date de départ et la durée estimée, ou à la main (chauffeur, compagnie, admin).
 * QUI L'UTILISE : l'entité Trajet, TrajetDisponibiliteService, ReservationService,
 * PositionService, TrajetService et les contrôleurs de trajets.
 */
public enum StatutTrajet {
    // Trajet prévu, pas encore parti. Statut par défaut à la création.
    // C'est le seul statut où un passager peut encore réserver.
    PLANIFIE,
    // Le bus roule : l'heure de départ est passée ou le chauffeur a démarré le trajet.
    // Seul un trajet EN_COURS accepte les positions GPS du chauffeur.
    EN_COURS,
    // Trajet fini (départ + durée estimée dépassés, ou clôturé à la main).
    // Les billets jamais scannés de ce trajet passent alors à EXPIRE.
    TERMINE
}
