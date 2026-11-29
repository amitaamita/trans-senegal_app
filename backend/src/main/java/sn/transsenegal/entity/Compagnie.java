package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit une compagnie de transport (ex. une société de bus Dakar ↔ Saint-Louis).
 * C'est aussi un compte utilisateur : la compagnie se connecte à son espace pour gérer
 * ses véhicules, ses chauffeurs, ses trajets et scanner les billets.
 * Table SQL créée : « compagnies » ; compagnies.id = utilisateurs.id (héritage JOINED).
 * QUI L'UTILISE : Trajet, Vehicule, Chauffeur et ControleBillet (ils ont tous une colonne compagnie_id),
 * CompagnieEspaceController, AdminController.
 */
@Entity
@Table(name = "compagnies")
@Getter
@Setter
@AllArgsConstructor
public class Compagnie extends Utilisateur {

    // Nom commercial : obligatoire (NOT NULL) et UNIQUE (deux compagnies ne peuvent pas porter le même nom).
    @Column(name = "nom_compagnie", nullable = false, unique = true, length = 150)
    private String nomCompagnie;

    // Numéro d'agrément : UNIQUE mais facultatif (peut être NULL).
    // En PostgreSQL, plusieurs lignes peuvent avoir NULL dans une colonne UNIQUE :
    // seules les valeurs remplies doivent être différentes.
    @Column(name = "numero_agrement", unique = true, length = 50)
    private String numeroAgrement;

    // Logo et description : facultatifs (colonnes pouvant être NULL).
    @Column(length = 500)
    private String logo;

    @Column(length = 1000)
    private String description;

    // Constructeur : toute nouvelle Compagnie reçoit automatiquement le rôle COMPAGNIE.
    public Compagnie() {
        super();
        setRole(sn.transsenegal.enums.Role.COMPAGNIE);
    }
}