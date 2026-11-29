package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les états d'un paiement (colonne statut de la table transactions, en texte).
 * Le paiement Wave / Orange Money est SIMULÉ dans ce projet (pas de vraie banque) :
 * PaiementService crée la transaction directement en EFFECTUEE.
 * QUI L'UTILISE : l'entité Transaction, PaiementService, ReservationService,
 * AdminService (revenus) et CompagnieEspaceController.
 */
public enum StatutTransaction {
    // Valeur par défaut dans l'entité Transaction, avant de connaître le résultat.
    EN_ATTENTE,
    // Paiement réussi : on additionne ces montants pour calculer les revenus.
    EFFECTUEE,
    // Paiement refusé. Prévu dans le code, mais la simulation réussit toujours (100 %).
    ECHOUEE,
    // Paiement annulé. Valeur prévue pour plus tard, pas encore utilisée par le code.
    ANNULEE
}