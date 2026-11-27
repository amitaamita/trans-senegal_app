package sn.transsenegal.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.TrajetRechercheDTO;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.service.TrajetService;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trajets")
@RequiredArgsConstructor
public class TrajetController {

    private final TrajetService trajetService;
    private final ObjectMapper objectMapper;

    @GetMapping("/recherche")
    public ResponseEntity<List<Map<String, Object>>> rechercherTrajets(TrajetRechercheDTO dto) {
        List<Trajet> trajets = trajetService.rechercher(dto);
        return ResponseEntity.ok(masquerContacts(trajets));
    }

    @GetMapping("/{id}/places")
    public ResponseEntity<List<Map<String, Object>>> getPlacesByTrajet(@PathVariable Long id) {
        List<Map<String, Object>> places = trajetService.getPlacesByTrajet(id);
        return ResponseEntity.ok(places);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getTrajetById(@PathVariable Long id) {
        Trajet trajet = trajetService.getTrajetById(id);
        return ResponseEntity.ok(masquerContacts(trajet));
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAllTrajets() {
        return ResponseEntity.ok(masquerContacts(trajetService.getAllTrajets()));
    }

    @GetMapping(params = "statut")
    public ResponseEntity<List<Map<String, Object>>> getTrajetsByStatut(@RequestParam String statut) {
        try {
            sn.transsenegal.enums.StatutTrajet statutEnum = sn.transsenegal.enums.StatutTrajet.valueOf(statut);
            return ResponseEntity.ok(masquerContacts(trajetService.getTrajetsByStatut(statutEnum)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        }
    }

    @GetMapping("/actifs")
    public ResponseEntity<List<Map<String, Object>>> getActiveBuses() {
        return ResponseEntity.ok(trajetService.getActiveBusesWithPositions());
    }

    // Ces routes sont accessibles aux passagers : on ne garde que l'identité du chauffeur,
    // sans ses coordonnées (téléphone, email, adresse, permis).
    private List<Map<String, Object>> masquerContacts(List<Trajet> trajets) {
        return trajets.stream().map(this::masquerContacts).toList();
    }

    private Map<String, Object> masquerContacts(Trajet trajet) {
        Map<String, Object> map = objectMapper.convertValue(trajet, new TypeReference<LinkedHashMap<String, Object>>() {});
        if (map.get("chauffeur") instanceof Map<?, ?> chauffeur) {
            Map<String, Object> chauffeurPublic = new LinkedHashMap<>();
            chauffeurPublic.put("id", chauffeur.get("id"));
            chauffeurPublic.put("prenom", chauffeur.get("prenom"));
            chauffeurPublic.put("nom", chauffeur.get("nom"));
            map.put("chauffeur", chauffeurPublic);
        }
        return map;
    }
}
