package sn.transsenegal.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.Role;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données du formulaire d'INSCRIPTION (création d'un compte).
 * C'est un DTO : il transporte seulement les champs tapés par l'utilisateur.
 * Selon le rôle choisi, AuthService crée un Passager, une Compagnie ou un Chauffeur
 * (une ligne dans utilisateurs + une ligne dans la table de la sous-classe).
 * Le rôle ADMINISTRATEUR est refusé à l'inscription ("Rôle non autorisé").
 * Les règles de validation sont vérifiées par @Valid dans AuthController :
 * si une règle est cassée, erreur 400 avec le message écrit ici.
 * QUI L'UTILISE : AuthController (POST /api/auth/inscription) et AuthService.inscription.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class InscriptionRequest {

    // @NotBlank : obligatoire. @Size : longueur entre 2 et 100 caractères.
    @NotBlank(message = "Le nom est obligatoire")
    @Size(min = 2, max = 100, message = "Le nom doit contenir entre 2 et 100 caractères")
    private String nom;

    @NotBlank(message = "Le prénom est obligatoire")
    @Size(min = 2, max = 100, message = "Le prénom doit contenir entre 2 et 100 caractères")
    private String prenom;

    // @Email : doit avoir la forme d'une adresse email. L'unicité (pas deux comptes
    // avec le même email) est vérifiée ensuite dans AuthService.
    @NotBlank(message = "L'email est obligatoire")
    @Email(message = "L'email doit être valide")
    private String email;

    // Entre 9 et 20 caractères : "771234567" comme "+221 77 123 45 67" passent.
    @NotBlank(message = "Le téléphone est obligatoire")
    @Size(min = 9, max = 20, message = "Le téléphone doit contenir entre 9 et 20 caractères")
    private String telephone;

    // Au moins 6 caractères. Chiffré avec BCrypt avant d'être enregistré.
    @NotBlank(message = "Le mot de passe est obligatoire")
    @Size(min = 6, max = 100, message = "Le mot de passe doit contenir au moins 6 caractères")
    private String motDePasse;

    // @NotNull (et pas @NotBlank) car ce n'est pas un texte mais un enum :
    // on vérifie seulement qu'une valeur est bien envoyée.
    @NotNull(message = "Le rôle est obligatoire")
    private Role role;
}