package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les critères du formulaire de recherche de trajets côté passager :
 * ville de départ, ville d'arrivée et date (ex. Dakar → Saint-Louis le 01/12).
 * C'est un DTO. Ici les valeurs arrivent dans l'adresse (paramètres d'URL,
 * ex. /api/trajets/recherche?villeDepart=Dakar&villeArrivee=Saint-Louis&dateDepart=2026-12-01),
 * pas dans un corps JSON. Il n'y a pas d'annotation de validation :
 * c'est TrajetService qui vérifie que les 3 champs sont remplis.
 * QUI L'UTILISE : TrajetController (GET /api/trajets/recherche) et TrajetService.rechercher.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class TrajetRechercheDTO {

    private String villeDepart;

    private String villeArrivee;

    private LocalDate dateDepart;
}