package sn.transsenegal.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sn.transsenegal.entity.Chauffeur;

import java.util.List;
import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès aux chauffeurs (table "chauffeurs", jointe à "utilisateurs" par l'héritage JOINED).
 * Chaque chauffeur appartient à une compagnie (colonne chauffeurs.compagnie_id).
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : ChauffeurService, AuthService, AdminService, TrajetDisponibiliteService,
 * ChauffeurEspaceController, CompagnieEspaceController, TrajetAdminController.
 */
public interface ChauffeurRepository extends JpaRepository<Chauffeur, Long> {

    // Recherches et vérifications de doublons (email, téléphone, numéro de permis) :
    // findByXxx = SELECT ... WHERE xxx = ? ; existsByXxx = true/false.
    Optional<Chauffeur> findByEmail(String email);

    Optional<Chauffeur> findByTelephone(String telephone);

    boolean existsByEmail(String email);

    boolean existsByTelephone(String telephone);

    boolean existsByNumeroPermis(String numeroPermis);

    // Le "_" dit à Spring de suivre la relation : Compagnie_Id = la colonne compagnie_id.
    // findByCompagnie_IdAndDisponibleTrue : SELECT ... WHERE compagnie_id = ? AND disponible = true
    //   → les chauffeurs libres d'une compagnie (ceux qu'on peut affecter à un trajet).
    // findByCompagnie_Id : tous les chauffeurs d'une compagnie.
    // findByDisponibleTrue : tous les chauffeurs libres, toutes compagnies confondues.
    List<Chauffeur> findByCompagnie_IdAndDisponibleTrue(Long compagnieId);
    List<Chauffeur> findByCompagnie_Id(Long compagnieId);
    List<Chauffeur> findByDisponibleTrue();

    // Lit un chauffeur ET verrouille sa ligne (verrou pessimiste).
    // @Lock(PESSIMISTIC_WRITE) ajoute "FOR UPDATE" : SELECT ... FROM chauffeurs WHERE id = ? FOR UPDATE
    // Tant que la transaction n'est pas finie, une 2e requête qui veut la même ligne doit ATTENDRE.
    // Pourquoi : si deux personnes affectent en même temps le même chauffeur à deux trajets,
    // la 2e attend que la 1re ait fini et voit alors qu'il est déjà pris.
    // Utilisé dans TrajetDisponibiliteService (vérification avant affectation, fin de trajet).
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Chauffeur c where c.id = :id")
    Optional<Chauffeur> findByIdForUpdate(@Param("id") Long id);
}