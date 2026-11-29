package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.PositionBus;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "positions_bus" : les positions GPS successives d'un bus
 * pendant un trajet (latitude, longitude, heure). C'est ce qui permet le suivi en direct.
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : PositionService (enregistre/lit les positions) et TrajetService.
 */
public interface PositionBusRepository extends JpaRepository<PositionBus, Long> {

    // Toutes les positions d'un trajet, la plus récente en premier :
    // SELECT * FROM positions_bus WHERE trajet_id = ? ORDER BY timestamp DESC
    // Le premier élément de la liste = la dernière position connue du bus.
    List<PositionBus> findByTrajetIdOrderByTimestampDesc(Long trajetId);

    // Pareil mais seulement les 10 dernières (Top10 = LIMIT 10).
    List<PositionBus> findTop10ByTrajetIdOrderByTimestampDesc(Long trajetId);

    // Efface l'historique GPS d'un trajet : DELETE FROM positions_bus WHERE trajet_id = ?
    void deleteByTrajetId(Long trajetId);

    // Nombre de positions enregistrées pour un trajet.
    long countByTrajetId(Long trajetId);
}
