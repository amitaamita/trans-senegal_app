package sn.transsenegal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.transsenegal.entity.Passager;

import java.util.Optional;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Accès aux passagers (table "passagers", jointe à "utilisateurs" grâce à l'héritage JOINED :
 * l'id du passager est aussi l'id de sa ligne dans "utilisateurs").
 * Interface Spring Data JPA : Spring écrit le SQL d'après le nom des méthodes.
 * QUI L'UTILISE : AuthService (inscription) et ReservationService (retrouver le passager qui réserve).
 */
public interface PassagerRepository extends JpaRepository<Passager, Long> {

    // Recherche par email ou par téléphone (ex. "+221771234567") : SELECT ... WHERE email = ?
    // existsBy... = « est-ce que ça existe déjà ? » (true/false), pour bloquer les doublons à l'inscription.
    Optional<Passager> findByEmail(String email);

    Optional<Passager> findByTelephone(String telephone);

    boolean existsByEmail(String email);

    boolean existsByTelephone(String telephone);
}