package sn.transsenegal.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.transsenegal.dto.TrajetRechercheDTO;
import sn.transsenegal.entity.Place;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.entity.Vehicule;
import sn.transsenegal.enums.StatutPlace;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.PlaceRepository;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDateTime;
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
                map.put("statut", reservationRepository.existsByTrajet_IdAndPlace_Id(trajetId, place.getId())
                    ? StatutPlace.RESERVEE.name() : StatutPlace.LIBRE.name());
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
}