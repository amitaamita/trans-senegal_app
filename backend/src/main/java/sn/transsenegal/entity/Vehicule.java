package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.TypeVehicule;

import java.util.ArrayList;
import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un véhicule (bus, minibus...) d'une compagnie, identifié par son immatriculation.
 * Table SQL créée : « vehicules ». Chaque véhicule a ses places (table places).
 * QUI L'UTILISE : VehiculeService / VehiculeController, CompagnieEspaceController,
 * Trajet (colonne vehicule_id : quel bus fait le trajet).
 */
// Contrainte UNIQUE sur immatriculation : deux véhicules ne peuvent pas avoir la même plaque.
@Entity
@Table(name = "vehicules", uniqueConstraints = {
    @UniqueConstraint(columnNames = "immatriculation")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Vehicule {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String immatriculation;

    @Column(nullable = false, length = 50)
    private String marque;

    @Column(nullable = false, length = 50)
    private String modele;

    @Column(name = "nb_places", nullable = false)
    private Integer nbPlaces;

    // Type de véhicule stocké en texte (@Enumerated STRING). Obligatoire.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TypeVehicule type;

    // Année de mise en service : facultative (peut être NULL).
    @Column
    private Integer annee;

    // CLÉ ÉTRANGÈRE compagnie_id → compagnies.id. PLUSIEURS véhicules pour UNE compagnie.
    // Peut être NULL : VehiculeService accepte un véhicule créé sans compagnieId.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id")
    private Compagnie compagnie;

    // Côté « liste » : les sièges du véhicule (la colonne est places.vehicule_id).
    // cascade = ALL : enregistrer ou supprimer le véhicule fait pareil pour ses places.
    // orphanRemoval = true : une place retirée de cette liste est supprimée de la base.
    // @JsonIgnore : la liste n'est pas envoyée au navigateur avec le véhicule.
    @JsonIgnore
    @OneToMany(mappedBy = "vehicule", fetch = FetchType.LAZY, cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Place> places = new ArrayList<>();
}