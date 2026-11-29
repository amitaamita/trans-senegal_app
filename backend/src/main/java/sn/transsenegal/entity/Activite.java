package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Journal des événements de l'application (ex. type "INSCRIPTION", "CONNEXION", "RESERVATION"),
 * avec un message lisible et, si connu, l'utilisateur concerné.
 * Table SQL créée : « activites ». Elle n'a AUCUNE clé étrangère : l'email et le nom sont
 * recopiés en texte, pour que la ligne reste lisible même si l'utilisateur change ensuite.
 * QUI L'UTILISE : ActiviteService (enregistre), le tableau de bord de l'administrateur (affiche).
 */
@Entity
@Table(name = "activites")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Activite {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String type;

    @Column(nullable = false, length = 500)
    private String message;

    // Pas de name = ... : Spring Boot transforme dateCreation en colonne date_creation
    // (et utilisateurEmail en utilisateur_email, etc.).
    @Column(nullable = false)
    private LocalDateTime dateCreation;

    // Email et nom de l'utilisateur : facultatifs (NULL pour un événement sans utilisateur connu).
    @Column(length = 255)
    private String utilisateurEmail;

    @Column(length = 255)
    private String utilisateurNom;

    // @PrePersist : juste avant l'INSERT, la date de création reçoit l'heure actuelle.
    // Ainsi aucun service n'a besoin de la remplir lui-même.
    @PrePersist
    private void onCreate() {
        this.dateCreation = LocalDateTime.now();
    }
}
