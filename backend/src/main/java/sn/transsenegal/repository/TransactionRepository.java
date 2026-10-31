package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Transaction;
import sn.transsenegal.enums.StatutTransaction;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    Optional<Transaction> findByReference(String reference);

    List<Transaction> findByReservationId(Long reservationId);

    boolean existsByReservation_IdAndStatut(Long reservationId, StatutTransaction statut);

    List<Transaction> findByStatut(StatutTransaction statut);

    long countByStatut(StatutTransaction statut);

    @Query("SELECT COALESCE(SUM(t.montant), 0) FROM Transaction t WHERE t.statut = :statut")
    BigDecimal sumMontantByStatut(@Param("statut") StatutTransaction statut);

    List<Transaction> findByReservation_Trajet_CompagnieId(Long compagnieId);
}
