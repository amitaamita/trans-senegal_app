package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.ControleBillet;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "controle_billets" : l'historique des scans de billets
 * (chaque fois qu'un contrôleur scanne un QR code, une ligne est ajoutée, valide ou non).
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : ControleService.
 */
public interface ControleBilletRepository extends JpaRepository<ControleBillet, Long> {

    // Tous les scans d'un billet. "BilletId" = la propriété billet puis son id,
    // donc SQL : SELECT * FROM controle_billets WHERE billet_id = ?
    List<ControleBillet> findByBilletId(Long billetId);

    // Tous les scans faits par une compagnie : ... WHERE compagnie_id = ?
    List<ControleBillet> findByCompagnieId(Long compagnieId);

    // Scans d'un billet, du plus récent au plus ancien : ... WHERE billet_id = ? ORDER BY date_controle DESC
    List<ControleBillet> findByBilletIdOrderByDateControleDesc(Long billetId);

    // Nombre de scans d'une compagnie : SELECT COUNT(*) ... WHERE compagnie_id = ?
    long countByCompagnieId(Long compagnieId);
}