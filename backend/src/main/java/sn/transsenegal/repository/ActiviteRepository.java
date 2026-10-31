package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Activite;

import java.util.List;

public interface ActiviteRepository extends JpaRepository<Activite, Long> {

    List<Activite> findTop20ByOrderByDateCreationDesc();
}
