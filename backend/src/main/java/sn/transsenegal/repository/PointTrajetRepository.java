package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.PointTrajet;

import java.util.List;

public interface PointTrajetRepository extends JpaRepository<PointTrajet, Long> {

    List<PointTrajet> findByTrajetIdOrderByOrdreAsc(Long trajetId);

    void deleteByTrajetId(Long trajetId);

    List<PointTrajet> findByTrajetId(Long trajetId);
}