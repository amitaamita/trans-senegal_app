package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Place;
import sn.transsenegal.enums.StatutPlace;

import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;

public interface PlaceRepository extends JpaRepository<Place, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Place p WHERE p.id = :id")
    Optional<Place> findByIdForUpdate(@Param("id") Long id);

    List<Place> findByVehicule_Id(Long vehiculeId);

    List<Place> findByVehicule_IdAndStatut(Long vehiculeId, StatutPlace statut);

    Optional<Place> findByIdAndVehicule_Id(Long id, Long vehiculeId);

    @Query("SELECT p FROM Place p WHERE p.vehicule.id = :vehiculeId AND p.statut = :statut ORDER BY p.rangee, p.colonne")
    List<Place> findPlacesByVehiculeAndStatut(@Param("vehiculeId") Long vehiculeId, @Param("statut") StatutPlace statut);

    long countByVehicule_IdAndStatut(Long vehiculeId, StatutPlace statut);

    List<Place> findByVehicule_IdOrderByRangeeAscColonneAsc(Long vehiculeId);
}