package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.enums.StatutTrajet;
import sn.transsenegal.repository.TrajetRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/trajets")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TrajetPublicController {

    private final TrajetRepository trajetRepository;

    @GetMapping("/disponibles")
    public ResponseEntity<List<Map<String, Object>>> getTrajetsDisponibles() {
        List<Trajet> trajets = trajetRepository.findAll().stream()
            .filter(this::trajetReservable)
                .toList();
        return ResponseEntity.ok(convertToDTO(trajets));
    }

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

    private Map<String, Object> convertSingleToDTO(Trajet t) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", t.getId());
        map.put("code", t.getCode());
        map.put("villeDepart", t.getGareDepart() != null ? t.getGareDepart().getVille() : "");
        map.put("villeArrivee", t.getGareArrivee() != null ? t.getGareArrivee().getVille() : "");
        map.put("dateDepart", t.getDateDepart() != null ? t.getDateDepart().toString() : "");
        map.put("prix", t.getPrix());
        map.put("statut", t.getStatut() != null ? t.getStatut().name() : "");
        map.put("nbPlacesTotal", t.getNbPlacesTotal());
        if (t.getCompagnie() != null) {
            map.put("nomCompagnie", t.getCompagnie().getNomCompagnie());
        }
        if (t.getVehicule() != null) {
            map.put("vehicule", t.getVehicule().getMarque() + " " + t.getVehicule().getModele());
        }
        if (t.getChauffeur() != null) {
            map.put("chauffeur", t.getChauffeur().getNom() + " " + t.getChauffeur().getPrenom());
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