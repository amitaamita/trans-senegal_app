package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutPlace;

@Entity
@Table(name = "places", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"vehicule_id", "numero"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Place {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 10)
    private String numero;

    @Column(nullable = false)
    private Integer rangee;

    @Column(nullable = false)
    private Integer colonne;

    @Column(name = "est_cote_fenetre", nullable = false)
    private Boolean estCoteFenetre = false;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private StatutPlace statut = StatutPlace.LIBRE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicule_id", nullable = false)
    private Vehicule vehicule;
}