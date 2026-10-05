package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Reservation;

import java.util.List;
import java.util.Optional;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    @Query("SELECT r FROM Reservation r WHERE r.passager.id = :passagerId ORDER BY r.dateReservation DESC")
    List<Reservation> findByPassagerId(@Param("passagerId") Long passagerId);

    @Query("SELECT r FROM Reservation r WHERE r.trajet.id = :trajetId AND r.place.id = :placeId")
    List<Reservation> findByTrajetIdAndPlaceId(@Param("trajetId") Long trajetId, @Param("placeId") Long placeId);

    @Query("SELECT r FROM Reservation r WHERE r.trajet.vehicule.id = :vehiculeId AND r.trajet.id = :trajetId")
    List<Reservation> findByTrajetIdAndVehiculeId(@Param("trajetId") Long trajetId, @Param("vehiculeId") Long vehiculeId);

    long countByTrajetId(Long trajetId);

    List<Reservation> findByTrajetId(Long trajetId);

    boolean existsByTrajet_IdAndPlace_Id(Long trajetId, Long placeId);

    long countByTrajetCompagnieId(Long compagnieId);
    List<Reservation> findByTrajet_Compagnie_Id(Long compagnieId);

    @Query("SELECT r FROM Reservation r LEFT JOIN FETCH r.trajet t LEFT JOIN FETCH t.gareDepart LEFT JOIN FETCH t.gareArrivee LEFT JOIN FETCH t.compagnie LEFT JOIN FETCH r.place p LEFT JOIN FETCH p.vehicule WHERE r.id = :id")
    java.util.Optional<Reservation> findReservationWithDetails(@Param("id") Long id);
}