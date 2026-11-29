package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un point de passage de l'itinéraire d'un trajet (ex. point n°2 : Thiès),
 * avec sa position GPS et son ordre dans le parcours.
 * Table SQL créée : « points_trajet ».
 * QUI L'UTILISE : seulement Trajet (liste « points »). Aucun service ne remplit encore
 * cette table : elle est prévue pour une évolution (tracé de l'itinéraire sur la carte).
 */
@Entity
@Table(name = "points_trajet")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PointTrajet {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Position du point dans le parcours : 1 = premier point, 2 = deuxième...
    @Column(nullable = false)
    private Integer ordre;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    @Column(name = "nom_point", length = 200)
    private String nomPoint;

    // CLÉ ÉTRANGÈRE trajet_id (obligatoire) → trajets.id. PLUSIEURS points pour UN trajet.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trajet_id", nullable = false)
    private Trajet trajet;
}