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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "places" : les sièges d'un véhicule (ex. place "A1", rangée 1, colonne 1).
 * Chaque place pointe vers son véhicule par la clé étrangère places.vehicule_id.
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : ReservationService, TrajetService, DataInitializer, CompagnieEspaceController.
 */
public interface PlaceRepository extends JpaRepository<Place, Long> {

    // Lit une place en VERROUILLANT sa ligne : SELECT * FROM places WHERE id = ? FOR UPDATE.
    // PESSIMISTIC_WRITE = « je bloque cette ligne jusqu'à la fin de ma transaction ».
    // Si deux passagers cliquent sur le siège A1 au même moment, la 2e requête attend ;
    // quand elle reprend, la 1re réservation existe déjà et la 2e est refusée.
    // C'est la protection contre la double vente d'une même place (ReservationService).
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Place p WHERE p.id = :id")
    Optional<Place> findByIdForUpdate(@Param("id") Long id);

    // Toutes les places d'un véhicule : ... WHERE vehicule_id = ?
    List<Place> findByVehicule_Id(Long vehiculeId);

    // Places d'un véhicule dans un statut donné : ... WHERE vehicule_id = ? AND statut = ?
    List<Place> findByVehicule_IdAndStatut(Long vehiculeId, StatutPlace statut);

    // Une place précise, seulement si elle appartient bien à ce véhicule
    // (... WHERE id = ? AND vehicule_id = ?) : empêche de choisir un siège d'un autre bus.
    Optional<Place> findByIdAndVehicule_Id(Long id, Long vehiculeId);

    // Requête écrite à la main : les places d'un véhicule dans un statut donné,
    // triées rangée par rangée puis colonne par colonne (comme le plan du bus).
    @Query("SELECT p FROM Place p WHERE p.vehicule.id = :vehiculeId AND p.statut = :statut ORDER BY p.rangee, p.colonne")
    List<Place> findPlacesByVehiculeAndStatut(@Param("vehiculeId") Long vehiculeId, @Param("statut") StatutPlace statut);

    // Nombre de places d'un véhicule dans un statut : SELECT COUNT(*) ... WHERE vehicule_id = ? AND statut = ?
    long countByVehicule_IdAndStatut(Long vehiculeId, StatutPlace statut);

    // Toutes les places d'un véhicule triées : ORDER BY rangee ASC, colonne ASC (pour dessiner le plan des sièges).
    List<Place> findByVehicule_IdOrderByRangeeAscColonneAsc(Long vehiculeId);
}