package sn.transsenegal.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * La position GPS envoyée par le téléphone du chauffeur pendant le trajet.
 * C'est un DTO : il contient juste latitude, longitude et le trajet concerné.
 * Le chauffeur n'est PAS dans ce DTO : le contrôleur prend l'id du compte connecté,
 * pour qu'on ne puisse pas envoyer une position au nom d'un autre chauffeur.
 * PositionService enregistre ensuite une ligne dans la table positions_bus.
 * @NotNull : la valeur doit être présente (sinon erreur 400, grâce à @Valid).
 * QUI L'UTILISE : PositionController (POST /api/position, rôle CHAUFFEUR) et PositionService.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PositionDTO {

    @NotNull(message = "La latitude est obligatoire")
    private Double latitude;

    @NotNull(message = "La longitude est obligatoire")
    private Double longitude;

    // Le trajet en cours de ce chauffeur. PositionService refuse si le trajet
    // n'est pas EN_COURS.
    @NotNull(message = "L'identifiant du trajet est obligatoire")
    private Long trajetId;
}