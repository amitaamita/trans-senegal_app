package sn.transsenegal.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.enums.TypeVehicule;

import java.util.List;
import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "vehicules" (les bus et cars d'une compagnie, ex. immatriculation "DK-1234-AB").
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : VehiculeService, AdminService, TrajetDisponibiliteService, DataInitializer,
 * CompagnieEspaceController, TrajetAdminController.
 */
public interface VehiculeRepository extends JpaRepository<Vehicule, Long> {

    // SELECT * FROM vehicules WHERE immatriculation = ?  (l'immatriculation est UNIQUE)
    Optional<Vehicule> findByImmatriculation(String immatriculation);

    // true si l'immatriculation existe déjà : on refuse d'enregistrer deux fois le même véhicule.
    boolean existsByImmatriculation(String immatriculation);

    // Véhicules d'une compagnie : ... WHERE compagnie_id = ?
    List<Vehicule> findByCompagnie_Id(Long compagnieId);

    // Véhicules d'un type (ex. BUS) : ... WHERE type = 'BUS' (le type est stocké en texte).
    List<Vehicule> findByType(TypeVehicule type);

    // Les deux critères à la fois : ... WHERE compagnie_id = ? AND type = ?
    List<Vehicule> findByCompagnie_IdAndType(Long compagnieId, TypeVehicule type);

    // Lit un véhicule en verrouillant sa ligne : SELECT ... WHERE id = ? FOR UPDATE.
    // Une 2e requête sur ce véhicule attend la fin de la transaction en cours.
    // Pourquoi : éviter que le même véhicule soit affecté à deux trajets en même temps
    // (utilisé dans TrajetDisponibiliteService.verifierDisponibilite).
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from Vehicule v where v.id = :id")
    Optional<Vehicule> findByIdForUpdate(@Param("id") Long id);
}