package sn.transsenegal;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.security.crypto.password.PasswordEncoder;
import sn.transsenegal.entity.Administrateur;
import sn.transsenegal.enums.Role;
import sn.transsenegal.repository.UtilisateurRepository;

import java.time.LocalDateTime;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Le point de départ du serveur : c'est la méthode main() qu'on lance
 * pour démarrer tout le backend Spring Boot (serveur web, connexion PostgreSQL, sécurité...).
 * Au démarrage, il crée aussi le compte administrateur s'il n'existe pas encore.
 * QUI L'UTILISE : personne dans le code ; c'est Java qui l'exécute
 * (mvn spring-boot:run, ou le lancement depuis l'IDE).
 */
// @SpringBootApplication : active la configuration automatique de Spring Boot
// et la recherche des classes (@Service, @RestController...) dans le paquet sn.transsenegal.
// @EnableScheduling : autorise les tâches automatiques @Scheduled
// (ex. expirer toutes les 30 s les réservations non payées après 10 min).
// @EntityScan : dit où se trouvent les entités, c'est-à-dire les classes qui deviennent des tables.
// @EnableJpaRepositories : dit où se trouvent les repositories (accès à la base de données).
@SpringBootApplication
@EnableScheduling
@EntityScan(basePackages = "sn.transsenegal.entity")
@EnableJpaRepositories(basePackages = "sn.transsenegal.repository")
public class TransSenegalApplication {

    public static void main(String[] args) {
        // Heure du Sénégal pour toute l'application (émission des billets, départs...),
        // quel que soit le fuseau réglé sur l'ordinateur qui fait tourner le serveur.
        java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Africa/Dakar"));
        SpringApplication.run(TransSenegalApplication.class, args);
    }

    // Un CommandLineRunner est un bout de code que Spring exécute une seule fois,
    // juste après le démarrage. Ici : garantir qu'un compte administrateur existe.
    // Le compte admin ne peut pas être créé par le formulaire d'inscription (rôle refusé),
    // d'où cette création automatique.
    @Bean
    CommandLineRunner initAdmin(UtilisateurRepository utilisateurRepository, PasswordEncoder passwordEncoder) {
        return args -> {
            String email = "admin@transsenegal.sn";
            // Si l'admin existe déjà mais a été désactivé, on le réactive
            // (sinon plus personne ne pourrait administrer la plateforme).
            utilisateurRepository.findByEmail(email).ifPresent(existing -> {
                if (!Boolean.TRUE.equals(existing.getActif())) {
                    existing.setActif(true);
                    utilisateurRepository.save(existing);
                }
            });
            // Sinon, s'il n'existe pas du tout, on le crée.
            if (utilisateurRepository.findByEmail(email).isEmpty()) {
                // Administrateur hérite de Utilisateur : save() écrit une ligne dans
                // la table utilisateurs ET une ligne dans la table administrateurs (même id).
                Administrateur admin = new Administrateur();
                admin.setEmail(email);
                // Le mot de passe n'est jamais rangé en clair : BCrypt le transforme
                // en une empreinte illisible (commence par "$2a$...").
                admin.setMotDePasse(passwordEncoder.encode("password"));
                admin.setNom("Admin");
                admin.setPrenom("Super");
                admin.setTelephone("770000000");
                admin.setRole(Role.ADMINISTRATEUR);
                admin.setActif(true);
                admin.setDateCreation(LocalDateTime.now());
                admin.setNiveauAcces("SUPER");
                utilisateurRepository.save(admin);
                System.out.println("--> Compte administrateur créé avec succès par Spring Boot !");
            }
        };
    }
}