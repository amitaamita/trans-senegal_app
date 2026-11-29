package sn.transsenegal.entity;

import jakarta.persistence.*;
import lombok.*;
import sn.transsenegal.enums.ResultatControle;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Garde une trace de chaque scan de billet à l'embarquement : quand, par quelle compagnie,
 * avec quel résultat (billet valide, déjà utilisé...).
 * C'est un HISTORIQUE : un même billet peut avoir plusieurs lignes (ex. scanné deux fois).
 * Table SQL créée : « controle_billets ».
 * QUI L'UTILISE : ControleService, appelé par ControleController (POST /api/controle/scan),
 * enregistre une ligne à chaque scan.
 */
@Entity
@Table(name = "controle_billets")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ControleBillet {

    // CLÉ PRIMAIRE, numéro donné automatiquement par PostgreSQL (IDENTITY).
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "date_controle", nullable = false)
    private LocalDateTime dateControle;

    // Résultat du scan, stocké en texte (@Enumerated STRING).
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private ResultatControle resultat;

    // Message affiché lors du scan. Facultatif (peut être NULL).
    @Column(length = 500)
    private String message;

    // CLÉ ÉTRANGÈRE billet_id (obligatoire) → billets.id. PLUSIEURS contrôles pour UN billet.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "billet_id", nullable = false)
    private Billet billet;

    // CLÉ ÉTRANGÈRE compagnie_id (obligatoire) → compagnies.id : la compagnie qui a scanné.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compagnie_id", nullable = false)
    private Compagnie compagnie;
}