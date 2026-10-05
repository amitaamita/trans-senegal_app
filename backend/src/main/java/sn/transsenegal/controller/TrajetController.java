package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.TrajetRechercheDTO;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.service.TrajetService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trajets")
@RequiredArgsConstructor
public class TrajetController {

    private final TrajetService trajetService;

    @GetMapping("/recherche")
    public ResponseEntity<List<Trajet>> rechercherTrajets(TrajetRechercheDTO dto) {
        List<Trajet> trajets = trajetService.rechercher(dto);
        return ResponseEntity.ok(trajets);
    }

    @GetMapping("/{id}/places")
    public ResponseEntity<List<Map<String, Object>>> getPlacesByTrajet(@PathVariable Long id) {
        List<Map<String, Object>> places = trajetService.getPlacesByTrajet(id);
        return ResponseEntity.ok(places);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Trajet> getTrajetById(@PathVariable Long id) {
        Trajet trajet = trajetService.getTrajetById(id);
        return ResponseEntity.ok(trajet);
    }

    @GetMapping
    public ResponseEntity<List<Trajet>> getAllTrajets() {
        return ResponseEntity.ok(trajetService.getAllTrajets());
    }
}
