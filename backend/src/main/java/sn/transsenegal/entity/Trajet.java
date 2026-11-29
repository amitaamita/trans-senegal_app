package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutTrajet;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un trajet : un départ en bus d'une gare vers une autre, à une date et un prix donnés.
 * Exemple : le trajet DK-SL-001 pointe vers la gare 1 (Dakar) et la gare 2 (Saint-Louis).
 * Table SQL créée : « trajets ». C'est la table centrale : elle relie gares, compagnie,
 * véhicule et chauffeur, et les réservations pointent vers elle.
 * QUI L'UTILISE : TrajetService, TrajetController, TrajetPublicController (recherche),
 * CompagnieEspaceController, ReservationService, PositionService (suivi GPS).
 */
// Contrainte UNIQUE sur la colonne code : deux trajets ne peuvent pas avoir le même code.
@Entity
@Table(name = "trajets", uniqueConstraints = {
    @UniqueConstraint(columnNames = "code")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Trajet {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Code lisible du trajet (ex. DK-SL-001). Obligatoire et UNIQUE.
    // S'il n'est pas fourni, il est généré automatiquement (voir generateCode() plus bas).
    @Column(nullable = false, unique = true, length = 20)
    private String code;

    // CLÉ ÉTRANGÈRE : colonne gare_depart_id = id d'une ligne de la table gares.
    // @ManyToOne = PLUSIEURS trajets peuvent partir d'UNE même gare.
    // nullable = false : un trajet a forcément une gare de départ.
    // LAZY : la gare n'est chargée que si on appelle getGareDepart().
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "gare_depart_id", nullable = false)
    private Gare gareDepart;

    // 2e clé étrangère vers la MÊME table gares : colonne gare_arrivee_id (obligatoire).
    // Deux colonnes différentes permettent de distinguer le départ et l'arrivée.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "gare_arrivee_id", nullable = false)
    private Gare gareArrivee;

    // Date ET heure du départ (ex. 2026-12-01 08:30).
    @Column(name = "date_depart", nullable = false)
    private LocalDateTime dateDepart;

    // Heure seule (08:30). Elle est toujours recopiée depuis dateDepart
    // (voir setDateDepart et generateCode), pour que les deux restent cohérentes.
    @Column(name = "heure_depart", nullable = false)
    private LocalTime heureDepart;

    // Prix du billet en FCFA. BigDecimal + precision 10, scale 2 = colonne numeric(10,2) :
    // nombre exact (pas d'erreur d'arrondi comme avec un double), 2 chiffres après la virgule.
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal prix;

    // Statut stocké en texte ("PLANIFIE", "EN_COURS"...). Un nouveau trajet commence à PLANIFIE.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatutTrajet statut = StatutTrajet.PLANIFIE;

    // Durée prévue du voyage. Facultative (peut être NULL).
    @Column(name = "duree_estimee")
    private Integer dureeEstimee;

    // Nombre total de places du trajet. Obligatoire.
    @Column(name = "nb_places_total", nullable = false)
    private Integer nbPlacesTotal;

    // CLÉ ÉTRANGÈRE compagnie_id (obligatoire) : la compagnie qui organise le trajet.
    // PLUSIEURS trajets pour UNE compagnie.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id", nullable = false)
    private Compagnie compagnie;

    // CLÉ ÉTRANGÈRE chauffeur_id, qui PEUT ÊTRE NULL (pas de nullable = false) :
    // on peut créer le trajet d'abord et affecter un chauffeur plus tard.
    // Le code met aussi chauffeur à null quand on retire le chauffeur d'un trajet.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chauffeur_id")
    private Chauffeur chauffeur;

    // CLÉ ÉTRANGÈRE vehicule_id (obligatoire) : le bus utilisé. Un même bus sert à plusieurs trajets.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicule_id", nullable = false)
    private Vehicule vehicule;

    // Côté « liste » : les réservations de ce trajet. Pas de colonne ici,
    // la vraie colonne est reservations.trajet_id (mappedBy = "trajet").
    // cascade = ALL : les opérations faites sur le trajet (enregistrer, supprimer...)
    // sont répétées sur ses réservations. Supprimer le trajet supprime donc ses réservations.
    // @JsonIgnore : liste non envoyée au navigateur.
    @JsonIgnore
    @OneToMany(mappedBy = "trajet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private List<Reservation> reservations = new ArrayList<>();

    // Historique des positions GPS du bus pendant ce trajet (colonne positions_bus.trajet_id).
    @JsonIgnore
    @OneToMany(mappedBy = "trajet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private List<PositionBus> positions = new ArrayList<>();

    // Points de passage de l'itinéraire (colonne points_trajet.trajet_id).
    @JsonIgnore
    @OneToMany(mappedBy = "trajet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private List<PointTrajet> points = new ArrayList<>();

    // @PrePersist : exécuté juste AVANT le premier enregistrement (INSERT).
    // @PreUpdate : exécuté juste AVANT chaque modification (UPDATE).
    // 1) Si le code est vide, on en fabrique un : "TRAJ-" + les 6 derniers chiffres de l'heure
    //    actuelle en millisecondes (ex. TRAJ-482913).
    // 2) On recopie l'heure de dateDepart dans heureDepart.
    @PrePersist
    @PreUpdate
    private void generateCode() {
        if (this.code == null || this.code.isBlank()) {
            this.code = "TRAJ-" + System.currentTimeMillis() % 1000000;
        }
        if (this.dateDepart != null) {
            this.heureDepart = this.dateDepart.toLocalTime();
        }
    }

    // Setter écrit à la main : changer la date de départ met aussi à jour l'heure de départ.
    public void setDateDepart(LocalDateTime dateDepart) {
        this.dateDepart = dateDepart;
        if (dateDepart != null) {
            this.heureDepart = dateDepart.toLocalTime();
        }
    }

    // Getter écrit à la main : l'heure renvoyée est toujours celle de dateDepart si elle existe.
    public LocalTime getHeureDepart() {
        if (this.dateDepart != null) {
            return this.dateDepart.toLocalTime();
        }
        return this.heureDepart;
    }
}