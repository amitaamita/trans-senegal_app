package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.enums.StatutReservation;
import sn.transsenegal.repository.ReservationRepository;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/*
 * ===== À QUOI SERT CE FICHIER =====
 * La recherche de trajets par le passager (RG34) : liste des trajets encore réservables
 * et recherche par ville de départ, ville d'arrivée et date.
 * Ce fichier partage le préfixe /api/trajets avec TrajetController.
 * Préfixe d'URL commun : /api/trajets
 * Rôle requis (SecurityConfig) : aucun (permitAll) : on peut chercher un trajet sans compte.
 * QUI L'APPELLE : l'écran features/passager/recherche (route /passager/recherche).
 * DANS LE PARCOURS : la toute première étape du passager : « je veux aller de Dakar à
 * Saint-Louis le 20 décembre » → liste des bus proposés → choix d'un trajet → réservation.
 *
 * PETIT LEXIQUE :
 * - Contrôleur : classe qui reçoit les requêtes HTTP envoyées par Angular et renvoie une réponse.
 *   Ici il lit directement la base via les repositories (TrajetRepository, ReservationRepository).
 * - Endpoint : une adresse d'API, ex. « POST /api/trajets/recherche ».
 * - @GetMapping / @PostMapping : lecture / envoi de données (ici les critères de recherche).
 * - @RequestBody : le JSON envoyé par le formulaire de recherche, lu ici comme un dictionnaire (Map).
 * - ResponseEntity.ok(...) : réponse HTTP 200 avec la liste en JSON.
 */
