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

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class TrajetDTO {

    private Long id;

    private String code;

    @NotNull(message = "La gare de départ est obligatoire")
    private Long gareDepartId;

    @NotNull(message = "La gare d'arrivée est obligatoire")
    private Long gareArriveeId;

    @NotNull(message = "La date de départ est obligatoire")
    private LocalDateTime dateDepart;

   private LocalTime heureDepart;
   
    @NotNull(message = "Le prix est obligatoire")
    private BigDecimal prix;

    private StatutTrajet statut = StatutTrajet.PLANIFIE;

    @NotNull(message = "La durée estimée est obligatoire")
    @Positive(message = "La durée estimée doit être supérieure à zéro")
    private Integer dureeEstimee;

    private Long compagnieId;

    private Long chauffeurId;

    @NotNull(message = "Le véhicule est obligatoire")
    private Long vehiculeId;
}