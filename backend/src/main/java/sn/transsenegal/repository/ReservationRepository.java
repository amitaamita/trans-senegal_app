package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.enums.StatutReservation;
import jakarta.persistence.LockModeType;

import java.time.LocalDateTime;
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

        @Query("SELECT COUNT(r) FROM Reservation r WHERE r.trajet.id = :trajetId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        long countActiveByTrajetId(@Param("trajetId") Long trajetId,
                       @Param("confirmee") StatutReservation confirmee,
                       @Param("enAttente") StatutReservation enAttente,
                       @Param("maintenant") LocalDateTime maintenant);

        @Query("SELECT CASE WHEN COUNT(r) > 0 THEN true ELSE false END FROM Reservation r " +
            "WHERE r.trajet.id = :trajetId AND r.place.id = :placeId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        boolean existsActiveForSeat(@Param("trajetId") Long trajetId,
                    @Param("placeId") Long placeId,
                    @Param("confirmee") StatutReservation confirmee,
                    @Param("enAttente") StatutReservation enAttente,
                    @Param("maintenant") LocalDateTime maintenant);

        @Query("SELECT r FROM Reservation r WHERE r.trajet.id = :trajetId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        List<Reservation> findActiveByTrajetId(@Param("trajetId") Long trajetId,
                           @Param("confirmee") StatutReservation confirmee,
                           @Param("enAttente") StatutReservation enAttente,
                           @Param("maintenant") LocalDateTime maintenant);

        @Query("SELECT CASE WHEN COUNT(r) > 0 THEN true ELSE false END FROM Reservation r " +
            "WHERE r.trajet.id = :trajetId AND r.place.id = :placeId AND r.id <> :reservationId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        boolean existsOtherActiveForSeat(@Param("trajetId") Long trajetId,
                         @Param("placeId") Long placeId,
                         @Param("reservationId") Long reservationId,
                         @Param("confirmee") StatutReservation confirmee,
                         @Param("enAttente") StatutReservation enAttente,
                         @Param("maintenant") LocalDateTime maintenant);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("SELECT r FROM Reservation r WHERE r.statut = :statut AND r.dateExpiration <= :dateExpiration")
        List<Reservation> findExpiredForUpdate(@Param("statut") StatutReservation statut,
                                               @Param("dateExpiration") LocalDateTime dateExpiration);

    List<Reservation> findByTrajetId(Long trajetId);

    boolean existsByTrajet_IdAndPlace_Id(Long trajetId, Long placeId);

    boolean existsByTrajet_IdAndPlace_IdAndStatut(Long trajetId, Long placeId, StatutReservation statut);

    long countByTrajetCompagnieId(Long compagnieId);

    long countByStatut(StatutReservation statut);
    List<Reservation> findByTrajet_Compagnie_Id(Long compagnieId);

    Optional<Reservation> findByCode(String code);

    @Query("SELECT r FROM Reservation r LEFT JOIN FETCH r.trajet t LEFT JOIN FETCH t.gareDepart LEFT JOIN FETCH t.gareArrivee LEFT JOIN FETCH t.compagnie LEFT JOIN FETCH t.vehicule LEFT JOIN FETCH r.place p LEFT JOIN FETCH p.vehicule LEFT JOIN FETCH r.passager WHERE LOWER(TRIM(r.code)) = LOWER(TRIM(:code))")
    Optional<Reservation> findByCodeWithDetails(@Param("code") String code);

    @Query("SELECT r FROM Reservation r LEFT JOIN FETCH r.trajet t LEFT JOIN FETCH t.gareDepart LEFT JOIN FETCH t.gareArrivee LEFT JOIN FETCH t.compagnie LEFT JOIN FETCH t.vehicule LEFT JOIN FETCH r.place p LEFT JOIN FETCH p.vehicule WHERE r.id = :id")
    java.util.Optional<Reservation> findReservationWithDetails(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Reservation r WHERE r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") Long id);
}