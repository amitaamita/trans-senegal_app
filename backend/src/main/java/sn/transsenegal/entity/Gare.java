package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import com.fasterxml.jackson.annotation.JsonIgnore;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "gares", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"nom", "ville"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Gare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nom;

    @Column(nullable = false, length = 100)
    private String ville;

    @Column(length = 300)
    private String adresse;

    @Column
    private Double latitude;

    @Column
    private Double longitude;

    @JsonIgnore
    @OneToMany(mappedBy = "gareDepart", fetch = FetchType.LAZY)
    private List<Trajet> trajetsDepart = new ArrayList<>();

    @JsonIgnore
    @OneToMany(mappedBy = "gareArrivee", fetch = FetchType.LAZY)
    private List<Trajet> trajetsArrivee = new ArrayList<>();
}