package sn.transsenegal.entity;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;
import sn.transsenegal.enums.Role;

import java.time.LocalDateTime;

@Entity
@Table(name = "utilisateurs", uniqueConstraints = {
    @UniqueConstraint(columnNames = "email"),
    @UniqueConstraint(columnNames = "telephone")
})
@Inheritance(strategy = InheritanceType.JOINED)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Utilisateur {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String nom;

    @Column(nullable = false, length = 100)
    private String prenom;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(nullable = false, unique = true, length = 20)
    private String telephone;

    @Column(length = 300)
    private String adresse;

    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(name = "mot_de_passe", nullable = false, length = 255)
    private String motDePasse;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @Column(nullable = false)
    private Boolean actif = true;

    @Column(name = "date_creation", nullable = false, updatable = false)
    private LocalDateTime dateCreation = LocalDateTime.now();

    public void setTelephone(String telephone) {
        this.telephone = normaliserTelephone(telephone);
    }

    // Même format partout : +221 suivi des 9 chiffres (77 123 45 67 -> +221771234567)
    public static String normaliserTelephone(String telephone) {
        if (telephone == null) return null;
        String chiffres = telephone.replaceAll("\\D", "");
        if (chiffres.length() == 9) return "+221" + chiffres;
        if (chiffres.length() == 12 && chiffres.startsWith("221")) return "+" + chiffres;
        return telephone.trim();
    }
}