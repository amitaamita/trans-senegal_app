package sn.transsenegal.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import sn.transsenegal.entity.Place;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.enums.StatutPlace;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.repository.PassagerRepository;
import sn.transsenegal.repository.PlaceRepository;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReservationServiceTest {

    @Mock
    private ReservationRepository reservationRepository;
    @Mock
    private PassagerRepository passagerRepository;
    @Mock
    private TrajetRepository trajetRepository;
    @Mock
    private PlaceRepository placeRepository;

    @InjectMocks
    private ReservationService reservationService;

    @Test
    void expirationReleasesSeatWhenNoOtherActiveReservationExists() {
        Place place = new Place();
        place.setId(7L);
        place.setStatut(StatutPlace.RESERVEE);

        Reservation reservation = new Reservation();
        reservation.setId(12L);
        reservation.setStatut(StatutReservation.EN_ATTENTE);
        reservation.setTrajet(new sn.transsenegal.entity.Trajet());
        reservation.getTrajet().setId(3L);
        reservation.setPlace(place);

        when(reservationRepository.findExpiredForUpdate(eq(StatutReservation.EN_ATTENTE), any(LocalDateTime.class)))
                .thenReturn(List.of(reservation));
        when(placeRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(place));
        when(reservationRepository.existsOtherActiveForSeat(eq(3L), eq(7L), eq(12L),
                eq(StatutReservation.CONFIRMEE), eq(StatutReservation.EN_ATTENTE), any(LocalDateTime.class)))
                .thenReturn(false);

        reservationService.expirerReservationsProvisoires();

        assertEquals(StatutReservation.EXPIREE, reservation.getStatut());
        assertEquals(StatutPlace.LIBRE, place.getStatut());
        verify(placeRepository).save(place);
    }

    @Test
    void expirationDoesNotReleaseSeatHeldByAnotherReservation() {
        Place place = new Place();
        place.setId(7L);
        place.setStatut(StatutPlace.RESERVEE);

        Reservation reservation = new Reservation();
        reservation.setId(12L);
        reservation.setStatut(StatutReservation.EN_ATTENTE);
        reservation.setTrajet(new sn.transsenegal.entity.Trajet());
        reservation.getTrajet().setId(3L);
        reservation.setPlace(place);

        when(reservationRepository.findExpiredForUpdate(eq(StatutReservation.EN_ATTENTE), any(LocalDateTime.class)))
                .thenReturn(List.of(reservation));
        when(placeRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(place));
        when(reservationRepository.existsOtherActiveForSeat(eq(3L), eq(7L), eq(12L),
                eq(StatutReservation.CONFIRMEE), eq(StatutReservation.EN_ATTENTE), any(LocalDateTime.class)))
                .thenReturn(true);

        reservationService.expirerReservationsProvisoires();

        assertEquals(StatutReservation.EXPIREE, reservation.getStatut());
        assertEquals(StatutPlace.RESERVEE, place.getStatut());
        verify(placeRepository, never()).save(any(Place.class));
    }
}
