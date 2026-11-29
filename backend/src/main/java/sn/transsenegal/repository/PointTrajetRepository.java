package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.PointTrajet;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "points_trajet" : les points (étapes) de l'itinéraire d'un trajet,
 * rangés dans l'ordre grâce à la colonne "ordre" (1, 2, 3...).
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : aucune classe pour l'instant (repository prêt pour l'affichage de l'itinéraire).
 */
public interface PointTrajetRepository extends JpaRepository<PointTrajet, Long> {

    // Les points d'un trajet dans l'ordre du parcours :
    // SELECT * FROM points_trajet WHERE trajet_id = ? ORDER BY ordre ASC
    List<PointTrajet> findByTrajetIdOrderByOrdreAsc(Long trajetId);

    // Supprime tous les points d'un trajet : DELETE FROM points_trajet WHERE trajet_id = ?
    // (une méthode deleteBy... doit être appelée dans une transaction).
    void deleteByTrajetId(Long trajetId);

    // Les points d'un trajet, sans ordre particulier.
    List<PointTrajet> findByTrajetId(Long trajetId);
}