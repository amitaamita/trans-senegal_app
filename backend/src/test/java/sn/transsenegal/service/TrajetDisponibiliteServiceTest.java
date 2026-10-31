package sn.transsenegal.service;

import org.junit.jupiter.api.Test;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TrajetDisponibiliteServiceTest {

    private final TrajetDisponibiliteService service = new TrajetDisponibiliteService(null, null, null, null);

    @Test
    void futureAssignmentRemainsUnavailable() {
        Trajet trajet = trajet(LocalDateTime.now().plusHours(2), 120, StatutTrajet.PLANIFIE);

        assertTrue(service.estNonTermine(trajet));
        assertEquals("Déjà affecté", service.statutAffectation(trajet));
    }

    @Test
    void inProgressAssignmentRemainsUnavailableUntilEstimatedArrival() {
        Trajet trajet = trajet(LocalDateTime.now().minusMinutes(30), 120, StatutTrajet.EN_COURS);

        assertTrue(service.estNonTermine(trajet));
        assertEquals("En cours", service.statutAffectation(trajet));
    }

    @Test
    void elapsedOrExplicitlyCompletedTripReleasesItsResources() {
        Trajet elapsed = trajet(LocalDateTime.now().minusHours(3), 120, StatutTrajet.EN_COURS);
        Trajet completed = trajet(LocalDateTime.now().plusHours(2), 120, StatutTrajet.TERMINE);

        assertFalse(service.estNonTermine(elapsed));
        assertFalse(service.estNonTermine(completed));
    }

    @Test
    void legacyTripWithoutDurationStaysUnavailableUntilMarkedComplete() {
        Trajet trajet = trajet(LocalDateTime.now().minusHours(1), null, StatutTrajet.EN_COURS);

        assertTrue(service.estNonTermine(trajet));
    }

    private Trajet trajet(LocalDateTime depart, Integer dureeMinutes, StatutTrajet statut) {
        Trajet trajet = new Trajet();
        trajet.setDateDepart(depart);
        trajet.setDureeEstimee(dureeMinutes);
        trajet.setStatut(statut);
        return trajet;
    }
}