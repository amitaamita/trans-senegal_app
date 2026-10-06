package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.PositionBus;

import java.util.List;

public interface PositionBusRepository extends JpaRepository<PositionBus, Long> {

    List<PositionBus> findByTrajetIdOrderByTimestampDesc(Long trajetId);

    List<PositionBus> findTop10ByTrajetIdOrderByTimestampDesc(Long trajetId);

    void deleteByTrajetId(Long trajetId);

    long countByTrajetId(Long trajetId);
}
