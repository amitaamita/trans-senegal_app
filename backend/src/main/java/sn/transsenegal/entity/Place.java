package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutPlace;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un siège d'un véhicule (ex. siège 12 du bus DK-1234-AB, rangée 3, côté fenêtre).
 * Les places appartiennent au BUS, pas au trajet : le même bus (donc les mêmes places)
 * sert à plusieurs trajets.
 * Table SQL créée : « places ».
 * QUI L'UTILISE : ReservationService (le passager choisit une place), TrajetService (plan des sièges),
 * PaiementService ; les places d'un bus sont créées par CompagnieEspaceController, TrajetService
 * et DataInitializer (données de démo).
 */
// Contrainte UNIQUE COMPOSITE sur (vehicule_id, numero) : dans un même bus,
// deux sièges ne peuvent pas avoir le même numéro. Mais deux bus différents ont chacun un siège "12".
@Entity
@Table(name = "places", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"vehicule_id", "numero"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Place {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Numéro affiché du siège, ex. "12". Rangée et colonne servent à dessiner le plan du bus.
    @Column(nullable = false, length = 10)
    private String numero;

    @Column(nullable = false)
    private Integer rangee;

    @Column(nullable = false)
    private Integer colonne;

    @Column(name = "est_cote_fenetre", nullable = false)
    private Boolean estCoteFenetre = false;

    // Statut stocké en texte : LIBRE, RESERVEE ou OCCUPEE.
    // ATTENTION : comme la place sert à plusieurs trajets, ce statut stocké ne suffit pas.
    // Pour afficher le plan d'UN trajet, TrajetService recalcule le statut à partir des
    // réservations de CE trajet (CONFIRMEE → OCCUPEE, EN_ATTENTE non expirée → RESERVEE).
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private StatutPlace statut = StatutPlace.LIBRE;

    // CLÉ ÉTRANGÈRE vehicule_id (obligatoire) → vehicules.id.
    // PLUSIEURS places pour UN véhicule.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicule_id", nullable = false)
    private Vehicule vehicule;
}