package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutReservation;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit une réservation : UN passager réserve UNE place sur UN trajet.
 * Table SQL créée : « reservations ». Chaque ligne a 3 clés étrangères :
 * passager_id, trajet_id et place_id.
 * Cycle de vie : EN_ATTENTE (place bloquée 10 min le temps de payer) → CONFIRMEE (payée),
 * ou ANNULEE, ou EXPIREE si les 10 minutes passent sans paiement.
 * QUI L'UTILISE : ReservationService (création, annulation, expiration automatique),
 * PaiementService (passage à CONFIRMEE), BilletService (le billet est lié à une réservation).
 */
// Contrainte UNIQUE sur la colonne code (ex. RES-482913) : chaque réservation a un code différent.
// L'autre règle importante, « une place vendue une seule fois par trajet », n'est PAS déclarée ici :
// c'est un index unique partiel créé au démarrage par ReservationConstraintInitializer.
@Entity
@Table(name = "reservations", uniqueConstraints = {
    @UniqueConstraint(columnNames = "code")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Reservation {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Code lisible, obligatoire et UNIQUE. Généré automatiquement s'il est vide (voir generateCode()).
    @Column(nullable = false, unique = true, length = 20)
    private String code;

    // Moment où le passager a réservé. Obligatoire.
    @Column(name = "date_reservation", nullable = false)
    private LocalDateTime dateReservation;

        // Statut stocké en TEXTE dans la colonne statut_reservation ("EN_ATTENTE", "CONFIRMEE"...).
        // En Java, une nouvelle réservation commence à EN_ATTENTE.
        // Le « default 'CONFIRMEE' » du columnDefinition est la valeur par défaut CÔTÉ BASE :
        // elle ne sert que si une ligne est insérée sans cette colonne (par exemple les anciennes
        // lignes au moment où la colonne a été ajoutée). Hibernate envoie toujours la valeur Java.
        @Enumerated(EnumType.STRING)
        @Column(name = "statut_reservation", nullable = false, length = 20,
            columnDefinition = "varchar(20) default 'CONFIRMEE'")
        private StatutReservation statut = StatutReservation.EN_ATTENTE;

        // Fin du délai de paiement : heure de réservation + 10 minutes (fixée par ReservationService).
        // Colonne qui PEUT ÊTRE NULL : elle est remise à NULL quand la réservation est payée
        // (PaiementService) ou annulée, car le délai n'a plus de sens.
        // Une tâche automatique passe à EXPIREE les réservations EN_ATTENTE dont ce délai est dépassé.
        @Column(name = "date_expiration")
        private LocalDateTime dateExpiration;

    // Montant à payer, en numeric(10,2) (nombre exact, 2 décimales).
    @Column(name = "montant_total", nullable = false, precision = 10, scale = 2)
    private BigDecimal montantTotal;

    // CLÉ ÉTRANGÈRE passager_id (obligatoire) → passagers.id.
    // PLUSIEURS réservations pour UN passager.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "passager_id", nullable = false)
    private Passager passager;

    // CLÉ ÉTRANGÈRE trajet_id (obligatoire) → trajets.id. PLUSIEURS réservations pour UN trajet.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trajet_id", nullable = false)
    private Trajet trajet;

    // CLÉ ÉTRANGÈRE place_id (obligatoire) → places.id : le siège choisi (ex. siège 12).
    // Une même place peut avoir PLUSIEURS réservations (sur des trajets différents,
    // ou après une réservation annulée/expirée).
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "place_id", nullable = false)
    private Place place;

    // @OneToOne : UNE réservation a AU PLUS UN billet.
    // mappedBy = "reservation" : la colonne est de l'autre côté (billets.reservation_id),
    // il n'y a donc pas de colonne billet_id dans la table reservations.
    // Le billet n'existe qu'après le paiement : avant, ce champ vaut null.
    // @JsonIgnore : l'objet billet n'est pas envoyé au navigateur avec la réservation.
    @JsonIgnore
    @OneToOne(mappedBy = "reservation", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private Billet billet;

    // À la place du billet complet, on envoie seulement son id dans le JSON (champ "billetId"),
    // ou null s'il n'y a pas encore de billet. Ce n'est pas une colonne en base.
    @JsonProperty("billetId")
    public Long getBilletId() {
        return billet != null ? billet.getId() : null;
    }

    // Côté « liste » : les paiements liés à cette réservation (colonne transactions.reservation_id).
    // UNE réservation peut avoir PLUSIEURS transactions. Pas de colonne ici.
    @JsonIgnore
    @OneToMany(mappedBy = "reservation", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private java.util.List<Transaction> transactions = new java.util.ArrayList<>();

    // @PrePersist : exécuté juste avant l'INSERT. Si le code est vide,
    // on fabrique "RES-" + 6 chiffres tirés de l'heure actuelle (ex. RES-482913).
    @PrePersist
    private void generateCode() {
        if (this.code == null || this.code.isBlank()) {
            this.code = "RES-" + System.currentTimeMillis() % 1000000;
        }
    }
}