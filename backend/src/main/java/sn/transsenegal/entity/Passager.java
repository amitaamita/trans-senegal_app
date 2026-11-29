package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.Theme;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un passager : la personne qui cherche un trajet, réserve une place et reçoit un billet.
 * Table SQL créée : « passagers ». Elle ne contient que les champs propres au passager
 * (langue, thème). Le nom, l'email, le téléphone... sont dans la table « utilisateurs ».
 * « extends Utilisateur » + héritage JOINED : passagers.id est à la fois clé primaire
 * et clé étrangère vers utilisateurs.id (même numéro dans les deux tables).
 * QUI L'UTILISE : AuthService (inscription), ReservationService (une réservation appartient
 * à un passager), PassagerRepository.
 */
@Entity
@Table(name = "passagers")
@Getter
@Setter
@AllArgsConstructor
public class Passager extends Utilisateur {

    // Colonne langue_preferee, facultative (peut être NULL). Valeur par défaut côté Java : "fr".
    @Column(name = "langue_preferee", length = 10)
    private String languePreferee = "fr";

    // Thème d'affichage choisi par le passager, stocké en texte ("CLAIR"...) grâce à @Enumerated(STRING).
    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Theme theme = Theme.CLAIR;

    // Constructeur : tout nouveau Passager reçoit automatiquement le rôle PASSAGER.
    public Passager() {
        super();
        setRole(sn.transsenegal.enums.Role.PASSAGER);
    }
}