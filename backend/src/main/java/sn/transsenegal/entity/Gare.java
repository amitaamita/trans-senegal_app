package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import com.fasterxml.jackson.annotation.JsonIgnore;

import java.util.ArrayList;
import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit une gare routière (ex. la Gare de Dakar a l'id 1, la Gare de Saint-Louis l'id 2).
 * Table SQL créée : « gares ». Chaque trajet part d'une gare et arrive à une autre.
 * Les coordonnées GPS servent à placer la gare sur la carte.
 * QUI L'UTILISE : GareService / GareController (gérées par l'administrateur), Trajet (colonnes
 * gare_depart_id et gare_arrivee_id), la recherche de trajets du passager.
 */
// Contrainte UNIQUE COMPOSITE sur (nom, ville) : c'est le COUPLE qui doit être unique.
// On peut avoir « Gare routière » à Dakar et « Gare routière » à Thiès,
// mais pas deux fois « Gare routière » à Dakar.
@Entity
@Table(name = "gares", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"nom", "ville"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Gare {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nom;

    @Column(nullable = false, length = 100)
    private String ville;

    // Adresse, latitude, longitude : facultatives (colonnes pouvant être NULL).
    @Column(length = 300)
    private String adresse;

    @Column
    private Double latitude;

    @Column
    private Double longitude;

    // @OneToMany = côté « liste » de la relation : UNE gare, PLUSIEURS trajets qui en partent.
    // mappedBy = "gareDepart" : la vraie colonne est dans la table trajets (gare_depart_id).
    // Il n'y a donc AUCUNE colonne pour cette liste dans la table gares.
    // Exemple : le trajet DK-SL-001 a gare_depart_id = 1 → il apparaît dans la liste de la gare 1.
    // @JsonIgnore : la liste n'est pas envoyée au navigateur (sinon gare → trajets → gare → ... sans fin).
    // LAZY : la liste n'est lue en base que si le code la demande.
    @JsonIgnore
    @OneToMany(mappedBy = "gareDepart", fetch = FetchType.LAZY)
    private List<Trajet> trajetsDepart = new ArrayList<>();

    // Même principe pour les trajets qui ARRIVENT à cette gare (colonne trajets.gare_arrivee_id).
    @JsonIgnore
    @OneToMany(mappedBy = "gareArrivee", fetch = FetchType.LAZY)
    private List<Trajet> trajetsArrivee = new ArrayList<>();
}