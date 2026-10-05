package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Gare;

import java.util.List;
import java.util.Optional;

public interface GareRepository extends JpaRepository<Gare, Long> {

    List<Gare> findByVilleIgnoreCase(String ville);

    List<Gare> findByNomContainingIgnoreCase(String nom);

    @Query("SELECT g FROM Gare g WHERE LOWER(g.ville) LIKE LOWER(CONCAT('%', :ville, '%'))")
    List<Gare> searchByVille(@Param("ville") String ville);

    Optional<Gare> findByNomAndVille(String nom, String ville);
}
