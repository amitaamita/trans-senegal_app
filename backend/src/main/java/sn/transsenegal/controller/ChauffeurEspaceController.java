package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.entity.Trajet;
import sn.transsenegal.repository.ChauffeurRepository;
import sn.transsenegal.repository.TrajetRepository;
import sn.transsenegal.service.PositionService;
import sn.transsenegal.service.TrajetDisponibiliteService;

import java.util.*;

@RestController
@CrossOrigin(origins = "*")
@RequestMapping("/api/chauffeur")
@RequiredArgsConstructor
public class ChauffeurEspaceController {

    private final ChauffeurRepository chauffeurRepository;
    private final TrajetRepository trajetRepository;
    private final PositionService positionService;
    private final TrajetDisponibiliteService trajetDisponibiliteService;

    @GetMapping("/mes-trajets")
    public ResponseEntity<List<Map<String, Object>>> getMesTrajets(Authentication authentication) {
        String email = authentication.getName();
        Optional<Chauffeur> chauffeurOpt = chauffeurRepository.findByEmail(email);

        if (chauffeurOpt.isEmpty()) {
            return ResponseEntity.ok(Collections.emptyList());
        }

        Chauffeur chauffeur = chauffeurOpt.get();
        List<Trajet> trajets = trajetRepository.findByChauffeur_Id(chauffeur.getId());

        List<Map<String, Object>> result = new ArrayList<>();
        for (Trajet t : trajets) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", t.getId());
            map.put("villeDepart", t.getGareDepart() != null ? t.getGareDepart().getVille() : "");
            map.put("villeArrivee", t.getGareArrivee() != null ? t.getGareArrivee().getVille() : "");
            map.put("dateDepart", t.getDateDepart() != null ? t.getDateDepart().toString() : "");
            map.put("heureDepart", t.getHeureDepart() != null ? t.getHeureDepart().toString() : "");
            map.put("statut", t.getStatut() != null ? t.getStatut().name() : "");
            result.add(map);
        }

        return ResponseEntity.ok(result);
    }

    @PutMapping("/trajets/{id}/statut")
    public ResponseEntity<Map<String, Object>> updateStatut(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String email = null;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) email = auth.getName();

        Optional<Chauffeur> chauffeurOpt = chauffeurRepository.findByEmail(email);
        if (chauffeurOpt.isEmpty()) {
            return ResponseEntity.status(403).build();
        }

        Trajet t = trajetRepository.findById(id).orElse(null);
        if (t == null || !t.getChauffeur().getId().equals(chauffeurOpt.get().getId())) {
            return ResponseEntity.status(403).build();
        }

        String nouveauStatut = body.get("statut");
        if ("EN_COURS".equals(nouveauStatut)) {
            t.setStatut(sn.transsenegal.enums.StatutTrajet.EN_COURS);
        } else if ("TERMINE".equals(nouveauStatut)) {
            trajetDisponibiliteService.terminerTrajet(t);
            positionService.signalerArret(id);
        }
        trajetRepository.save(t);

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", t.getId());
        map.put("statut", t.getStatut().name());
        return ResponseEntity.ok(map);
    }
}