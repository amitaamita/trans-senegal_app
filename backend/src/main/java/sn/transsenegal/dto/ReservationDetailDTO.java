package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ReservationDetailDTO {
    private Long id;
    private String code;
    private LocalDateTime dateReservation;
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