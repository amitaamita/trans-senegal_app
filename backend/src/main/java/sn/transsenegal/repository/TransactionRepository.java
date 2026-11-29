package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Transaction;
import sn.transsenegal.enums.StatutTransaction;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "transactions" : les paiements (simulés) Wave / Orange Money.
 * Chaque transaction pointe vers sa réservation par transactions.reservation_id.
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : PaiementService, ReservationService, AdminService (revenus), CompagnieEspaceController.
 */
public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    // Une transaction par sa référence (unique) : ... WHERE reference = ?
    Optional<Transaction> findByReference(String reference);

    // Les paiements d'une réservation : ... WHERE reservation_id = ?
    List<Transaction> findByReservationId(Long reservationId);

    // true si la réservation a déjà une transaction dans ce statut (ex. EFFECTUEE) :
    // permet de savoir si la réservation a déjà été payée (utilisé dans ReservationService).
    boolean existsByReservation_IdAndStatut(Long reservationId, StatutTransaction statut);

    // Transactions dans un statut donné, et leur nombre (statistiques).
    List<Transaction> findByStatut(StatutTransaction statut);

    long countByStatut(StatutTransaction statut);

    // Total d'argent des transactions dans un statut (ex. EFFECTUEE = chiffre d'affaires).
    // SUM(t.montant) additionne la colonne montant. S'il n'y a aucune ligne, SUM renvoie NULL :
    // COALESCE(..., 0) remplace ce NULL par 0 pour que le tableau de bord affiche « 0 FCFA ».
    @Query("SELECT COALESCE(SUM(t.montant), 0) FROM Transaction t WHERE t.statut = :statut")
    BigDecimal sumMontantByStatut(@Param("statut") StatutTransaction statut);

    // Transactions d'une compagnie. Le nom se lit transaction → reservation → trajet → compagnie id,
    // donc Spring fait deux jointures :
    //   SELECT tr.* FROM transactions tr
    //   JOIN reservations r ON tr.reservation_id = r.id
    //   JOIN trajets t ON r.trajet_id = t.id
    //   WHERE t.compagnie_id = ?
    List<Transaction> findByReservation_Trajet_CompagnieId(Long compagnieId);
}
