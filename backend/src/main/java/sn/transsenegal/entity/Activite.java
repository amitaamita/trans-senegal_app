package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "activites")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Activite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String type;

    @Column(nullable = false, length = 500)
    private String message;

    @Column(nullable = false)
    private LocalDateTime dateCreation;

    @Column(length = 255)
    private String utilisateurEmail;

    @Column(length = 255)
    private String utilisateurNom;

    @PrePersist
    private void onCreate() {
        this.dateCreation = LocalDateTime.now();
    }
}
