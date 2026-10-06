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
}
