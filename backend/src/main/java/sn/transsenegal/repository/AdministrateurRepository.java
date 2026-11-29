package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Administrateur;

import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès aux administrateurs de la plateforme.
 * Comme Administrateur hérite de Utilisateur (héritage JOINED), Hibernate fait
 * automatiquement la jointure entre la table "administrateurs" et la table "utilisateurs"
 * (l'email est stocké dans "utilisateurs").
 * Interface Spring Data JPA : save(), findById(), findAll()... sont fournis,
 * et Spring écrit le SQL à partir du nom des méthodes ci-dessous.
 * QUI L'UTILISE : aucune classe pour l'instant. Les admins sont lus via UtilisateurRepository
 * (connexion) ; ce repository est prêt si on veut des requêtes propres aux admins.
 */
public interface AdministrateurRepository extends JpaRepository<Administrateur, Long> {

    // Cherche un admin par son email. Optional = « peut-être vide » si aucun admin n'a cet email.
    // SQL : SELECT ... FROM administrateurs a JOIN utilisateurs u ON a.id = u.id WHERE u.email = ?
    Optional<Administrateur> findByEmail(String email);

    // Renvoie true si un admin avec cet email existe déjà (évite les doublons).
    boolean existsByEmail(String email);
}