package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.ResultatControle;

import java.time.LocalDateTime;

@Entity
@Table(name = "controle_billets")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ControleBillet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "date_controle", nullable = false)
    private LocalDateTime dateControle;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private ResultatControle resultat;

    @Column(length = 500)
    private String message;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "billet_id", nullable = false)
    private Billet billet;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id", nullable = false)
    private Compagnie compagnie;
}