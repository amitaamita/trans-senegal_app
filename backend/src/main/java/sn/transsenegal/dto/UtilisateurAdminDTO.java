package sn.transsenegal.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import sn.transsenegal.enums.Role;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Une ligne de la liste des comptes affichée dans l'espace administrateur.
 * C'est un DTO de SORTIE : on recopie seulement les champs utiles de l'entité
 * Utilisateur. Le mot de passe (même chiffré) n'y est pas : il ne part jamais
 * vers le navigateur.
 * Seulement @Getter (pas de @Setter) : l'objet est rempli une fois par son constructeur
 * puis seulement lu pour être transformé en JSON.
 * QUI L'UTILISE : AdminController (liste des utilisateurs).
 */
@Getter
@AllArgsConstructor
public class UtilisateurAdminDTO {
    private Long id;
    private String nom;
    private String prenom;
    private String email;
    private Role role;
    // false = compte désactivé par l'admin (la personne ne peut plus se connecter).
    private Boolean actif;
    private LocalDateTime dateCreation;
}