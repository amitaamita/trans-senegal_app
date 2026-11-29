package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;

import java.time.LocalDateTime;
import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "trajets" (ex. le trajet DK-SL-001 pointe vers la gare 1 (Dakar)
 * par gare_depart_id et vers la gare 2 (Saint-Louis) par gare_arrivee_id).
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes ;
 * la recherche de trajets est écrite à la main avec @Query.
 * QUI L'UTILISE : TrajetService, ReservationService, PositionService, AdminService,
 * TrajetDisponibiliteService, DataInitializer et plusieurs contrôleurs (public, admin, compagnie, chauffeur).
 */
public interface TrajetRepository extends JpaRepository<Trajet, Long> {

    // LA recherche du passager : « Dakar → Thiès le 15 décembre ».
    // JOIN t.gareDepart gd = jointure avec la table gares grâce à trajets.gare_depart_id
    // (on a besoin de la VILLE de la gare, qui n'est pas dans la table trajets).
    // JOIN t.gareArrivee ga = 2e jointure avec gares, cette fois via gare_arrivee_id.
    // SQL équivalent :
    //   SELECT t.* FROM trajets t
    //   JOIN gares gd ON t.gare_depart_id = gd.id
    //   JOIN gares ga ON t.gare_arrivee_id = ga.id
    //   WHERE LOWER(gd.ville) = LOWER(?) AND LOWER(ga.ville) = LOWER(?)
    //     AND CAST(t.date_depart AS date) = CAST(? AS date) AND t.statut = ?
    // CAST(... AS date) garde seulement le jour (on ignore l'heure) : tous les départs de la journée.
    // Le statut est passé par TrajetService : PLANIFIE, pour ne proposer que les trajets pas encore partis.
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

    // Trajets d'une compagnie : SELECT * FROM trajets WHERE compagnie_id = ?
    // (le "_" = suivre la relation compagnie puis prendre son id, donc la colonne compagnie_id).
    List<Trajet> findByCompagnie_Id(Long compagnieId);

    // Nombre de trajets qui utilisent un véhicule : si > 0, on refuse de supprimer le véhicule
    // (CompagnieEspaceController), sinon les trajets pointeraient vers un véhicule disparu.
    long countByVehicule_Id(Long vehiculeId);

    List<Trajet> findByStatut(StatutTrajet statut);
    

    // Trajets qui partent de / arrivent à une gare : ... WHERE gare_depart_id = ? (ou gare_arrivee_id = ?)
    List<Trajet> findByGareDepart_Id(Long gareDepartId);

    List<Trajet> findByGareArrivee_Id(Long gareArriveeId);

    long countByStatut(StatutTrajet statut);

    // Trajets affectés à un chauffeur : ... WHERE chauffeur_id = ?
    // (chauffeur_id peut être NULL en base : ces trajets-là ne sont jamais renvoyés ici).
    List<Trajet> findByChauffeur_Id(Long chauffeurId);

    // Planning d'un véhicule ou d'un chauffeur, du départ le plus proche au plus lointain
    // (ORDER BY date_depart ASC) : sert à vérifier qu'ils ne sont pas pris sur deux trajets en même temps.
    List<Trajet> findByVehicule_IdOrderByDateDepartAsc(Long vehiculeId);

    List<Trajet> findByChauffeur_IdOrderByDateDepartAsc(Long chauffeurId);
}