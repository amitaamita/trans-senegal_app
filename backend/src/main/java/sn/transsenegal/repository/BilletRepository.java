package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.enums.StatutBillet;

import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "billets". Un billet est créé quand une réservation est payée ;
 * il contient un QR code que le contrôleur scanne à la montée dans le bus.
 * Interface Spring Data JPA : les méthodes simples sont traduites en SQL par Spring
 * d'après leur nom ; les requêtes plus riches sont écrites avec @Query.
 * QUI L'UTILISE : BilletService, ControleService (scan), ReservationService,
 * TrajetDisponibiliteService (fin de trajet), AdminService (statistiques).
 */
public interface BilletRepository extends JpaRepository<Billet, Long> {

    // SELECT * FROM billets WHERE qr_code = ?   (le QR code est unique)
    Optional<Billet> findByQrCode(String qrCode);

    // Le billet d'une réservation : ... WHERE reservation_id = ?
    Optional<Billet> findByReservationId(Long reservationId);

    // Billet avec ce QR code ET ce statut : ... WHERE qr_code = ? AND statut = ?
    Optional<Billet> findByQrCodeAndStatut(String qrCode, StatutBillet statut);

    // true si ce QR code existe déjà (pour en générer un qui n'est pas en double).
    boolean existsByQrCode(String qrCode);

    // Nombre de billets dans un statut donné (ex. combien de billets UTILISE) pour les statistiques.
    long countByStatut(StatutBillet statut);

    // Billets d'un trajet dont le statut fait partie d'une liste.
    // Le nom se lit : billet → reservation → trajet → id, donc Spring fait les jointures
    // billets → reservations → trajets. SQL :
    //   SELECT b.* FROM billets b JOIN reservations r ON b.reservation_id = r.id
    //   WHERE r.trajet_id = ? AND b.statut IN (?, ?)
    // Utilisé à la fin d'un trajet : les billets VALIDE/CONFIRME non scannés passent en EXPIRE.
    java.util.List<Billet> findByReservation_Trajet_IdAndStatutIn(Long trajetId, java.util.Collection<StatutBillet> statuts);

    // Requête utilisée au contrôle quand on scanne ou tape un code (ControleService).
    // JOIN = aller chercher les colonnes d'une autre table grâce à la clé étrangère
    // (billets.reservation_id → reservations, reservations.trajet_id → trajets, etc.).
    // LEFT JOIN FETCH = faire la jointure ET charger tout de suite ces objets liés
    // (réservation, trajet, gares de départ/arrivée, compagnie, place, passager) en une seule requête,
    // au lieu de les charger un par un plus tard.
    // WHERE en clair : on accepte 3 façons de retrouver le billet,
    //   1) le QR code exact, 2) le code de la réservation exact,
    //   3) un QR code qui CONTIENT le texte saisi.
    // LOWER(TRIM(...)) = on ignore majuscules et espaces autour, pour tolérer une saisie imprécise.
    // Renvoie une liste car le critère 3 peut trouver plusieurs billets.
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

    // Même chargement complet que ci-dessus, mais on cherche UNIQUEMENT par le code
    // de la réservation, sans tenir compte des majuscules ni des espaces autour.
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
