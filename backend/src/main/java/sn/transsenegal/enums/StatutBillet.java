package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les états possibles d'un billet (colonne statut de la table billets, en texte).
 * Cycle de vie normal : VALIDE (après paiement) → UTILISE (scanné à l'embarquement)
 * ou VALIDE → EXPIRE (le trajet est terminé sans que le billet soit scanné).
 * QUI L'UTILISE : l'entité Billet, BilletService (création), ControleService (scan),
 * TrajetDisponibiliteService (fin de trajet) et AdminService (statistiques).
 */
public enum StatutBillet {
    // Ancien statut, gardé pour les billets créés avant la migration.
    // Il est traité exactement comme VALIDE (au scan et en fin de trajet).
    CONFIRME,
    // Billet payé et utilisable. C'est le statut donné à la création du billet.
    VALIDE,
    // Billet déjà scanné par la compagnie : le passager est monté dans le bus.
    // Un 2e scan sera refusé (résultat DEJA_UTILISE).
    UTILISE,
    // Le trajet est terminé et le billet n'a jamais été scanné : il ne vaut plus rien.
    EXPIRE,
    // Billet annulé : refusé au scan. Le code actuel ne met jamais ce statut
    // lui-même, il le lit seulement (scan et compteur du tableau de bord admin).
    ANNULE
}
