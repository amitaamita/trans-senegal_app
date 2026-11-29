package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sn.transsenegal.enums.Role;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * La réponse renvoyée au navigateur après une inscription, une connexion
 * ou une modification du profil. C'est un DTO : il contient seulement ce dont
 * Angular a besoin (jeton, nom, rôle...), jamais le mot de passe.
 * Angular garde le jeton et l'envoie ensuite dans chaque requête
 * (en-tête Authorization: Bearer ...).
 * @Builder (Lombok) permet d'écrire AuthResponse.builder().token(...).email(...).build().
 * QUI L'UTILISE : AuthService (le construit) et AuthController (le renvoie).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {

    // Le jeton JWT signé (valable 24 h) qui prouve que l'utilisateur est connecté.
    private String token;
    private String email;
    // Sert à Angular pour ouvrir le bon espace (passager, compagnie, chauffeur, admin).
    private Role role;
    private String nom;
    private String prenom;
    // Rempli seulement pour un compte COMPAGNIE (calculé dans AuthService).
    private String nomCompagnie;
    // L'id de l'utilisateur dans la table utilisateurs (sa clé primaire).
    private Long id;
}
