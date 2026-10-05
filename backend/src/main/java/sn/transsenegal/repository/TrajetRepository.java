package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;

import java.time.LocalDateTime;
import java.util.List;

public interface TrajetRepository extends JpaRepository<Trajet, Long> {

    @Query("SELECT t FROM Trajet t " +
           "JOIN t.gareDepart gd " +
           "JOIN t.gareArrivee ga " +
           "WHERE LOWER(gd.ville) = LOWER(:villeDepart) " +
           "AND LOWER(ga.ville) = LOWER(:villeArrivee) " +
           "AND CAST(t.dateDepart AS date) = CAST(:dateDepart AS date) " +
           "AND t.statut = :statut")
    List<Trajet> rechercherTrajets(@Param("villeDepart") String villeDepart,
                                    @Param("villeArrivee") String villeArrivee,
                                    @Param("dateDepart") LocalDateTime dateDepart,
                                    @Param("statut") StatutTrajet statut);

    List<Trajet> findByCompagnie_Id(Long compagnieId);

    long countByVehicule_Id(Long vehiculeId);

    List<Trajet> findByStatut(StatutTrajet statut);
    

    List<Trajet> findByGareDepart_Id(Long gareDepartId);

    List<Trajet> findByGareArrivee_Id(Long gareArriveeId);

    long countByStatut(StatutTrajet statut);

    List<Trajet> findByChauffeur_Id(Long chauffeurId);

    List<Trajet> findByVehicule_IdOrderByDateDepartAsc(Long vehiculeId);

    List<Trajet> findByChauffeur_IdOrderByDateDepartAsc(Long chauffeurId);
}