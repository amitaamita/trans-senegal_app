package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Gare;

import java.util.List;
import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "gares" (ex. la Gare de Dakar a l'id 1, celle de Saint-Louis l'id 2).
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes ;
 * pour une requête plus libre on l'écrit nous-mêmes avec @Query.
 * QUI L'UTILISE : GareService, AdminService, DataInitializer, CompagnieEspaceController, TrajetAdminController.
 */
public interface GareRepository extends JpaRepository<Gare, Long> {

    // Gares d'une ville, sans tenir compte des majuscules ("dakar" = "Dakar").
    // SQL : SELECT * FROM gares WHERE UPPER(ville) = UPPER(?)
    List<Gare> findByVilleIgnoreCase(String ville);

    // Gares dont le nom CONTIENT le texte tapé : ... WHERE UPPER(nom) LIKE UPPER('%texte%')
    List<Gare> findByNomContainingIgnoreCase(String nom);

    // Requête écrite à la main en JPQL (le SQL de JPA, qui parle d'entités et non de tables).
    // En clair : « donne-moi les gares dont la ville contient le texte, en minuscules des deux côtés ».
    // Ex. ville = "thi" trouve la gare de "Thiès". :ville est remplacé par le paramètre @Param("ville").
    @Query("SELECT g FROM Gare g WHERE LOWER(g.ville) LIKE LOWER(CONCAT('%', :ville, '%'))")
    List<Gare> searchByVille(@Param("ville") String ville);

    // Une gare précise par son nom ET sa ville : ... WHERE nom = ? AND ville = ?
    // (le couple nom + ville est unique dans la table gares).
    Optional<Gare> findByNomAndVille(String nom, String ville);
}
