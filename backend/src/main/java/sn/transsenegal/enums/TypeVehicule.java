package sn.transsenegal.enums;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les catégories de véhicules qu'une compagnie peut enregistrer.
 * Rangé en texte dans la colonne type de la table vehicules.
 * QUI L'UTILISE : l'entité Vehicule, VehiculeService, CompagnieEspaceController
 * (ajout/modification d'un véhicule), DataInitializer (données de démo).
 */
public enum TypeVehicule {
    // Grand bus.
    BUS,
    // Petit bus (moins de places).
    MINIBUS,
    // Autocar.
    CAR
}