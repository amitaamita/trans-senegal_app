package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Compagnie;

import java.util.Optional;

public interface CompagnieRepository extends JpaRepository<Compagnie, Long> {

    Optional<Compagnie> findByEmail(String email);

    Optional<Compagnie> findByTelephone(String telephone);

    Optional<Compagnie> findByNomCompagnie(String nomCompagnie);

    boolean existsByEmail(String email);

    boolean existsByTelephone(String telephone);
}