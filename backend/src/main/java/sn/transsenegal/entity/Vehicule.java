package sn.transsenegal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.TypeVehicule;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "vehicules", uniqueConstraints = {
    @UniqueConstraint(columnNames = "immatriculation")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Vehicule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String immatriculation;

    @Column(nullable = false, length = 50)
    private String marque;

    @Column(nullable = false, length = 50)
    private String modele;

    @Column(name = "nb_places", nullable = false)
    private Integer nbPlaces;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TypeVehicule type;

    @Column
    private Integer annee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id")
    private Compagnie compagnie;

    @JsonIgnore
    @OneToMany(mappedBy = "vehicule", fetch = FetchType.LAZY, cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Place> places = new ArrayList<>();
}