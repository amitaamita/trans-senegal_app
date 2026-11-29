package sn.transsenegal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.TypeVehicule;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données du formulaire de création / modification d'un véhicule (un bus).
 * C'est un DTO : il transporte les champs du formulaire, et la compagnie sous forme
 * d'id (compagnieId). VehiculeService le lit et remplit l'entité Vehicule (table vehicules).
 * @NotBlank (texte obligatoire) et @NotNull (valeur obligatoire) sont vérifiés
 * par @Valid dans le contrôleur : erreur 400 si un champ manque.
 * QUI L'UTILISE : VehiculeController (POST et PUT /api/vehicules) et VehiculeService.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class VehiculeDTO {

    private Long id;

    @NotBlank(message = "L'immatriculation est obligatoire")
    private String immatriculation;

    @NotBlank(message = "La marque est obligatoire")
    private String marque;

    @NotBlank(message = "Le modèle est obligatoire")
    private String modele;

    // Nombre de sièges du bus. @NotNull (et pas @NotBlank) car c'est un nombre, pas un texte.
    @NotNull(message = "Le nombre de places est obligatoire")
    private Integer nbPlaces;

    // BUS, MINIBUS ou CAR (voir l'enum TypeVehicule).
    @NotNull(message = "Le type est obligatoire")
    private TypeVehicule type;

    // Année du véhicule, facultative (VehiculeService ne la recopie pas pour l'instant).
    private Integer annee;

    // Facultatif : si présent, le véhicule est rattaché à cette compagnie (colonne compagnie_id).
    private Long compagnieId;
}
