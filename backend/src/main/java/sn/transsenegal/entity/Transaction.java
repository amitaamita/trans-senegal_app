package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.MoyenPaiement;
import sn.transsenegal.enums.StatutTransaction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Décrit un paiement (une transaction) fait pour une réservation : montant, moyen de paiement, statut.
 * Dans ce projet le paiement est SIMULÉ (pas de vrai Wave / Orange Money).
 * Table SQL créée : « transactions ».
 * QUI L'UTILISE : PaiementService (crée la transaction et la passe à EFFECTUEE),
 * ReservationService (vérifie si une réservation a déjà été payée avant de l'annuler).
 */
// Contrainte UNIQUE sur reference (ex. TXN-482913) : chaque paiement a une référence différente.
@Entity
@Table(name = "transactions", uniqueConstraints = {
    @UniqueConstraint(columnNames = "reference")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Transaction {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String reference;

    // Montant payé, numeric(10,2) (nombre exact en FCFA).
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal montant;

    // Moyen de paiement choisi, stocké en texte (@Enumerated STRING). Obligatoire.
    @Enumerated(EnumType.STRING)
    @Column(name = "moyen_paiement", nullable = false, length = 20)
    private MoyenPaiement moyenPaiement;

    // Statut en texte : commence à EN_ATTENTE, passe à EFFECTUEE quand le paiement réussit.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private StatutTransaction statut = StatutTransaction.EN_ATTENTE;

    @Column(name = "date_transaction", nullable = false)
    private LocalDateTime dateTransaction;

    // true = paiement simulé. PaiementService le met toujours à true.
    @Column(name = "est_simule", nullable = false)
    private Boolean estSimule = false;

    // CLÉ ÉTRANGÈRE reservation_id (obligatoire) → reservations.id.
    // PLUSIEURS transactions possibles pour UNE réservation.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reservation_id", nullable = false)
    private Reservation reservation;

    // @PrePersist : juste avant l'INSERT, si la référence est vide,
    // on fabrique "TXN-" + 6 chiffres tirés de l'heure actuelle.
    @PrePersist
    private void generateReference() {
        if (this.reference == null || this.reference.isBlank()) {
            this.reference = "TXN-" + System.currentTimeMillis() % 1000000;
        }
    }
}