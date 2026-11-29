package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Liste fermée des moyens de paiement mobile acceptés : Wave et Orange Money.
 * Un "enum" = une liste de valeurs fixes. On ne peut pas taper autre chose
 * (pas de faute de frappe possible comme "wave " ou "Orange").
 * En base, la valeur est rangée en texte ("WAVE") dans la table transactions
 * grâce à @Enumerated(EnumType.STRING) côté entité Transaction.
 * QUI L'UTILISE : l'entité Transaction, PaiementService (simulerPaiement),
 * PaiementController et CompagnieEspaceController (statistiques par moyen).
 */
public enum MoyenPaiement {
    // Paiement par l'application Wave.
    WAVE,
    // Paiement par Orange Money.
    ORANGE_MONEY
}