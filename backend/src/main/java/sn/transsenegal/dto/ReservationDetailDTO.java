package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.StatutReservation;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Le détail d'une réservation tel qu'il est envoyé au navigateur
 * (page de paiement / récapitulatif). C'est un DTO de SORTIE.
 * Pourquoi ne pas renvoyer directement l'entité Reservation ? Parce qu'elle est liée
 * à beaucoup d'autres entités (passager, trajet, compagnie, véhicule...) : on enverrait
 * trop de données, parfois privées. Ici on choisit champ par champ ce qu'on montre.
 * Les petites classes "...SimpleDTO" à l'intérieur sont des versions allégées
 * du trajet, de la gare, de la compagnie, du véhicule et de la place.
 * QUI L'UTILISE : ReservationService.getReservationDetailById (le remplit)
 * et ReservationController (GET /api/reservations/{id}).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ReservationDetailDTO {
    private Long id;
    // Code lisible de la réservation, montré au passager.
    private String code;
    // EN_ATTENTE, CONFIRMEE, ANNULEE ou EXPIREE.
    private StatutReservation statut;
    private LocalDateTime dateReservation;
    // Heure limite pour payer (10 min après la réservation). NULL une fois payée.
    // La page de paiement affiche "place retenue jusqu'à HH:mm" grâce à cette date.
    private LocalDateTime dateExpiration;
    private Double montantTotal;
    private TrajetSimpleDTO trajet;
    private PlaceSimpleDTO place;

    // Version allégée du trajet : départ, prix, gares, compagnie et véhicule.
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TrajetSimpleDTO {
        private Long id;
        private String code;
        private LocalDateTime dateDepart;
        private String heureDepart;
        private Double prix;
        private GareSimpleDTO gareDepart;
        private GareSimpleDTO gareArrivee;
        private CompagnieSimpleDTO compagnie;
        private VehiculeSimpleDTO vehicule;
    }

    // Version allégée du véhicule (type rangé en texte : "BUS", "MINIBUS"...).
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class VehiculeSimpleDTO {
        private Long id;
        private String immatriculation;
        private String matricule;
        private String type;
        private Integer nbPlaces;
        private String marque;
        private String modele;
    }

    // Version allégée d'une gare (ex. id 1, "Gare de Dakar", "Dakar").
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GareSimpleDTO {
        private Long id;
        private String nom;
        private String ville;
    }

    // Version allégée de la compagnie : son nom et son contact, sans ses comptes ni ses données internes.
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompagnieSimpleDTO {
        private Long id;
        private String nomCompagnie;
        private String telephone;
        private String numeroAgrement;
    }

    // Version allégée du siège : seulement son id et son numéro (ex. "12").
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlaceSimpleDTO {
        private Long id;
        private String numero;
    }
}