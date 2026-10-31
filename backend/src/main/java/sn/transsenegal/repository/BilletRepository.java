package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.enums.StatutBillet;

import java.util.Optional;

public interface BilletRepository extends JpaRepository<Billet, Long> {

    Optional<Billet> findByQrCode(String qrCode);

    Optional<Billet> findByReservationId(Long reservationId);

    Optional<Billet> findByQrCodeAndStatut(String qrCode, StatutBillet statut);

    boolean existsByQrCode(String qrCode);

    long countByStatut(StatutBillet statut);

    java.util.List<Billet> findByReservation_Trajet_IdAndStatutIn(Long trajetId, java.util.Collection<StatutBillet> statuts);

    @org.springframework.data.jpa.repository.Query("SELECT b FROM Billet b " +
           "LEFT JOIN FETCH b.reservation r " +
           "LEFT JOIN FETCH r.trajet t " +
           "LEFT JOIN FETCH t.gareDepart " +
           "LEFT JOIN FETCH t.gareArrivee " +
           "LEFT JOIN FETCH t.compagnie " +
           "LEFT JOIN FETCH r.place " +
           "LEFT JOIN FETCH r.passager " +
           "WHERE LOWER(TRIM(b.qrCode)) = LOWER(TRIM(:code)) " +
           "   OR LOWER(TRIM(r.code)) = LOWER(TRIM(:code)) " +
           "   OR LOWER(b.qrCode) LIKE LOWER(CONCAT('%', TRIM(:code), '%'))")
    java.util.List<Billet> findByCodeOrQrCode(@org.springframework.data.repository.query.Param("code") String code);

    @org.springframework.data.jpa.repository.Query("SELECT b FROM Billet b " +
           "LEFT JOIN FETCH b.reservation r " +
           "LEFT JOIN FETCH r.trajet t " +
           "LEFT JOIN FETCH t.gareDepart " +
           "LEFT JOIN FETCH t.gareArrivee " +
           "LEFT JOIN FETCH t.compagnie " +
           "LEFT JOIN FETCH r.place " +
           "LEFT JOIN FETCH r.passager " +
           "WHERE LOWER(TRIM(r.code)) = LOWER(TRIM(:code))")
    Optional<Billet> findByReservationCode(@org.springframework.data.repository.query.Param("code") String code);
}
