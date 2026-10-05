package sn.transsenegal.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Chauffeur;

import java.util.List;
import java.util.Optional;

public interface ChauffeurRepository extends JpaRepository<Chauffeur, Long> {

    Optional<Chauffeur> findByEmail(String email);

    Optional<Chauffeur> findByTelephone(String telephone);

    boolean existsByEmail(String email);

    boolean existsByTelephone(String telephone);

    boolean existsByNumeroPermis(String numeroPermis);

    List<Chauffeur> findByCompagnie_IdAndDisponibleTrue(Long compagnieId);
    List<Chauffeur> findByCompagnie_Id(Long compagnieId);
    List<Chauffeur> findByDisponibleTrue();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Chauffeur c where c.id = :id")
    Optional<Chauffeur> findByIdForUpdate(@Param("id") Long id);
}