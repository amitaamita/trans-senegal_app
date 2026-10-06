package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.Theme;

@Entity
@Table(name = "passagers")
@Getter
@Setter
@AllArgsConstructor
public class Passager extends Utilisateur {

    @Column(name = "langue_preferee", length = 10)
    private String languePreferee = "fr";

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Theme theme = Theme.CLAIR;

    public Passager() {
        super();
        setRole(sn.transsenegal.enums.Role.PASSAGER);
    }
}