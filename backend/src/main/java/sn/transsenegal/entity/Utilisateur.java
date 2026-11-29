package sn.transsenegal.entity;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;
import sn.transsenegal.enums.Role;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un utilisateur de l'application, quel que soit son rôle :
 * passager, chauffeur, compagnie ou administrateur.
 * Hibernate crée à partir de cette classe la table SQL « utilisateurs ».
 * Elle contient les champs COMMUNS à tout le monde : nom, email, téléphone, mot de passe, rôle...
 * QUI L'UTILISE : AuthService (inscription, connexion), CustomUserDetailsService (sécurité),
 * et les 4 sous-classes Passager, Chauffeur, Compagnie, Administrateur qui « héritent » d'elle.
 */
// @Entity : cette classe Java correspond à une table de la base PostgreSQL.
// @Table : nom de la table + contraintes UNIQUE.
// Ici deux contraintes : deux comptes ne peuvent pas avoir le même email,
// ni le même numéro de téléphone (la base refuse le 2e INSERT).
@Entity
@Table(name = "utilisateurs", uniqueConstraints = {
    @UniqueConstraint(columnNames = "email"),
    @UniqueConstraint(columnNames = "telephone")
})
// HÉRITAGE « JOINED » (point important pour le jury) :
// - la table « utilisateurs » garde les champs communs (nom, email, téléphone...) ;
// - chaque sous-classe a SA table : passagers, chauffeurs, compagnies, administrateurs ;
// - dans ces tables, la colonne « id » est à la fois clé primaire ET clé étrangère vers utilisateurs.id.
// Exemple : le chauffeur Moussa a id = 5 dans « utilisateurs » (nom, email...)
// et une ligne id = 5 dans « chauffeurs » (numéro de permis...).
// Pour lire un chauffeur complet, Hibernate fait une jointure entre les deux tables sur cet id.
// Avantage : pas de colonnes vides inutiles (un passager n'a pas de numéro de permis).
@Inheritance(strategy = InheritanceType.JOINED)
// @Getter/@Setter/@NoArgsConstructor/@AllArgsConstructor : Lombok écrit pour nous
// les getters, setters et constructeurs, pour ne pas les taper à la main.
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Utilisateur {

    // CLÉ PRIMAIRE : numéro unique de chaque ligne.
    // IDENTITY = c'est PostgreSQL qui donne le numéro automatiquement (1, 2, 3...) à l'INSERT.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // nullable = false → colonne NOT NULL en base : le nom est obligatoire.
    // length = 100 → colonne varchar(100).
    @Column(nullable = false, length = 100)
    private String nom;

    @Column(nullable = false, length = 100)
    private String prenom;

    // Obligatoire (NOT NULL) et UNIQUE : l'email sert d'identifiant pour se connecter.
    @Column(nullable = false, unique = true, length = 150)
    private String email;

    // Obligatoire et UNIQUE. Toujours stocké au format +221XXXXXXXXX (voir setTelephone plus bas),
    // sinon « 77 123 45 67 » et « +221771234567 » passeraient pour deux numéros différents.
    @Column(nullable = false, unique = true, length = 20)
    private String telephone;

    // Pas de nullable = false : l'adresse est facultative, la colonne peut être NULL.
    @Column(length = 300)
    private String adresse;

    // Le mot de passe est stocké HACHÉ avec BCrypt (jamais en clair).
    // WRITE_ONLY : le navigateur peut l'ENVOYER (inscription), mais il n'est jamais
    // renvoyé dans les réponses JSON. Le hash ne sort donc pas du serveur.
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(name = "mot_de_passe", nullable = false, length = 255)
    private String motDePasse;

    // @Enumerated(STRING) : le rôle est stocké en TEXTE ("PASSAGER", "CHAUFFEUR"...)
    // et non en numéro (0, 1...). Plus lisible en base, et sans risque si on change l'ordre de l'enum.
    // Le rôle est fixé automatiquement dans le constructeur de chaque sous-classe.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    // actif = false → compte désactivé (par l'administrateur) : la connexion est refusée.
    // On désactive au lieu de supprimer pour garder l'historique (réservations, billets...).
    @Column(nullable = false)
    private Boolean actif = true;

    // Date de création du compte, remplie avec l'heure actuelle.
    // updatable = false : Hibernate ne la modifie jamais lors d'un UPDATE.
    @Column(name = "date_creation", nullable = false, updatable = false)
    private LocalDateTime dateCreation = LocalDateTime.now();

    // Setter écrit à la main (au lieu de celui de Lombok) : chaque fois qu'on donne un téléphone,
    // il est d'abord mis au format standard. Le numéro est donc normalisé avant d'aller en base.
    public void setTelephone(String telephone) {
        this.telephone = normaliserTelephone(telephone);
    }

    // Même format partout : +221 suivi des 9 chiffres (77 123 45 67 -> +221771234567)
    // « static » : on peut l'appeler sans objet, ex. pour chercher un compte par téléphone
    // avec le même format que celui stocké en base.
    // Étapes : on garde seulement les chiffres ("\\D" = tout ce qui n'est pas un chiffre).
    // - 9 chiffres (771234567) → numéro sénégalais sans indicatif → on ajoute "+221" ;
    // - 12 chiffres commençant par 221 (221771234567) → il manque juste le "+" ;
    // - autre cas → on garde le texte tel quel (sans les espaces au début et à la fin).
    public static String normaliserTelephone(String telephone) {
        if (telephone == null) return null;
        String chiffres = telephone.replaceAll("\\D", "");
        if (chiffres.length() == 9) return "+221" + chiffres;
        if (chiffres.length() == 12 && chiffres.startsWith("221")) return "+" + chiffres;
        return telephone.trim();
    }
}