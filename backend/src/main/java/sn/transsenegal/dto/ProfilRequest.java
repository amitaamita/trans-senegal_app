package sn.transsenegal.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données du formulaire "Mon profil" : l'utilisateur connecté change
 * son nom, son prénom, son email ou son téléphone.
 * C'est un DTO : on ne reçoit que ces 4 champs. Le rôle, le mot de passe ou l'id
 * ne peuvent donc pas être changés par ce formulaire.
 * AuthService vérifie ensuite que le nouvel email / téléphone n'est pas déjà pris,
 * et normalise le téléphone (format +221) avant l'enregistrement.
 * QUI L'UTILISE : AuthController (PUT /api/auth/me) et AuthService.updateProfil.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ProfilRequest {

    @NotBlank(message = "Le nom est obligatoire")
    private String nom;

    @NotBlank(message = "Le prénom est obligatoire")
    private String prenom;

    @NotBlank(message = "L'email est obligatoire")
    @Email(message = "L'email doit être valide")
    private String email;

    // Facultatif (pas d'annotation de validation).
    private String telephone;
}
