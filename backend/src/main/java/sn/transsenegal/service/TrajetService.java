package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.TrajetRechercheDTO;
import sn.transsenegal.entity.Place;
import sn.transsenegal.entity.PositionBus;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.enums.StatutPlace;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.PlaceRepository;
import sn.transsenegal.repository.PositionBusRepository;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class TrajetService {

    private final TrajetRepository trajetRepository;
    private final PlaceRepository placeRepository;
    private final ReservationRepository reservationRepository;
    private final PositionBusRepository positionBusRepository;

    @Transactional(readOnly = true)
    public List<Trajet> rechercher(TrajetRechercheDTO dto) {
        if (dto.getVilleDepart() == null || dto.getVilleArrivee() == null || dto.getDateDepart() == null) {
            throw new RuntimeException("Ville de départ, ville d'arrivée et date de départ sont obligatoires");
        }

        LocalDateTime dateRecherche = dto.getDateDepart().atStartOfDay();

        List<Trajet> trajets = trajetRepository.rechercherTrajets(
                dto.getVilleDepart(),
                dto.getVilleArrivee(),
                dateRecherche,
                StatutTrajet.PLANIFIE
        );

        log.info("Recherche trajets {} -> {} le {}: {} résultats",
                dto.getVilleDepart(), dto.getVilleArrivee(), dto.getDateDepart(), trajets.size());

        return trajets;
    }

    @Transactional
    public List<Map<String, Object>> getPlacesByTrajet(Long trajetId) {
        Trajet trajet = trajetRepository.findById(trajetId)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + trajetId));

        Vehicule vehicule = trajet.getVehicule();
        List<Place> allPlaces = placeRepository.findByVehicule_IdOrderByRangeeAscColonneAsc(vehicule.getId());

        if (allPlaces.size() < vehicule.getNbPlaces()) {
            for (int i = allPlaces.size() + 1; i <= vehicule.getNbPlaces(); i++) {
                Place place = new Place();
                place.setNumero(String.valueOf(i));
                place.setRangee((i - 1) / 4 + 1);
                place.setColonne((i - 1) % 4 + 1);
                place.setEstCoteFenetre(place.getColonne() == 1 || place.getColonne() == 4);
                place.setVehicule(vehicule);
                allPlaces.add(placeRepository.save(place));
            }
        }

        return allPlaces.stream().map(place -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", place.getId());
            map.put("numero", place.getNumero());
            map.put("rangee", place.getRangee());
            map.put("colonne", place.getColonne());
            map.put("estCoteFenetre", place.getEstCoteFenetre());
                // Payée (confirmée) = OCCUPEE ; bloquée le temps du paiement = RESERVEE
                StatutPlace statut = reservationRepository.existsByTrajet_IdAndPlace_IdAndStatut(
                        trajetId, place.getId(), StatutReservation.CONFIRMEE)
                    ? StatutPlace.OCCUPEE
                    : reservationRepository.existsActiveForSeat(trajetId, place.getId(),
                        StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE, LocalDateTime.now())
                    ? StatutPlace.RESERVEE : StatutPlace.LIBRE;
                map.put("statut", statut.name());
            return map;
        }).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Trajet getTrajetById(Long id) {
        return trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Trajet> getAllTrajets() {
        return trajetRepository.findAll();
    }

    @Transactional(readOnly = true)
    public List<Trajet> getTrajetsByCompagnie(Long compagnieId) {
        return trajetRepository.findByCompagnie_Id(compagnieId);
    }

    @Transactional(readOnly = true)
    public List<Trajet> getTrajetsByStatut(StatutTrajet statut) {
        return trajetRepository.findByStatut(statut);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getActiveBusesWithPositions() {
        List<Trajet> trajetsEnCours = trajetRepository.findByStatut(StatutTrajet.EN_COURS);
        List<Map<String, Object>> result = new ArrayList<>();
        
        for (Trajet trajet : trajetsEnCours) {
            Map<String, Object> busData = new HashMap<>();
            busData.put("id", trajet.getId());
            busData.put("code", trajet.getCode());
            busData.put("villeDepart", trajet.getGareDepart() != null ? trajet.getGareDepart().getVille() : "");
            busData.put("villeArrivee", trajet.getGareArrivee() != null ? trajet.getGareArrivee().getVille() : "");
            
            // Get latest position
            List<PositionBus> positions = positionBusRepository.findTop10ByTrajetIdOrderByTimestampDesc(trajet.getId());
            if (!positions.isEmpty()) {
                PositionBus latestPosition = positions.get(0);
                Map<String, Object> positionData = new HashMap<>();
                positionData.put("latitude", latestPosition.getLatitude());
                positionData.put("longitude", latestPosition.getLongitude());
                positionData.put("timestamp", latestPosition.getTimestamp());
                busData.put("dernierePosition", positionData);
            }
            
            // Add chauffeur info
            if (trajet.getChauffeur() != null) {
                Map<String, Object> chauffeurData = new HashMap<>();
                chauffeurData.put("id", trajet.getChauffeur().getId());
                chauffeurData.put("nom", trajet.getChauffeur().getNom());
                chauffeurData.put("prenom", trajet.getChauffeur().getPrenom());
                busData.put("chauffeur", chauffeurData);
            }
            
            // Add compagnie info
            if (trajet.getCompagnie() != null) {
                Map<String, Object> compagnieData = new HashMap<>();
                compagnieData.put("id", trajet.getCompagnie().getId());
                compagnieData.put("nom", trajet.getCompagnie().getNomCompagnie());
                busData.put("compagnie", compagnieData);
            }
            
            result.add(busData);
        }
        
        return result;
    }
}