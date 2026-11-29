package sn.transsenegal.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.MoyenPaiement;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données envoyées quand un passager clique sur un siège pour réserver.
 * C'est un DTO : on envoie seulement des ids (ex. trajet 3, place 12),
 * pas des objets complets. Le passager n'est pas dedans : le contrôleur prend
 * l'utilisateur connecté (impossible de réserver au nom de quelqu'un d'autre).
 * ReservationService crée alors une réservation EN_ATTENTE (place bloquée 10 min).
 * @NotNull : la valeur doit être présente, sinon erreur 400 (grâce à @Valid).
 * QUI L'UTILISE : ReservationController (POST /api/reservations) et ReservationService.creer.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ReservationDTO {

    // Id du trajet choisi (ligne de la table trajets).
    @NotNull(message = "L'identifiant du trajet est obligatoire")
    private Long trajetId;

    // Id du siège choisi (ligne de la table places). Le service vérifie que ce siège
    // appartient bien au véhicule du trajet.
    @NotNull(message = "L'identifiant de la place est obligatoire")
    private Long placeId;

    // Wave ou Orange Money. Obligatoire ici, mais ReservationService ne s'en sert pas :
    // le paiement se fait à l'étape suivante (PaiementController / PaiementService).
    @NotNull(message = "Le moyen de paiement est obligatoire")
    private MoyenPaiement moyenPaiement;
}