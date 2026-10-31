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

@SpringBootApplication
@EnableScheduling
@EntityScan(basePackages = "sn.transsenegal.entity")
@EnableJpaRepositories(basePackages = "sn.transsenegal.repository")
public class TransSenegalApplication {

    public static void main(String[] args) {
        SpringApplication.run(TransSenegalApplication.class, args);
    }

    @Bean
    CommandLineRunner initAdmin(UtilisateurRepository utilisateurRepository, PasswordEncoder passwordEncoder) {
        return args -> {
            String email = "admin@transsenegal.sn";
            utilisateurRepository.findByEmail(email).ifPresent(existing -> {
                if (!Boolean.TRUE.equals(existing.getActif())) {
                    existing.setActif(true);
                    utilisateurRepository.save(existing);
                }
            });
            if (utilisateurRepository.findByEmail(email).isEmpty()) {
                Administrateur admin = new Administrateur();
                admin.setEmail(email);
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