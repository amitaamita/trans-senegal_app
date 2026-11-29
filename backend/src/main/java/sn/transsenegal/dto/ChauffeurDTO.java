package sn.transsenegal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données du formulaire de création / modification d'un chauffeur.
 * C'est un DTO (Data Transfer Object) : il transporte seulement les champs utiles
 * entre le navigateur et le serveur. Le service lit ce DTO puis remplit
 * lui-même l'entité Chauffeur (tables utilisateurs + chauffeurs).
 * Les règles @NotBlank sont vérifiées par @Valid dans le contrôleur :
 * un champ manquant donne une erreur 400 avec le message écrit ici.
 * QUI L'UTILISE : ChauffeurController (POST et PUT /api/chauffeurs) et ChauffeurService.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ChauffeurDTO {

    // Pas de règle : vide à la création (c'est PostgreSQL qui donnera l'id).
    private Long id;

    @NotBlank(message = "Le nom est obligatoire")
    private String nom;

    @NotBlank(message = "Le prénom est obligatoire")
    private String prenom;

    @NotBlank(message = "L'email est obligatoire")
    private String email;

    @NotBlank(message = "Le téléphone est obligatoire")
    private String telephone;

    // Champ facultatif : pas d'annotation, donc peut rester vide.
    private String adresse;

    @NotBlank(message = "Le numéro de permis est obligatoire")
    private String numeroPermis;

    private LocalDate dateExpirationPermis;

    // Par défaut le chauffeur est disponible pour être affecté à un trajet.
    private Boolean disponible = true;

    // Mot de passe en clair, chiffré avec BCrypt par ChauffeurService avant l'enregistrement.
    // @Valid est aussi présent sur la modification, donc il est exigé là aussi.
    @NotBlank(message = "Le mot de passe est obligatoire")
    private String motDePasse;

    // Id de la compagnie qui emploie ce chauffeur (deviendra la clé étrangère compagnie_id).
    private Long compagnieId;
}