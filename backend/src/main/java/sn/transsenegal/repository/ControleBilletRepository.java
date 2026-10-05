package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.ControleBillet;

import java.util.List;

public interface ControleBilletRepository extends JpaRepository<ControleBillet, Long> {

    List<ControleBillet> findByBilletId(Long billetId);

    List<ControleBillet> findByCompagnieId(Long compagnieId);

    List<ControleBillet> findByBilletIdOrderByDateControleDesc(Long billetId);

    long countByCompagnieId(Long compagnieId);
}