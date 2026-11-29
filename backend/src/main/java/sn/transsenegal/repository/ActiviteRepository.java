package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Activite;

import java.util.List;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à la table "activites" : le journal des dernières actions
 * (ex. « nouvelle réservation », « trajet créé ») affiché sur le tableau de bord.
 *
 * C'EST QUOI UN REPOSITORY (Spring Data JPA) ?
 * C'est seulement une interface : on n'écrit pas le code ni le SQL.
 * En héritant de JpaRepository<Activite, Long>, on reçoit gratuitement
 * save(), findById(), findAll(), deleteById(), count()...
 * (Activite = l'entité gérée, Long = le type de sa clé primaire id).
 * Pour les autres méthodes, Spring lit leur NOM et fabrique le SQL tout seul.
 *
 * QUI L'UTILISE : ActiviteService (enregistre et lit les activités).
 */
public interface ActiviteRepository extends JpaRepository<Activite, Long> {

    // Les 20 activités les plus récentes.
    // Nom lu par Spring : Top20 = LIMIT 20, OrderByDateCreationDesc = ORDER BY date_creation DESC.
    // SQL équivalent : SELECT * FROM activites ORDER BY date_creation DESC LIMIT 20
    List<Activite> findTop20ByOrderByDateCreationDesc();
}
