package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "administrateurs")
@Getter
@Setter
@AllArgsConstructor
public class Administrateur extends Utilisateur {

    @Column(name = "niveau_acces", nullable = false, length = 50)
    private String niveauAcces = "SUPER";

    public Administrateur() {
        super();
        setRole(sn.transsenegal.enums.Role.ADMINISTRATEUR);
    }
}