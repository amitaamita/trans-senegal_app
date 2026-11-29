package sn.transsenegal.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données du formulaire de création / modification d'une gare
 * (ex. nom "Gare de Dakar", ville "Dakar").
 * C'est un DTO : un objet de transport entre le navigateur et le serveur.
 * GareService le lit et remplit l'entité Gare (table gares).
 * @NotBlank est vérifié par @Valid dans le contrôleur (erreur 400 si vide).
 * QUI L'UTILISE : GareController (POST et PUT /api/gares, réservés à l'admin) et GareService.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class GareDTO {

    // Vide à la création : l'id est donné par PostgreSQL.
    private Long id;

    // @NotBlank : obligatoire, ni vide ni fait seulement d'espaces.
    @NotBlank(message = "Le nom est obligatoire")
    private String nom;

    // Sert à la recherche de trajets (ville de départ / ville d'arrivée).
    @NotBlank(message = "La ville est obligatoire")
    private String ville;

    private String adresse;

    // Coordonnées GPS facultatives, pour placer la gare sur la carte.
    private Double latitude;

    private Double longitude;
}