package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.MoyenPaiement;
import sn.transsenegal.enums.StatutTransaction;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "transactions", uniqueConstraints = {
    @UniqueConstraint(columnNames = "reference")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String reference;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal montant;

    @Enumerated(EnumType.STRING)
    @Column(name = "moyen_paiement", nullable = false, length = 20)
    private MoyenPaiement moyenPaiement;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private StatutTransaction statut = StatutTransaction.EN_ATTENTE;

    @Column(name = "date_transaction", nullable = false)
    private LocalDateTime dateTransaction;

    @Column(name = "est_simule", nullable = false)
    private Boolean estSimule = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reservation_id", nullable = false)
    private Reservation reservation;

    @PrePersist
    private void generateReference() {
        if (this.reference == null || this.reference.isBlank()) {
            this.reference = "TXN-" + System.currentTimeMillis() % 1000000;
        }
    }
}