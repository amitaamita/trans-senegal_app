package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit une position GPS du bus à un instant donné (latitude, longitude, heure).
 * Le chauffeur envoie sa position pendant le trajet ; chaque position est gardée en base
 * (historique) puis diffusée en temps réel aux passagers par WebSocket.
 * Table SQL créée : « positions_bus ».
 * QUI L'UTILISE : PositionService (enregistre et diffuse), PositionController (POST /api/position).
 */
@Entity
@Table(name = "positions_bus")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PositionBus {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    // Heure à laquelle la position a été reçue par le serveur.
    @Column(nullable = false)
    private LocalDateTime timestamp;

    // true = position simulée. PositionService le met toujours à true.
    @Column(name = "est_simule", nullable = false)
    private Boolean estSimule = false;

    // CLÉ ÉTRANGÈRE trajet_id → trajets.id. PLUSIEURS positions pour UN trajet.
    // Pas de nullable = false, donc la colonne peut être NULL en base,
    // mais PositionService renseigne toujours le trajet.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trajet_id")
    private Trajet trajet;
}