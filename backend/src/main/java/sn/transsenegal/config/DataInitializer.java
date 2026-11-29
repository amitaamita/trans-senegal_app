package sn.transsenegal.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import sn.transsenegal.entity.*;
import sn.transsenegal.enums.Role;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.enums.TypeVehicule;
import sn.transsenegal.repository.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Remplit une base VIDE avec des données de démonstration, pour pouvoir tester
 * l'application tout de suite : 1 administrateur, 3 gares (Dakar, Saint-Louis, Thiès),
 * 1 compagnie, 2 véhicules, 1 trajet Dakar -> Saint-Louis (DK-SL-001) et 50 places.
 * @Profile("dev") : ce code ne tourne qu'en développement (profil par défaut dans
 * application.yml), jamais en production.
 * QUI L'UTILISE : Spring Boot l'exécute automatiquement au démarrage (CommandLineRunner).
 */
@Slf4j
@Component
@Profile("dev")
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final PasswordEncoder passwordEncoder;
    private final UtilisateurRepository utilisateurRepository;
    private final GareRepository gareRepository;
    private final VehiculeRepository vehiculeRepository;
    private final TrajetRepository trajetRepository;
    private final PlaceRepository placeRepository;

    @Override
    public void run(String... args) {
        // S'il existe déjà au moins un utilisateur, la base n'est pas vide :
        // on ne recrée rien (sinon on aurait des doublons à chaque redémarrage).
        if (utilisateurRepository.count() > 0) {
            log.info("Données déjà initialisées, skip...");
            return;
        }

        log.info("=== Initialisation des données ===");

        // Admin
        // Le mot de passe "admin123" est haché avec BCrypt avant d'être enregistré.
        // save() sur un Administrateur écrit une ligne dans "utilisateurs" ET une dans
        // la table de la sous-classe (héritage JOINED, voir l'entité Utilisateur).
        Administrateur admin = new Administrateur();
        admin.setNom("Admin");
        admin.setPrenom("Système");
        admin.setEmail("admin@transsenegal.sn");
        admin.setTelephone("+221770000000");
        admin.setMotDePasse(passwordEncoder.encode("admin123"));
        admin.setRole(Role.ADMINISTRATEUR);
        admin.setActif(true);
        admin.setNiveauAcces("SUPER_ADMIN");
        utilisateurRepository.save(admin);
        log.info("Admin créé: {}", admin.getEmail());

        // Gares
        // Sur une base neuve, PostgreSQL leur donne les id 1, 2 et 3 dans cet ordre.
        // Latitude / longitude : position sur la carte.
        Gare gare1 = new Gare();
        gare1.setNom("Gare de Dakar");
        gare1.setVille("Dakar");
        gare1.setAdresse("Plateau, Dakar");
        gare1.setLatitude(14.6937);
        gare1.setLongitude(-17.4441);
        gareRepository.save(gare1);

        Gare gare2 = new Gare();
        gare2.setNom("Gare de Saint-Louis");
        gare2.setVille("Saint-Louis");
        gare2.setAdresse("Centre-ville, Saint-Louis");
        gare2.setLatitude(16.0180);
        gare2.setLongitude(-16.4838);
        gareRepository.save(gare2);

        Gare gare3 = new Gare();
        gare3.setNom("Gare de Thiès");
        gare3.setVille("Thiès");
        gare3.setAdresse("Avenue de la République, Thiès");
        gare3.setLatitude(14.7936);
        gare3.setLongitude(-16.9264);
        gareRepository.save(gare3);

        log.info("{} gares créées", gareRepository.count());

        // Compagnie
        Compagnie compagnie = new Compagnie();
        compagnie.setNom("Trans");
        compagnie.setPrenom("Sénégal");
        compagnie.setEmail("compagnie@transsenegal.sn");
        compagnie.setTelephone("+221770000001");
        compagnie.setMotDePasse(passwordEncoder.encode("compagnie123"));
        compagnie.setRole(Role.COMPAGNIE);
        compagnie.setActif(true);
        compagnie.setNomCompagnie("Trans Sénégal Express");
        compagnie.setNumeroAgrement("AGR-2024-001");
        compagnie.setLogo("trans-senegal.png");
        compagnie.setDescription("Compagnie de transport interurbain au Sénégal");
        utilisateurRepository.save(compagnie);
        log.info("Compagnie créée: {}", compagnie.getNomCompagnie());

        // Véhicules
        // setCompagnie(...) remplit la clé étrangère vehicules.compagnie_id :
        // les deux bus appartiennent à la compagnie créée juste au-dessus.
        Vehicule bus1 = new Vehicule();
        bus1.setImmatriculation("DK-1234-A");
        bus1.setMarque("Mercedes");
        bus1.setModele("Sprinter");
        bus1.setNbPlaces(50);
        bus1.setType(TypeVehicule.BUS);
        bus1.setAnnee(2023);
        bus1.setCompagnie(compagnie);
        vehiculeRepository.save(bus1);

        Vehicule bus2 = new Vehicule();
        bus2.setImmatriculation("DK-5678-B");
        bus2.setMarque("Toyota");
        bus2.setModele("Coaster");
        bus2.setNbPlaces(35);
        bus2.setType(TypeVehicule.MINIBUS);
        bus2.setAnnee(2022);
        bus2.setCompagnie(compagnie);
        vehiculeRepository.save(bus2);

        log.info("{} véhicules créés", vehiculeRepository.count());

        // Trajet
        // Le trajet DK-SL-001 part demain, coûte 5000 FCFA, et pointe vers 4 autres lignes :
        // gare de départ (Dakar), gare d'arrivée (Saint-Louis), véhicule bus1 et la compagnie.
        // Aucun chauffeur n'est affecté ici : la colonne chauffeur_id reste NULL.
        Trajet trajet = new Trajet();
        trajet.setCode("DK-SL-001");
        trajet.setDateDepart(java.time.LocalDateTime.now().plusDays(1));
        trajet.setPrix(java.math.BigDecimal.valueOf(5000));
        trajet.setStatut(StatutTrajet.PLANIFIE);
        trajet.setNbPlacesTotal(50);
        trajet.setGareDepart(gare1);
        trajet.setGareArrivee(gare2);
        trajet.setVehicule(bus1);
        trajet.setCompagnie(compagnie);
        trajetRepository.save(trajet);
        log.info("Trajet créé: {}", trajet.getCode());

        // Places
        // Les sièges appartiennent au VÉHICULE (pas au trajet) : 50 places numérotées
        // "1" à "50" pour bus1 seulement. Le bus2 n'a pas de places créées ici.
        for (int i = 1; i <= 50; i++) {
            Place place = new Place();
            place.setNumero(String.valueOf(i));
            place.setVehicule(bus1);
            placeRepository.save(place);
        }
        log.info("Places créées pour le bus {}", bus1.getImmatriculation());

        log.info("=== Initialisation terminée ===");
    }
}