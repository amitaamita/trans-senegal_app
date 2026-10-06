package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Transaction;
import sn.transsenegal.enums.StatutTransaction;

import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    Optional<Transaction> findByReference(String reference);

    List<Transaction> findByReservationId(Long reservationId);

    List<Transaction> findByStatut(StatutTransaction statut);

    long countByStatut(StatutTransaction statut);

    List<Transaction> findByReservation_Trajet_CompagnieId(Long compagnieId);
}