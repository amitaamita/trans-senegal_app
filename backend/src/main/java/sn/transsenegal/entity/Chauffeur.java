package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un chauffeur : il conduit les bus d'une compagnie et envoie la position GPS pendant le trajet.
 * Table SQL créée : « chauffeurs » (permis, disponibilité, compagnie).
 * Ses champs communs (nom, email, téléphone, mot de passe) sont dans « utilisateurs » :
 * chauffeurs.id = utilisateurs.id (héritage JOINED, voir Utilisateur.java).
 * QUI L'UTILISE : ChauffeurService, CompagnieEspaceController (la compagnie gère ses chauffeurs),
 * Trajet (un trajet peut avoir un chauffeur), PositionService (seul le chauffeur du trajet envoie le GPS).
 */
@Entity
@Table(name = "chauffeurs")
@Getter
@Setter
@AllArgsConstructor
public class Chauffeur extends Utilisateur {

    // Numéro de permis : obligatoire (NOT NULL) et UNIQUE (deux chauffeurs ne peuvent pas avoir le même).
    @Column(name = "numero_permis", nullable = false, unique = true, length = 50)
    private String numeroPermis;

    // Facultative : peut être NULL si la date n'a pas été saisie.
    @Column(name = "date_expiration_permis")
    private LocalDate dateExpirationPermis;

    // true = le chauffeur peut être affecté à un trajet. Obligatoire, vaut true par défaut.
    @Column(nullable = false)
    private Boolean disponible = true;

    // CLÉ ÉTRANGÈRE : colonne compagnie_id dans la table chauffeurs,
    // qui contient l'id d'une ligne de la table compagnies.
    // @ManyToOne = PLUSIEURS chauffeurs pour UNE compagnie.
    // Pas de nullable = false : la colonne peut être NULL (ChauffeurService accepte
    // un chauffeur créé sans compagnie quand aucun compagnieId n'est fourni).
    // LAZY : la compagnie n'est chargée depuis la base que si on la demande (getCompagnie()).
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id")
    private Compagnie compagnie;

    // Constructeur : tout nouveau Chauffeur reçoit automatiquement le rôle CHAUFFEUR.
    public Chauffeur() {
        super();
        setRole(sn.transsenegal.enums.Role.CHAUFFEUR);
    }
}