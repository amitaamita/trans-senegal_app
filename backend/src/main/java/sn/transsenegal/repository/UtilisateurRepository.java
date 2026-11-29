package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Utilisateur;

import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès à TOUS les comptes, quel que soit leur rôle (passager, compagnie, chauffeur, admin),
 * via la table mère "utilisateurs". Hibernate renvoie le bon objet (Passager, Chauffeur...)
 * en regardant dans quelle table fille se trouve l'id.
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : CustomUserDetailsService (connexion / sécurité), AuthService, AdminService,
 * DataInitializer, AdminController, ReservationController.
 */
public interface UtilisateurRepository extends JpaRepository<Utilisateur, Long> {

    // SELECT * FROM utilisateurs WHERE email = ?  → sert à retrouver le compte à la connexion.
    // Les existsBy... vérifient qu'un email ou un téléphone n'est pas déjà utilisé par un autre compte.
    Optional<Utilisateur> findByEmail(String email);

    Optional<Utilisateur> findByTelephone(String telephone);

    boolean existsByEmail(String email);

    boolean existsByTelephone(String telephone);
}