package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutBillet;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit le billet électronique, créé juste après le paiement d'une réservation.
 * Il contient le texte du QR code que la compagnie scanne à l'embarquement.
 * Table SQL créée : « billets ».
 * QUI L'UTILISE : BilletService (création du billet + image QR), ControleService (scan :
 * le billet passe à UTILISE), BilletController (affichage pour le passager).
 */
@Entity
@Table(name = "billets")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Billet {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Texte contenu dans le QR code, ex. "TRANSSENEGAL-BILLET-15-RES-482913".
    // Pas de name = ... : Spring Boot transforme qrCode en colonne qr_code.
    // UNIQUE : deux billets ne peuvent pas avoir le même QR code. C'est le TEXTE qui est stocké,
    // pas l'image (l'image est recalculée à l'affichage).
    @Column(nullable = false, unique = true, length = 255)
    private String qrCode;

    // Statut en texte. Un billet neuf est VALIDE (prêt à être scanné) ; il passe à UTILISE au scan.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private StatutBillet statut = StatutBillet.VALIDE;

    // Date de création du billet (au moment du paiement). Obligatoire.
    @Column(name = "date_emission", nullable = false)
    private LocalDateTime dateEmission;

    // Date du scan à l'embarquement. Colonne qui PEUT ÊTRE NULL :
    // elle reste NULL tant que le billet n'a pas été scanné (remplie par ControleService).
    @Column(name = "date_validation")
    private LocalDateTime dateValidation;

    // @OneToOne : UN billet pour UNE réservation.
    // C'est ICI que se trouve la colonne : billets.reservation_id, clé étrangère vers reservations.id.
    // unique = true : une même réservation ne peut pas avoir deux billets (la base l'interdit).
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reservation_id", unique = true)
    private Reservation reservation;

    // Côté « liste » : l'historique des scans de ce billet (colonne controle_billets.billet_id).
    // Pas de colonne ici. @JsonIgnore : non envoyé au navigateur.
    @JsonIgnore
    @OneToMany(mappedBy = "billet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private java.util.List<ControleBillet> controles = new java.util.ArrayList<>();
}