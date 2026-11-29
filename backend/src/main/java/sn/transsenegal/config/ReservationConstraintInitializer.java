package sn.transsenegal.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Au démarrage, crée en base PostgreSQL un INDEX UNIQUE PARTIEL sur la table reservations :
 *   CREATE UNIQUE INDEX ... ON reservations (trajet_id, place_id)
 *   WHERE statut_reservation = 'CONFIRMEE'
 * En clair : pour un même trajet, une même place ne peut avoir qu'UNE réservation CONFIRMEE.
 * Exemple : place 12 du trajet DK-SL-001 vendue à Awa -> si une 2e réservation CONFIRMEE
 * pour cette même place arrive, PostgreSQL la refuse, même si le code Java avait un bug.
 * "Partiel" (WHERE ...) : les réservations ANNULEE, EXPIREE ou EN_ATTENTE ne comptent pas,
 * donc une place annulée ou expirée peut être revendue.
 * Pourquoi ce code ? Hibernate (ddl-auto: update) crée les tables à partir des entités,
 * mais ne sait pas créer ce type d'index avec une condition WHERE.
 * QUI L'UTILISE : Spring Boot l'exécute automatiquement au démarrage (CommandLineRunner).
 */
/**
 * Contrainte d'unicité en base : une même place ne peut être vendue (réservation CONFIRMEE)
 * qu'une seule fois pour un trajet donné.
 *
 * Index unique partiel PostgreSQL : les réservations annulées ou expirées ne comptent pas,
 * pour que la place puisse être revendue. Hibernate (ddl-auto: update) ne sait pas créer
 * ce type d'index, d'où cette création au démarrage.
 */
@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
// @Order(HIGHEST_PRECEDENCE) : ce CommandLineRunner passe avant les autres
// (par exemple avant DataInitializer), pour que la protection existe dès le départ.
@RequiredArgsConstructor
public class ReservationConstraintInitializer implements CommandLineRunner {

    static final String INDEX_NAME = "uk_reservation_trajet_place_confirmee";

    // JdbcTemplate permet d'exécuter du SQL écrit à la main (ici une commande CREATE INDEX).
    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        // IF NOT EXISTS : au 2e démarrage, l'index existe déjà, la commande ne fait rien.
        // En cas d'échec (ex. des doublons déjà présents), on écrit une erreur dans les logs
        // mais l'application démarre quand même.
        try {
            jdbcTemplate.execute(
                "CREATE UNIQUE INDEX IF NOT EXISTS " + INDEX_NAME
                + " ON reservations (trajet_id, place_id)"
                + " WHERE statut_reservation = 'CONFIRMEE'");
            log.info("Contrainte UNIQUE (trajet, place) active : {}", INDEX_NAME);
        } catch (Exception e) {
            log.error("Impossible de créer la contrainte UNIQUE {} : des doublons (trajet, place) "
                    + "confirmés existent peut-être déjà en base. Détail : {}", INDEX_NAME, e.getMessage());
        }
    }
}
