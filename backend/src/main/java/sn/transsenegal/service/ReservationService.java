package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;
import sn.transsenegal.dto.ReservationDTO;
import sn.transsenegal.dto.ReservationDetailDTO;
import sn.transsenegal.entity.Passager;
import sn.transsenegal.entity.Place;
import sn.transsenegal.entity.Reservation;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutPlace;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.enums.StatutTransaction;
import sn.transsenegal.repository.BilletRepository;
import sn.transsenegal.repository.PassagerRepository;
import sn.transsenegal.repository.PlaceRepository;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TransactionRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
import java.time.Duration;
import java.util.List;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReservationService {

    private static final Duration DUREE_RESERVATION_PROVISOIRE = Duration.ofMinutes(10);

    private final ReservationRepository reservationRepository;
    private final PassagerRepository passagerRepository;
    private final TrajetRepository trajetRepository;
    private final PlaceRepository placeRepository;
    private final BilletRepository billetRepository;
    private final TransactionRepository transactionRepository;
    private final ActiviteService activiteService;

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

        Place place = placeRepository.findByIdForUpdate(dto.getPlaceId())
                .orElseThrow(() -> new RuntimeException("Place non trouvée avec l'ID: " + dto.getPlaceId()));

        if (!place.getVehicule().getId().equals(trajet.getVehicule().getId())) {
            throw new RuntimeException("Cette place n'appartient pas au véhicule de ce trajet");
        }

        LocalDateTime maintenant = LocalDateTime.now();
        if (reservationRepository.existsActiveForSeat(trajet.getId(), place.getId(),
            StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE, maintenant)) {
            throw new RuntimeException("Cette place n'est plus disponible");
        }

        place.setStatut(StatutPlace.RESERVEE);
        placeRepository.save(place);

        Reservation reservation = new Reservation();
        reservation.setDateReservation(LocalDateTime.now());
        reservation.setDateExpiration(maintenant.plus(DUREE_RESERVATION_PROVISOIRE));
        reservation.setStatut(StatutReservation.EN_ATTENTE);
        reservation.setMontantTotal(trajet.getPrix());
        reservation.setPassager(passager);
        reservation.setTrajet(trajet);
        reservation.setPlace(place);

        reservation = reservationRepository.save(reservation);

        log.info("Réservation {} créée pour le passager {} sur le trajet {}",
                reservation.getCode(), passager.getEmail(), trajet.getCode());

        return reservation;
    }

    @Transactional
    public void annulerReservationProvisoire(Long reservationId, Long passagerId) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + reservationId));
        if (!reservation.getPassager().getId().equals(passagerId)) {
            throw new RuntimeException("Cette réservation ne vous appartient pas");
        }
        if (reservation.getStatut() != StatutReservation.EN_ATTENTE) {
            throw new RuntimeException("Cette réservation n'est plus provisoire");
        }

        reservation.setStatut(StatutReservation.ANNULEE);
        libererPlaceSiDisponible(reservation);
    }

    @Transactional
    public List<Map<String, Object>> annulerAnciennesReservationsImpayees(Long trajetId) {
        List<Map<String, Object>> annulees = new ArrayList<>();
        for (Reservation reservation : reservationRepository.findByTrajetId(trajetId)) {
            if (reservation.getStatut() != StatutReservation.CONFIRMEE
                    && reservation.getStatut() != StatutReservation.EN_ATTENTE) {
                continue;
            }
            if (billetRepository.findByReservationId(reservation.getId()).isPresent()
                    || transactionRepository.existsByReservation_IdAndStatut(
                            reservation.getId(), StatutTransaction.EFFECTUEE)) {
                continue;
            }

            reservation.setStatut(StatutReservation.ANNULEE);
            reservation.setDateExpiration(null);
            libererPlaceSiDisponible(reservation);

            Map<String, Object> annulation = new LinkedHashMap<>();
            annulation.put("reservationId", reservation.getId());
            annulation.put("place", reservation.getPlace().getNumero());
            annulees.add(annulation);
        }
        return annulees;
    }

    @Scheduled(fixedDelay = 30_000)
    @Transactional
    public void expirerReservationsProvisoires() {
        List<Reservation> expirees = reservationRepository.findExpiredForUpdate(
                StatutReservation.EN_ATTENTE, LocalDateTime.now());
        for (Reservation reservation : expirees) {
            reservation.setStatut(StatutReservation.EXPIREE);
            libererPlaceSiDisponible(reservation);
        }
    }

    private void libererPlaceSiDisponible(Reservation reservation) {
        Place place = placeRepository.findByIdForUpdate(reservation.getPlace().getId())
                .orElseThrow(() -> new RuntimeException("Place non trouvée: " + reservation.getPlace().getId()));
        boolean autreReservationActive = reservationRepository.existsOtherActiveForSeat(
                reservation.getTrajet().getId(), place.getId(), reservation.getId(),
                StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE, LocalDateTime.now());
        if (!autreReservationActive) {
            place.setStatut(StatutPlace.LIBRE);
            placeRepository.save(place);
        }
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
        dto.setStatut(reservation.getStatut());
        dto.setDateReservation(reservation.getDateReservation());
        dto.setDateExpiration(reservation.getDateExpiration());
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
            compagnieDto.setTelephone(reservation.getTrajet().getCompagnie().getTelephone());
            compagnieDto.setNumeroAgrement(reservation.getTrajet().getCompagnie().getNumeroAgrement());
            trajetDto.setCompagnie(compagnieDto);
        }

        // Véhicule
        sn.transsenegal.entity.Vehicule v = reservation.getTrajet().getVehicule() != null
                ? reservation.getTrajet().getVehicule()
                : (reservation.getPlace() != null ? reservation.getPlace().getVehicule() : null);
        if (v != null) {
            ReservationDetailDTO.VehiculeSimpleDTO vehiculeDto = new ReservationDetailDTO.VehiculeSimpleDTO();
            vehiculeDto.setId(v.getId());
            vehiculeDto.setImmatriculation(v.getImmatriculation());
            vehiculeDto.setMatricule(v.getImmatriculation());
            vehiculeDto.setType(v.getType() != null ? v.getType().name() : "");
            vehiculeDto.setNbPlaces(v.getNbPlaces());
            vehiculeDto.setMarque(v.getMarque());
            vehiculeDto.setModele(v.getModele());
            trajetDto.setVehicule(vehiculeDto);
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