@RestController
@RequestMapping("/api/trajets")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TrajetPublicController {

    private final TrajetRepository trajetRepository;
    private final ReservationRepository reservationRepository;

    /*
     * GET /api/trajets/disponibles
     * QUI L'APPELLE : features/passager/recherche, à l'ouverture de l'écran (avant toute recherche).
     * REÇOIT : rien.
     * FAIT : garde seulement les trajets réservables (voir trajetReservable plus bas) et les
     *   transforme en objets simples pour l'affichage.
     * RENVOIE : 200 + la liste (villes, date, heure, prix, places restantes, compagnie...).
     */
    @GetMapping("/disponibles")
    public ResponseEntity<List<Map<String, Object>>> getTrajetsDisponibles() {
        List<Trajet> trajets = trajetRepository.findAll().stream()
            .filter(this::trajetReservable)
                .toList();
        return ResponseEntity.ok(convertToDTO(trajets));
    }

    /*
     * POST /api/trajets/recherche
     * QUI L'APPELLE : features/passager/recherche, bouton « Rechercher ».
     * REÇOIT : { villeDepart, villeArrivee, dateDepart } ; chaque critère est facultatif.
     * FAIT (RG34), étape par étape :
     *   1. part de tous les trajets réservables ;
     *   2. filtre sur la ville de départ (le nom de la ville CONTIENT le texte tapé, sans
     *      tenir compte des majuscules : « dak » trouve « Dakar ») ;
     *   3. même filtre sur la ville d'arrivée ;
     *   4. filtre sur la date (seul le jour compte, l'heure est ignorée). Si la date est mal
     *      écrite, ce filtre est simplement ignoré.
     * RENVOIE : 200 + la liste des trajets trouvés (vide si aucun).
     */
    @PostMapping("/recherche")
    public ResponseEntity<List<Map<String, Object>>> rechercherTrajets(
            @RequestBody Map<String, Object> body) {

        List<Trajet> trajets = trajetRepository.findAll();

        trajets = trajets.stream()
            .filter(this::trajetReservable)
                .toList();

        if (body.containsKey("villeDepart") && body.get("villeDepart") != null) {
            String depart = body.get("villeDepart").toString().toLowerCase();
            trajets = trajets.stream()
                    .filter(t -> t.getGareDepart() != null
                            && t.getGareDepart().getVille().toLowerCase().contains(depart))
                    .toList();
        }

        if (body.containsKey("villeArrivee") && body.get("villeArrivee") != null) {
            String arrivee = body.get("villeArrivee").toString().toLowerCase();
            trajets = trajets.stream()
                    .filter(t -> t.getGareArrivee() != null
                            && t.getGareArrivee().getVille().toLowerCase().contains(arrivee))
                    .toList();
        }

        if (body.containsKey("dateDepart") && body.get("dateDepart") != null) {
            String dateStr = body.get("dateDepart").toString();
            if (!dateStr.isEmpty()) {
                try {
                    LocalDate dateRecherche;
                    if (dateStr.length() == 10) {
                        dateRecherche = LocalDate.parse(dateStr);
                    } else {
                        dateRecherche = LocalDate.parse(dateStr.substring(0, 10));
                    }
                    trajets = trajets.stream()
                            .filter(t -> t.getDateDepart() != null
                                    && t.getDateDepart().toLocalDate().equals(dateRecherche))
                            .toList();
                } catch (Exception e) {
                }
            }
        }

        return ResponseEntity.ok(convertToDTO(trajets));
    }

    // Un trajet est proposé au passager seulement s'il est PLANIFIE (pas démarré, pas terminé),
    // rattaché à une compagnie, et si son départ est encore dans le futur.
    private boolean trajetReservable(Trajet trajet) {
        return trajet.getStatut() == StatutTrajet.PLANIFIE
                && trajet.getCompagnie() != null
                && trajet.getDateDepart() != null
                && trajet.getDateDepart().isAfter(LocalDateTime.now());
    }

    private List<Map<String, Object>> convertToDTO(List<Trajet> trajets) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (Trajet t : trajets) {
            result.add(convertSingleToDTO(t));
        }
        return result;
    }

    // Transforme un trajet en objet simple pour l'écran de recherche. On ne renvoie que le nom
    // du chauffeur (aucune coordonnée personnelle), car cette adresse est publique.
    private Map<String, Object> convertSingleToDTO(Trajet t) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", t.getId());
        map.put("code", t.getCode());
        map.put("villeDepart", t.getGareDepart() != null ? t.getGareDepart().getVille() : "");
        map.put("villeArrivee", t.getGareArrivee() != null ? t.getGareArrivee().getVille() : "");
        map.put("dateDepart", t.getDateDepart() != null ? t.getDateDepart().toString() : "");
        LocalTime heureDepart = t.getDateDepart() != null
            ? t.getDateDepart().toLocalTime()
            : t.getHeureDepart();
        map.put("heureDepart", heureDepart != null
            ? heureDepart.format(DateTimeFormatter.ofPattern("HH:mm")) : "");
        map.put("prix", t.getPrix());
        map.put("statut", t.getStatut() != null ? t.getStatut().name() : "");
        map.put("nbPlacesTotal", t.getNbPlacesTotal());
        // Places restantes = places du trajet - réservations payées ou en cours de paiement (non expirées)
        long reservations = reservationRepository.countActiveByTrajetId(t.getId(),
            StatutReservation.CONFIRMEE, StatutReservation.EN_ATTENTE, LocalDateTime.now());
        map.put("nbPlacesDisponible", Math.max(0L, (t.getNbPlacesTotal() != null ? t.getNbPlacesTotal() : 0) - reservations));
        map.put("typeVehicule", t.getVehicule() != null && t.getVehicule().getType() != null
            ? t.getVehicule().getType().name() : "");
        if (t.getCompagnie() != null) {
            map.put("nomCompagnie", t.getCompagnie().getNomCompagnie());
        }
        if (t.getVehicule() != null) {
            map.put("vehicule", t.getVehicule().getMarque() + " " + t.getVehicule().getModele());
        }
        if (t.getChauffeur() != null) {
            map.put("chauffeur", t.getChauffeur().getPrenom() + " " + t.getChauffeur().getNom());
        }
        if (t.getGareDepart() != null) {
            map.put("gareDepart", Map.of(
                "id", t.getGareDepart().getId(),
                "nom", t.getGareDepart().getNom(),
                "ville", t.getGareDepart().getVille()
            ));
        }
        if (t.getGareArrivee() != null) {
            map.put("gareArrivee", Map.of(
                "id", t.getGareArrivee().getId(),
                "nom", t.getGareArrivee().getNom(),
                "ville", t.getGareArrivee().getVille()
            ));
        }
        return map;
    }
}