package sn.transsenegal.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.MoyenPaiement;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ReservationDTO {

    @NotNull(message = "L'identifiant du trajet est obligatoire")
    private Long trajetId;

    @NotNull(message = "L'identifiant de la place est obligatoire")
    private Long placeId;

    @NotNull(message = "Le moyen de paiement est obligatoire")
    private MoyenPaiement moyenPaiement;
}