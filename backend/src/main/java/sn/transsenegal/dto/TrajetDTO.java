package sn.transsenegal.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.StatutTrajet;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données du formulaire de création / modification d'un trajet par l'admin.
 * C'est un DTO : les liens vers les autres tables sont envoyés sous forme d'ids
 * (gareDepartId, vehiculeId...). Le contrôleur va chercher chaque objet en base
 * avec cet id, puis remplit l'entité Trajet. Exemple : le trajet DK-SL-001
 * avec gareDepartId = 1 (Gare de Dakar) et gareArriveeId = 2 (Gare de Saint-Louis).
 * @NotNull : valeur obligatoire. @Positive : nombre strictement plus grand que 0.
 * Ces règles sont vérifiées par @Valid dans le contrôleur (erreur 400 sinon).
 * QUI L'UTILISE : TrajetAdminController (POST et PUT /api/admin/trajets).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class TrajetDTO {

    private Long id;

    // Pas lu à la création : l'entité Trajet fabrique elle-même un code
    // ("TRAJ-...") juste avant l'enregistrement s'il est vide (@PrePersist).
    private String code;

    // Ids de deux lignes de la table gares (deviendront gare_depart_id et gare_arrivee_id).
    @NotNull(message = "La gare de départ est obligatoire")
    private Long gareDepartId;

    @NotNull(message = "La gare d'arrivée est obligatoire")
    private Long gareArriveeId;

    // Date ET heure de départ (ex. 2026-12-01T08:00).
    @NotNull(message = "La date de départ est obligatoire")
    private LocalDateTime dateDepart;

    // Facultatif : de toute façon, l'entité Trajet recalcule l'heure à partir de dateDepart.

   private LocalTime heureDepart;
   
    // BigDecimal plutôt que double : calcul exact pour de l'argent (en FCFA).
    @NotNull(message = "Le prix est obligatoire")
    private BigDecimal prix;

    // PLANIFIE si rien n'est envoyé.
    private StatutTrajet statut = StatutTrajet.PLANIFIE;

    // Durée du voyage en minutes. Sert à passer le trajet en TERMINE automatiquement
    // (heure de départ + durée estimée).
    @NotNull(message = "La durée estimée est obligatoire")
    @Positive(message = "La durée estimée doit être supérieure à zéro")
    private Integer dureeEstimee;

    // Sans annotation, mais indispensable à la création : le contrôleur cherche
    // la compagnie avec cet id (colonne compagnie_id, NOT NULL dans trajets).
    private Long compagnieId;

    // Facultatif : un trajet peut être créé sans chauffeur, affecté plus tard
    // (colonne trajets.chauffeur_id qui peut rester NULL).
    private Long chauffeurId;

    // Le bus utilisé : ses sièges deviennent les places réservables du trajet.
    @NotNull(message = "Le véhicule est obligatoire")
    private Long vehiculeId;
}