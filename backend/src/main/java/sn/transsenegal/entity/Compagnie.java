package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "compagnies")
@Getter
@Setter
@AllArgsConstructor
public class Compagnie extends Utilisateur {

    @Column(name = "nom_compagnie", nullable = false, unique = true, length = 150)
    private String nomCompagnie;

    @Column(name = "numero_agrement", unique = true, length = 50)
    private String numeroAgrement;

    @Column(length = 500)
    private String logo;

    @Column(length = 1000)
    private String description;

    public Compagnie() {
        super();
        setRole(sn.transsenegal.enums.Role.COMPAGNIE);
    }
}