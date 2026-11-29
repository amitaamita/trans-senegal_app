package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Préférence d'affichage d'un passager (thème clair ou sombre),
 * rangée en texte dans la colonne theme de la table passagers.
 * QUI L'UTILISE : l'entité Passager (valeur par défaut CLAIR).
 */
public enum Theme {
    // Fond clair : valeur par défaut d'un nouveau passager.
    CLAIR,
    // Fond sombre.
    SOMBRE
}