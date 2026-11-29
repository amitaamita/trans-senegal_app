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

/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce service fournit les trajets côté consultation : la recherche du passager (ville de départ,
 * ville d'arrivée, date), le plan des sièges d'un bus avec l'état de chaque place pour un trajet,
 * et la liste des bus en route avec leur dernière position.
 * QUI L'APPELLE : TrajetController (/api/trajets), depuis l'écran Angular de recherche,
 *   l'écran de choix du siège et la carte de suivi.
 * DANS LE PARCOURS : au début de la réservation : le passager cherche un trajet,
 *   puis choisit son siège sur le plan du bus.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TrajetService {

    private final TrajetRepository trajetRepository;
    private final PlaceRepository placeRepository;
    private final ReservationRepository reservationRepository;
    private final PositionBusRepository positionBusRepository;

    /**
     * RG34 : recherche de trajets par ville de départ, ville d'arrivée et date.
     * Reçoit : un TrajetRechercheDTO (ex. Dakar, Saint-Louis, 15/06/2025). Renvoie : les trajets trouvés.
     * Seuls les trajets PLANIFIE sont proposés : on ne propose pas un bus déjà parti ou arrivé.
     * La requête (TrajetRepository.rechercherTrajets) compare les villes sans tenir compte des
     * majuscules et ne garde que les trajets qui partent ce jour-là.
     */
    @Transactional(readOnly = true)
    public List<Trajet> rechercher(TrajetRechercheDTO dto) {
        // Les trois critères sont obligatoires, sinon message d'erreur.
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

    /**
     * Renvoie le plan des sièges d'un trajet, avec l'état de chaque place.
     * Reçoit : l'id du trajet. Renvoie : une liste de places (id, numéro, rangée, colonne,
     * côté fenêtre, statut LIBRE / RESERVEE / OCCUPEE).
     * Étapes :
     *  1. retrouver le trajet et son véhicule ;
     *  2. RG16 : si le véhicule n'a pas encore toutes ses places en base, créer celles qui manquent ;
     *  3. calculer le statut de chaque place POUR CE TRAJET à partir des réservations.
     * Pas en readOnly (lecture seule), car l'étape 2 peut écrire en base.
     */
    @Transactional
    public List<Map<String, Object>> getPlacesByTrajet(Long trajetId) {
        Trajet trajet = trajetRepository.findById(trajetId)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + trajetId));

        Vehicule vehicule = trajet.getVehicule();
        List<Place> allPlaces = placeRepository.findByVehicule_IdOrderByRangeeAscColonneAsc(vehicule.getId());

        // Étape 2 : RG16 - génération automatique des places, 4 par rangée.
        // Ex. place 12 : rangée (12-1)/4+1 = 3, colonne (12-1)%4+1 = 4.
        // Les colonnes 1 et 4 sont côté fenêtre, les colonnes 2 et 3 côté couloir.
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

        // Étape 3 : chaque place est transformée en petite Map envoyée à Angular.
        return allPlaces.stream().map(place -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", place.getId());
            map.put("numero", place.getNumero());
            map.put("rangee", place.getRangee());
            map.put("colonne", place.getColonne());
            map.put("estCoteFenetre", place.getEstCoteFenetre());
                // RG37 : on ne se fie pas au statut stocké dans la place, car le même bus (donc la même place)
                // sert à plusieurs trajets. On regarde les réservations de CE trajet :
                // CONFIRMEE → OCCUPEE ; EN_ATTENTE non expirée → RESERVEE ; sinon LIBRE.
                // Une réservation de plus de 10 minutes non payée ne bloque donc plus la place (RG39).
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

    // Un trajet par son id, sinon « Trajet non trouvé avec l'ID: ... ».
    @Transactional(readOnly = true)
    public Trajet getTrajetById(Long id) {
        return trajetRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Trajet non trouvé avec l'ID: " + id));
    }

    // Tous les trajets.
    @Transactional(readOnly = true)
    public List<Trajet> getAllTrajets() {
        return trajetRepository.findAll();
    }

    // Les trajets d'une compagnie.
    @Transactional(readOnly = true)
    public List<Trajet> getTrajetsByCompagnie(Long compagnieId) {
        return trajetRepository.findByCompagnie_Id(compagnieId);
    }

    // Les trajets d'un statut donné (ex. tous les EN_COURS).
    @Transactional(readOnly = true)
    public List<Trajet> getTrajetsByStatut(StatutTrajet statut) {
        return trajetRepository.findByStatut(statut);
    }

    /**
     * Liste des bus actuellement EN_COURS avec leur dernière position GPS connue,
     * leur chauffeur et leur compagnie. Sert à la carte de suivi.
     * (Même idée que PositionService.getPositionsActives, avec un autre format de réponse.)
     */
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