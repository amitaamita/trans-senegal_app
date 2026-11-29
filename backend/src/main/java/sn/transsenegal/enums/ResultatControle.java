package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Résultat d'un scan de billet par l'agent de la compagnie au moment de l'embarquement.
 * Un scan fait par la compagnie du trajet crée une ligne dans la table controle_billets
 * avec l'un de ces résultats.
 * Cela garde un historique : on sait qui a scanné quoi, quand, et avec quel résultat.
 * QUI L'UTILISE : l'entité ControleBillet et ControleService (méthode de scan).
 */
public enum ResultatControle {
    // Le billet était VALIDE (ou CONFIRME, ancien statut) : le passager peut monter.
    // Au même moment, le billet passe au statut UTILISE.
    VALIDE,
    // Le billet est refusé : il est EXPIRE ou ANNULE.
    // Aussi renvoyé (sans enregistrer de contrôle) quand le billet concerne
    // un trajet d'une autre compagnie : seule la compagnie du trajet peut le valider.
    INVALIDE,
    // Le billet a déjà été scanné une première fois (statut UTILISE) :
    // on refuse pour empêcher deux personnes de voyager avec le même billet.
    DEJA_UTILISE
}