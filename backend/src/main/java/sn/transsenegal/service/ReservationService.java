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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * C'est le cœur de la réservation. Ce service crée la réservation PROVISOIRE quand le passager
 * choisit un siège, la bloque 10 minutes le temps de payer, l'annule si le passager abandonne,
 * et la fait expirer automatiquement si personne ne paie.
 * Il fournit aussi l'historique et le détail des réservations du passager.
 * QUI L'APPELLE : ReservationController (/api/reservations), depuis les écrans Angular de
 *   réservation, de paiement et d'historique ; ReservationAdminController pour le nettoyage
 *   des réservations impayées ; et une tâche automatique qui tourne toutes les 30 secondes.
 * DANS LE PARCOURS : après la recherche de trajet, au moment où le passager clique sur un siège,
 *   jusqu'au paiement (fait ensuite par PaiementService).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReservationService {

    // RG38 : une réservation provisoire bloque la place pendant 10 minutes.
    private static final Duration DUREE_RESERVATION_PROVISOIRE = Duration.ofMinutes(10);

    private final ReservationRepository reservationRepository;
    private final PassagerRepository passagerRepository;
    private final TrajetRepository trajetRepository;
    private final PlaceRepository placeRepository;
    private final BilletRepository billetRepository;
    private final TransactionRepository transactionRepository;
    private final ActiviteService activiteService;

    /**
     * Crée une réservation provisoire (EN_ATTENTE) pour un siège d'un trajet.
     * Reçoit : le trajet et la place choisis (ReservationDTO) et l'id du passager connecté.
     * Renvoie : la réservation créée (avec son code, ex. "RES-482913", et sa date d'expiration).
     * Étapes :
     *  1. retrouver le passager et le trajet ;
     *  2. RG35 : le trajet doit être PLANIFIE et pas déjà passé ;
     *  3. retrouver la place en la verrouillant ;
     *  4. RG36 : la place doit appartenir au véhicule du trajet ;
     *  5. RG37 : la place ne doit être ni payée ni en cours de paiement par quelqu'un d'autre ;
     *  6. bloquer la place et créer la réservation EN_ATTENTE pour 10 minutes (RG38),
     *     au prix actuel du trajet (RG42).
     * @Transactional : tout est fait en un seul bloc ; en cas d'erreur, rien n'est enregistré.
     */
    @Transactional
    public Reservation creer(ReservationDTO dto, Long passagerId) {
        // Étape 1 : sinon « Passager non trouvé avec l'ID: ... » ou « Trajet non trouvé avec l'ID: ... ».
        Passager passager = passagerRepository.findById(passagerId)
                .orElseThrow(() -> new RuntimeException("Passager non trouvé avec l'ID: " + passagerId));

        Trajet trajet = trajetRepository.findById(dto.getTrajetId())
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + dto.getTrajetId()));

        // Étape 2 : RG35 - trajet EN_COURS ou TERMINE → « Ce trajet n'est plus disponible à la réservation ».
        if (trajet.getStatut() != StatutTrajet.PLANIFIE) {
            throw new RuntimeException("Ce trajet n'est plus disponible à la réservation");
        }

        // Date de départ dépassée → « Ce trajet est déjà passé ».
        if (trajet.getDateDepart().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Ce trajet est déjà passé");
        }

        // Étape 3 : findByIdForUpdate pose un « verrou » sur la ligne de la place en base.
        // Si deux passagers cliquent en même temps sur le siège 12 du Dakar → Saint-Louis, le second
        // attend que le premier ait fini, puis voit que la place est prise. Sans ce verrou, les deux
        // pourraient réserver le même siège.
        Place place = placeRepository.findByIdForUpdate(dto.getPlaceId())
                .orElseThrow(() -> new RuntimeException("Place non trouvée avec l'ID: " + dto.getPlaceId()));

        // Étape 4 : RG36 - on empêche de réserver un siège d'un autre bus (ex. en modifiant l'id envoyé)
        // → « Cette place n'appartient pas au véhicule de ce trajet ».
        if (!place.getVehicule().getId().equals(trajet.getVehicule().getId())) {
            throw new RuntimeException("Cette place n'appartient pas au véhicule de ce trajet");
        }

        // Étape 5 : RG37 - la place est prise s'il existe, pour CE trajet, une réservation CONFIRMEE
        // (payée) ou EN_ATTENTE pas encore expirée (en cours de paiement).
        // Dans ce cas : « Cette place n'est plus disponible ».
        LocalDateTime maintenant = LocalDateTime.now();
        if (reservationRepository.existsActiveForSeat(trajet.getId(), place.getId(),
            StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE, maintenant)) {
            throw new RuntimeException("Cette place n'est plus disponible");
        }

        // Étape 6 : la place passe à RESERVEE. (Le plan des sièges, lui, recalcule l'état de chaque place
        // à partir des réservations du trajet : voir TrajetService.getPlacesByTrajet.)
        place.setStatut(StatutPlace.RESERVEE);
        placeRepository.save(place);

        // Réservation EN_ATTENTE qui expire dans 10 minutes (RG38).
        // RG42 : le montant est figé au prix du trajet à cet instant ; si la compagnie change le prix
        // plus tard, le passager paie le prix affiché quand il a réservé.
        // Le code "RES-..." est généré automatiquement à l'enregistrement (dans l'entité Reservation).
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

    /**
     * RG40 : annule une réservation provisoire quand le passager abandonne le paiement ;
     * la place est libérée tout de suite pour les autres.
     * Reçoit : l'id de la réservation et l'id du passager connecté. Ne renvoie rien.
     * Étapes :
     *  1. charger la réservation avec un verrou ;
     *  2. RG41 : seul le propriétaire peut l'annuler, sinon « Cette réservation ne vous appartient pas » ;
     *  3. elle doit encore être EN_ATTENTE, sinon « Cette réservation n'est plus provisoire »
     *     (on n'annule pas ici une réservation déjà payée) ;
     *  4. passer à ANNULEE et libérer la place.
     */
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

    /**
     * Nettoyage administrateur : pour un trajet donné, annule les réservations qui n'ont
     * jamais été réellement payées.
     * Reçoit : l'id du trajet. Renvoie : la liste des réservations annulées (id + numéro de place).
     * Pour chaque réservation du trajet :
     *  - on ignore celles qui ne sont ni CONFIRMEE ni EN_ATTENTE (déjà annulées ou expirées) ;
     *  - on ignore celles qui ont un billet ou une transaction EFFECTUEE (vraiment payées) ;
     *  - les autres passent à ANNULEE et leur place est libérée.
     */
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

    /**
     * Tâche automatique, RG39 : Spring lance cette méthode tout seul, 30 secondes après la fin
     * du passage précédent (@Scheduled(fixedDelay = 30_000), en millisecondes).
     * Elle cherche les réservations EN_ATTENTE dont les 10 minutes sont écoulées,
     * les passe à EXPIREE et libère leur place pour les autres passagers.
     * Les réservations sont lues avec un verrou pour ne pas entrer en conflit avec un paiement
     * qui serait en train de se faire au même moment.
     */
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

    /**
     * Remet une place à LIBRE après une annulation ou une expiration (RG39, RG40).
     * Par prudence, on vérifie d'abord qu'aucune AUTRE réservation active (payée, ou en attente
     * non expirée) n'existe sur ce siège pour ce trajet. Si c'est le cas, on ne touche pas à la place.
     */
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

    // Toutes les réservations d'un passager (son historique).
    @Transactional(readOnly = true)
    public List<Reservation> getHistorique(Long passagerId) {
        return reservationRepository.findByPassagerId(passagerId);
    }

    // Une réservation avec ses détails, sinon « Réservation non trouvée avec l'ID: ... ».
    @Transactional(readOnly = true)
    public Reservation getReservationById(Long id) {
        return reservationRepository.findReservationWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + id));
    }

    // Nombre de réservations d'un trajet.
    @Transactional(readOnly = true)
    public long countReservationsByTrajet(Long trajetId) {
        return reservationRepository.countByTrajetId(trajetId);
    }

    /**
     * Prépare le détail d'une réservation pour Angular.
     * On recopie les informations dans un DTO (Data Transfer Object : un objet « simple » fait
     * seulement pour être envoyé au front) au lieu d'envoyer l'entité JPA complète.
     * Avantages : on choisit ce qu'on montre, et on évite les boucles sans fin entre objets liés
     * (trajet → réservations → trajet...).
     * Contenu : code, statut, dates (dont l'expiration, utile par ex. pour afficher le temps restant
     * pour payer), montant, trajet, gares, compagnie, véhicule, place.
     */
    @Transactional(readOnly = true)
    public ReservationDetailDTO getReservationDetailById(Long id, Long passagerId) {
        Reservation reservation = reservationRepository.findReservationWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Réservation non trouvée avec l'ID: " + id));
        // Seul le passager qui a fait la réservation peut en voir le détail.
        if (!reservation.getPassager().getId().equals(passagerId)) {
            throw new RuntimeException("Cette réservation ne vous appartient pas");
        }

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