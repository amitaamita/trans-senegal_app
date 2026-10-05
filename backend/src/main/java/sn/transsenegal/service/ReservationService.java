package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.ReservationDTO;
import sn.transsenegal.dto.ReservationDetailDTO;
import sn.transsenegal.entity.Passager;
import sn.transsenegal.entity.Place;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutPlace;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.PassagerRepository;
import sn.transsenegal.repository.PlaceRepository;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final PassagerRepository passagerRepository;
    private final TrajetRepository trajetRepository;
    private final PlaceRepository placeRepository;

    @Transactional
    public Reservation creer(ReservationDTO dto, Long passagerId) {
        Passager passager = passagerRepository.findById(passagerId)
                .orElseThrow(() -> new RuntimeException("Passager non trouvé avec l'ID: " + passagerId));

        Trajet trajet = trajetRepository.findById(dto.getTrajetId())
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + dto.getTrajetId()));

        if (trajet.getStatut() != StatutTrajet.PLANIFIE) {
            throw new RuntimeException("Ce trajet n'est plus disponible à la réservation");
        }

        if (trajet.getDateDepart().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Ce trajet est déjà passé");
        }

        Place place = placeRepository.findById(dto.getPlaceId())
                .orElseThrow(() -> new RuntimeException("Place non trouvée avec l'ID: " + dto.getPlaceId()));

        if (!place.getVehicule().getId().equals(trajet.getVehicule().getId())) {
            throw new RuntimeException("Cette place n'appartient pas au véhicule de ce trajet");
        }

        if (reservationRepository.existsByTrajet_IdAndPlace_Id(trajet.getId(), place.getId())) {
            throw new RuntimeException("Cette place n'est plus disponible");
        }

        place.setStatut(StatutPlace.RESERVEE);
        placeRepository.save(place);

        Reservation reservation = new Reservation();
        reservation.setDateReservation(LocalDateTime.now());
        reservation.setMontantTotal(trajet.getPrix());
        reservation.setPassager(passager);
        reservation.setTrajet(trajet);
        reservation.setPlace(place);

        reservation = reservationRepository.save(reservation);

        log.info("Réservation {} créée pour le passager {} sur le trajet {}",
                reservation.getCode(), passager.getEmail(), trajet.getCode());

        return reservation;
    }

    @Transactional(readOnly = true)
    public List<Reservation> getHistorique(Long passagerId) {
        return reservationRepository.findByPassagerId(passagerId);
    }

    @Transactional(readOnly = true)
    public Reservation getReservationById(Long id) {
        return reservationRepository.findReservationWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + id));
    }

    @Transactional(readOnly = true)
    public long countReservationsByTrajet(Long trajetId) {
        return reservationRepository.countByTrajetId(trajetId);
    }

    @Transactional(readOnly = true)
    public ReservationDetailDTO getReservationDetailById(Long id) {
        Reservation reservation = reservationRepository.findReservationWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + id));

        ReservationDetailDTO dto = new ReservationDetailDTO();
        dto.setId(reservation.getId());
        dto.setCode(reservation.getCode());
        dto.setDateReservation(reservation.getDateReservation());
        dto.setMontantTotal(reservation.getMontantTotal() != null ? reservation.getMontantTotal().doubleValue() : 0.0);
        log.info("Montant total pour réservation {}: {}", reservation.getCode(), reservation.getMontantTotal());

        // Trajet
        ReservationDetailDTO.TrajetSimpleDTO trajetDto = new ReservationDetailDTO.TrajetSimpleDTO();
        trajetDto.setId(reservation.getTrajet().getId());
        trajetDto.setCode(reservation.getTrajet().getCode());
        trajetDto.setDateDepart(reservation.getTrajet().getDateDepart());
        trajetDto.setHeureDepart(reservation.getTrajet().getHeureDepart() != null ?
            reservation.getTrajet().getHeureDepart().toString() : "00:00:00");
        trajetDto.setPrix(reservation.getTrajet().getPrix() != null ? reservation.getTrajet().getPrix().doubleValue() : 0.0);

        // Gares
        if (reservation.getTrajet().getGareDepart() != null) {
            ReservationDetailDTO.GareSimpleDTO gareDepartDto = new ReservationDetailDTO.GareSimpleDTO();
            gareDepartDto.setId(reservation.getTrajet().getGareDepart().getId());
            gareDepartDto.setNom(reservation.getTrajet().getGareDepart().getNom());
            gareDepartDto.setVille(reservation.getTrajet().getGareDepart().getVille());
            trajetDto.setGareDepart(gareDepartDto);
        }

        if (reservation.getTrajet().getGareArrivee() != null) {
            ReservationDetailDTO.GareSimpleDTO gareArriveeDto = new ReservationDetailDTO.GareSimpleDTO();
            gareArriveeDto.setId(reservation.getTrajet().getGareArrivee().getId());
            gareArriveeDto.setNom(reservation.getTrajet().getGareArrivee().getNom());
            gareArriveeDto.setVille(reservation.getTrajet().getGareArrivee().getVille());
            trajetDto.setGareArrivee(gareArriveeDto);
        }

        // Compagnie
        if (reservation.getTrajet().getCompagnie() != null) {
            ReservationDetailDTO.CompagnieSimpleDTO compagnieDto = new ReservationDetailDTO.CompagnieSimpleDTO();
            compagnieDto.setId(reservation.getTrajet().getCompagnie().getId());
            compagnieDto.setNomCompagnie(reservation.getTrajet().getCompagnie().getNomCompagnie());
            trajetDto.setCompagnie(compagnieDto);
        }

        dto.setTrajet(trajetDto);

        // Place
        ReservationDetailDTO.PlaceSimpleDTO placeDto = new ReservationDetailDTO.PlaceSimpleDTO();
        placeDto.setId(reservation.getPlace().getId());
        placeDto.setNumero(reservation.getPlace().getNumero());
        dto.setPlace(placeDto);

        return dto;
    }
}