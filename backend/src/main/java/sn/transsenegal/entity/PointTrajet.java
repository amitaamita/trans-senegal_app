package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "points_trajet")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PointTrajet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Integer ordre;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    @Column(name = "nom_point", length = 200)
    private String nomPoint;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trajet_id", nullable = false)
    private Trajet trajet;
}