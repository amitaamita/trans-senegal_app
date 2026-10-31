package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutReservation;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "reservations", uniqueConstraints = {
    @UniqueConstraint(columnNames = "code")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(name = "date_reservation", nullable = false)
    private LocalDateTime dateReservation;

        @Enumerated(EnumType.STRING)
        @Column(name = "statut_reservation", nullable = false, length = 20,
            columnDefinition = "varchar(20) default 'CONFIRMEE'")
        private StatutReservation statut = StatutReservation.EN_ATTENTE;

        @Column(name = "date_expiration")
        private LocalDateTime dateExpiration;

    @Column(name = "montant_total", nullable = false, precision = 10, scale = 2)
    private BigDecimal montantTotal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "passager_id", nullable = false)
    private Passager passager;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trajet_id", nullable = false)
    private Trajet trajet;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "place_id", nullable = false)
    private Place place;

    @JsonIgnore
    @OneToOne(mappedBy = "reservation", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private Billet billet;

    @JsonProperty("billetId")
    public Long getBilletId() {
        return billet != null ? billet.getId() : null;
    }

    @JsonIgnore
    @OneToMany(mappedBy = "reservation", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private java.util.List<Transaction> transactions = new java.util.ArrayList<>();

    @PrePersist
    private void generateCode() {
        if (this.code == null || this.code.isBlank()) {
            this.code = "RES-" + System.currentTimeMillis() % 1000000;
        }
    }
}