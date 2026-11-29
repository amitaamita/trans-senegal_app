package sn.transsenegal.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Les données envoyées par le formulaire de CONNEXION : email + mot de passe.
 * C'est un DTO (Data Transfer Object) : un petit objet qui transporte seulement
 * les données utiles entre le navigateur et le serveur. On ne reçoit pas
 * directement une entité Utilisateur (qui a beaucoup d'autres champs, dont le rôle).
 * Le JSON {"email": "...", "motDePasse": "..."} est transformé en AuthRequest par Spring.
 * Les annotations @NotBlank, @Email... sont vérifiées grâce à @Valid dans le contrôleur :
 * si une règle n'est pas respectée, la requête est refusée (erreur 400) avant même
 * d'entrer dans le service, avec le message écrit ici (GlobalExceptionHandler).
 * @Getter/@Setter/@NoArgsConstructor/@AllArgsConstructor : Lombok écrit à notre place
 * les getters, setters et constructeurs.
 * QUI L'UTILISE : AuthController (POST /api/auth/connexion) puis AuthService.connexion.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AuthRequest {

    // @NotBlank : ni null, ni vide, ni seulement des espaces.
    // @Email : doit ressembler à une adresse email (avec un @).
    @NotBlank(message = "L'email est obligatoire")
    @Email(message = "L'email doit être valide")
    private String email;

    // Mot de passe en clair, tel que tapé. Il n'est jamais enregistré tel quel :
    // Spring Security le compare au mot de passe chiffré (BCrypt) de la base.
    @NotBlank(message = "Le mot de passe est obligatoire")
    private String motDePasse;
}