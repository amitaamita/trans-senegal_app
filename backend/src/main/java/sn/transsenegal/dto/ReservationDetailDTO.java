package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.StatutReservation;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ReservationDetailDTO {
    private Long id;
    private String code;
    private StatutReservation statut;
    private LocalDateTime dateReservation;
    private LocalDateTime dateExpiration;
    private Double montantTotal;
    private TrajetSimpleDTO trajet;
    private PlaceSimpleDTO place;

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

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GareSimpleDTO {
        private Long id;
        private String nom;
        private String ville;
    }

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

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlaceSimpleDTO {
        private Long id;
        private String numero;
    }
}