package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "chauffeurs")
@Getter
@Setter
@AllArgsConstructor
public class Chauffeur extends Utilisateur {

    @Column(name = "numero_permis", nullable = false, unique = true, length = 50)
    private String numeroPermis;

    @Column(name = "date_expiration_permis")
    private LocalDate dateExpirationPermis;

    @Column(nullable = false)
    private Boolean disponible = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id")
    private Compagnie compagnie;

    public Chauffeur() {
        super();
        setRole(sn.transsenegal.enums.Role.CHAUFFEUR);
    }
}