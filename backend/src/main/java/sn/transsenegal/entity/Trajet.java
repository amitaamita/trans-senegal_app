package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.StatutTrajet;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "trajets", uniqueConstraints = {
    @UniqueConstraint(columnNames = "code")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Trajet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "gare_depart_id", nullable = false)
    private Gare gareDepart;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "gare_arrivee_id", nullable = false)
    private Gare gareArrivee;

    @Column(name = "date_depart", nullable = false)
    private LocalDateTime dateDepart;

    @Column(name = "heure_depart", nullable = false)
    private LocalTime heureDepart;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal prix;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatutTrajet statut = StatutTrajet.PLANIFIE;

    @Column(name = "duree_estimee")
    private Integer dureeEstimee;

    @Column(name = "nb_places_total", nullable = false)
    private Integer nbPlacesTotal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id", nullable = false)
    private Compagnie compagnie;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chauffeur_id")
    private Chauffeur chauffeur;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicule_id", nullable = false)
    private Vehicule vehicule;

    @JsonIgnore
    @OneToMany(mappedBy = "trajet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private List<Reservation> reservations = new ArrayList<>();

    @JsonIgnore
    @OneToMany(mappedBy = "trajet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private List<PositionBus> positions = new ArrayList<>();

    @JsonIgnore
    @OneToMany(mappedBy = "trajet", fetch = FetchType.LAZY, cascade = CascadeType.ALL)
    private List<PointTrajet> points = new ArrayList<>();

    @PrePersist
    @PreUpdate
    private void generateCode() {
        if (this.code == null || this.code.isBlank()) {
            this.code = "TRAJ-" + System.currentTimeMillis() % 1000000;
        }
        if (this.dateDepart != null) {
            this.heureDepart = this.dateDepart.toLocalTime();
        }
    }

    public void setDateDepart(LocalDateTime dateDepart) {
        this.dateDepart = dateDepart;
        if (dateDepart != null) {
            this.heureDepart = dateDepart.toLocalTime();
        }
    }

    public LocalTime getHeureDepart() {
        if (this.dateDepart != null) {
            return this.dateDepart.toLocalTime();
        }
        return this.heureDepart;
    }
}