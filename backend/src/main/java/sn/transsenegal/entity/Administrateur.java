package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit l'administrateur de la plateforme (gère les gares, les compagnies, les utilisateurs...).
 * Table SQL créée : « administrateurs », avec une seule colonne en plus : niveau_acces.
 * Le reste (nom, email, mot de passe...) est dans « utilisateurs » :
 * administrateurs.id = utilisateurs.id (héritage JOINED, voir Utilisateur.java).
 * QUI L'UTILISE : TransSenegalApplication (crée ou réactive le compte admin au démarrage).
 */
@Entity
@Table(name = "administrateurs")
@Getter
@Setter
@AllArgsConstructor
public class Administrateur extends Utilisateur {

    // Obligatoire, vaut "SUPER" par défaut. Simple information stockée en base.
    @Column(name = "niveau_acces", nullable = false, length = 50)
    private String niveauAcces = "SUPER";

    // Constructeur : tout nouvel Administrateur reçoit automatiquement le rôle ADMINISTRATEUR.
    public Administrateur() {
        super();
        setRole(sn.transsenegal.enums.Role.ADMINISTRATEUR);
    }
}