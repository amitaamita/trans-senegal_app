package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutBillet;

import java.time.LocalDateTime;

@Entity
@Table(name = "billets")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Billet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String qrCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private StatutBillet statut = StatutBillet.VALIDE;

    @Column(name = "date_emission", nullable = false)
    private LocalDateTime dateEmission;

    @Column(name = "date_validation")
    private LocalDateTime dateValidation;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reservation_id", unique = true)
    private Reservation reservation;

    @JsonIgnore
    @OneToMany(mappedBy = "billet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private java.util.List<ControleBillet> controles = new java.util.ArrayList<>();
}