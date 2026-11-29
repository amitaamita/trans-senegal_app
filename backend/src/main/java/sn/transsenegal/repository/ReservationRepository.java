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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "reservations" : qui (passager_id) a réservé quelle place (place_id)
 * sur quel trajet (trajet_id). C'est le cœur de l'application et le point sensible :
 * une même place ne doit jamais être vendue deux fois sur un même trajet.
 * Interface Spring Data JPA : Spring écrit le SQL des méthodes simples d'après leur nom ;
 * les requêtes métier (réservations « actives », verrous) sont écrites avec @Query en JPQL.
 *
 * NOTION CLÉ : une réservation est « ACTIVE » (elle occupe la place) si
 *   - elle est CONFIRMEE (payée), OU
 *   - elle est EN_ATTENTE et son délai de paiement n'est pas encore dépassé
 *     (date_expiration > maintenant ; la place est bloquée 10 min).
 * Une réservation EN_ATTENTE dont le délai est passé ne bloque plus la place,
 * même avant que la tâche automatique ne la passe en EXPIREE.
 *
 * QUI L'UTILISE : ReservationService, PaiementService, BilletService, ControleService,
 * TrajetService, AdminService, ReservationController, TrajetPublicController, CompagnieEspaceController.
 */
public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    // Historique d'un passager, la plus récente en premier.
    // SQL : SELECT * FROM reservations WHERE passager_id = ? ORDER BY date_reservation DESC
    @Query("SELECT r FROM Reservation r WHERE r.passager.id = :passagerId ORDER BY r.dateReservation DESC")
    List<Reservation> findByPassagerId(@Param("passagerId") Long passagerId);

    // Toutes les réservations (quel que soit leur statut) d'une place précise sur un trajet :
    // ... WHERE trajet_id = ? AND place_id = ?
    @Query("SELECT r FROM Reservation r WHERE r.trajet.id = :trajetId AND r.place.id = :placeId")
    List<Reservation> findByTrajetIdAndPlaceId(@Param("trajetId") Long trajetId, @Param("placeId") Long placeId);

    // Réservations d'un trajet, en vérifiant aussi le véhicule du trajet.
    // r.trajet.vehicule.id oblige JPA à faire une jointure reservations → trajets
    // pour lire trajets.vehicule_id.
    @Query("SELECT r FROM Reservation r WHERE r.trajet.vehicule.id = :vehiculeId AND r.trajet.id = :trajetId")
    List<Reservation> findByTrajetIdAndVehiculeId(@Param("trajetId") Long trajetId, @Param("vehiculeId") Long vehiculeId);

    // Nombre total de réservations d'un trajet (tous statuts) : SELECT COUNT(*) ... WHERE trajet_id = ?
    // Si > 0, CompagnieEspaceController refuse de modifier le trajet.
    long countByTrajetId(Long trajetId);

    // Nombre de réservations ACTIVES d'un trajet (voir la notion en haut du fichier).
    // Sert à calculer les places restantes affichées au public (TrajetPublicController).
    // Les statuts et l'heure actuelle sont passés en paramètres (:confirmee, :enAttente, :maintenant).
        @Query("SELECT COUNT(r) FROM Reservation r WHERE r.trajet.id = :trajetId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        long countActiveByTrajetId(@Param("trajetId") Long trajetId,
                       @Param("confirmee") StatutReservation confirmee,
                       @Param("enAttente") StatutReservation enAttente,
                       @Param("maintenant") LocalDateTime maintenant);

        // « Cette place est-elle déjà prise sur ce trajet ? » → true / false.
        // CASE WHEN COUNT(r) > 0 THEN true ELSE false END = transforme le nombre trouvé en vrai/faux.
        // Appelée par ReservationService juste APRÈS avoir verrouillé la place (PlaceRepository.findByIdForUpdate) :
        // si true, la réservation est refusée (« Cette place n'est plus disponible »).
        // Aussi utilisée par TrajetService pour colorer le plan des sièges.
        @Query("SELECT CASE WHEN COUNT(r) > 0 THEN true ELSE false END FROM Reservation r " +
            "WHERE r.trajet.id = :trajetId AND r.place.id = :placeId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        boolean existsActiveForSeat(@Param("trajetId") Long trajetId,
                    @Param("placeId") Long placeId,
                    @Param("confirmee") StatutReservation confirmee,
                    @Param("enAttente") StatutReservation enAttente,
                    @Param("maintenant") LocalDateTime maintenant);

        // La liste des réservations ACTIVES d'un trajet (même condition que ci-dessus),
        // utilisée par CompagnieEspaceController pour marquer les sièges déjà réservés sur le plan du bus.
        @Query("SELECT r FROM Reservation r WHERE r.trajet.id = :trajetId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        List<Reservation> findActiveByTrajetId(@Param("trajetId") Long trajetId,
                           @Param("confirmee") StatutReservation confirmee,
                           @Param("enAttente") StatutReservation enAttente,
                           @Param("maintenant") LocalDateTime maintenant);

        // Comme existsActiveForSeat, mais en ignorant UNE réservation (r.id <> :reservationId, "<>" = différent de).
        // Utilisée quand une réservation expire ou est annulée : y a-t-il une AUTRE réservation
        // active sur ce siège ? Si non, on peut remettre la place en LIBRE.
        @Query("SELECT CASE WHEN COUNT(r) > 0 THEN true ELSE false END FROM Reservation r " +
            "WHERE r.trajet.id = :trajetId AND r.place.id = :placeId AND r.id <> :reservationId AND " +
            "(r.statut = :confirmee OR (r.statut = :enAttente AND r.dateExpiration > :maintenant))")
        boolean existsOtherActiveForSeat(@Param("trajetId") Long trajetId,
                         @Param("placeId") Long placeId,
                         @Param("reservationId") Long reservationId,
                         @Param("confirmee") StatutReservation confirmee,
                         @Param("enAttente") StatutReservation enAttente,
                         @Param("maintenant") LocalDateTime maintenant);

        // Les réservations encore EN_ATTENTE dont le délai est dépassé (date_expiration <= maintenant),
        // lues AVEC verrou : SELECT ... WHERE statut = 'EN_ATTENTE' AND date_expiration <= ? FOR UPDATE.
        // Appelée toutes les 30 secondes par une tâche automatique (@Scheduled dans ReservationService)
        // qui les passe en EXPIREE et libère la place.
        // Le verrou empêche qu'un paiement de la même réservation se fasse pendant qu'on l'expire.
        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("SELECT r FROM Reservation r WHERE r.statut = :statut AND r.dateExpiration <= :dateExpiration")
        List<Reservation> findExpiredForUpdate(@Param("statut") StatutReservation statut,
                                               @Param("dateExpiration") LocalDateTime dateExpiration);

    // Méthodes simples dont Spring écrit le SQL d'après le nom :
    // findByTrajetId : ... WHERE trajet_id = ?
    List<Reservation> findByTrajetId(Long trajetId);

    // true s'il existe une réservation (tous statuts) pour ce trajet et cette place.
    boolean existsByTrajet_IdAndPlace_Id(Long trajetId, Long placeId);

    // Pareil mais pour un statut précis. Ex. avec CONFIRMEE : la place est vendue → affichée OCCUPEE.
    boolean existsByTrajet_IdAndPlace_IdAndStatut(Long trajetId, Long placeId, StatutReservation statut);

    // Nombre de réservations d'une compagnie : jointure reservations → trajets, WHERE trajets.compagnie_id = ?
    long countByTrajetCompagnieId(Long compagnieId);

    // Nombre de réservations dans un statut (statistiques), puis liste des réservations d'une compagnie.
    long countByStatut(StatutReservation statut);
    List<Reservation> findByTrajet_Compagnie_Id(Long compagnieId);

    // Une réservation par son code (le code donné au passager) : ... WHERE code = ?
    Optional<Reservation> findByCode(String code);

    // Réservation retrouvée par son code, avec TOUT ce qu'il faut pour l'afficher,
    // chargé en une seule requête grâce aux LEFT JOIN FETCH :
    // trajet, ses gares de départ et d'arrivée, sa compagnie, son véhicule,
    // la place (et le véhicule de la place) et le passager.
    // JOIN = suivre une clé étrangère (ex. reservations.trajet_id → trajets.id) pour lire l'autre table.
    // LEFT = garder la réservation même si un lien est vide (ex. pas de véhicule).
    // FETCH = remplir tout de suite ces objets, au lieu de les charger plus tard un par un.
    // LOWER(TRIM(...)) : on ignore majuscules et espaces autour du code saisi.
    // Utilisée par ControleService (contrôle par code de réservation).
    @Query("SELECT r FROM Reservation r LEFT JOIN FETCH r.trajet t LEFT JOIN FETCH t.gareDepart LEFT JOIN FETCH t.gareArrivee LEFT JOIN FETCH t.compagnie LEFT JOIN FETCH t.vehicule LEFT JOIN FETCH r.place p LEFT JOIN FETCH p.vehicule LEFT JOIN FETCH r.passager WHERE LOWER(TRIM(r.code)) = LOWER(TRIM(:code))")
    Optional<Reservation> findByCodeWithDetails(@Param("code") String code);

    // Même chargement complet, mais par l'id de la réservation (sans le passager).
    // Utilisée par ReservationService et BilletService pour afficher le détail d'une réservation / d'un billet.
    @Query("SELECT r FROM Reservation r LEFT JOIN FETCH r.trajet t LEFT JOIN FETCH t.gareDepart LEFT JOIN FETCH t.gareArrivee LEFT JOIN FETCH t.compagnie LEFT JOIN FETCH t.vehicule LEFT JOIN FETCH r.place p LEFT JOIN FETCH p.vehicule WHERE r.id = :id")
    java.util.Optional<Reservation> findReservationWithDetails(@Param("id") Long id);

    // Lit une réservation en VERROUILLANT sa ligne : SELECT * FROM reservations WHERE id = ? FOR UPDATE.
    // Une 2e requête sur la même réservation attend la fin de la transaction en cours.
    // Utilisée au paiement (PaiementService) et à l'annulation (ReservationService) :
    // ainsi on ne peut pas payer et annuler/expirer la même réservation en même temps.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Reservation r WHERE r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") Long id);
}