package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Compagnie;

import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès aux compagnies de transport (table "compagnies", jointe à "utilisateurs"
 * car Compagnie hérite de Utilisateur : email et téléphone sont dans "utilisateurs").
 * Interface Spring Data JPA : pas de SQL à écrire, Spring le déduit du nom des méthodes.
 * QUI L'UTILISE : AuthService (inscription), AdminService, ChauffeurService, VehiculeService,
 * ControleService, AdminController, TrajetAdminController.
 */
public interface CompagnieRepository extends JpaRepository<Compagnie, Long> {

    // findByXxx = « SELECT ... WHERE xxx = ? ». Optional vide si rien n'est trouvé.
    // Les méthodes existsByXxx renvoient true/false : utiles pour refuser un email
    // ou un téléphone déjà pris à l'inscription.
    Optional<Compagnie> findByEmail(String email);

    Optional<Compagnie> findByTelephone(String telephone);

    Optional<Compagnie> findByNomCompagnie(String nomCompagnie);

    boolean existsByEmail(String email);

    boolean existsByTelephone(String telephone);
}