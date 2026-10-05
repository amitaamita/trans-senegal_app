package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.ChauffeurDTO;
import sn.transsenegal.entity.Chauffeur;
import sn.transsenegal.service.ChauffeurService;

import java.util.List;

@RestController
@RequestMapping("/api/chauffeurs")
@RequiredArgsConstructor
public class ChauffeurController {

    private final ChauffeurService chauffeurService;

    @GetMapping
    public ResponseEntity<List<Chauffeur>> getAllChauffeurs() {
        return ResponseEntity.ok(chauffeurService.getAllChauffeurs());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Chauffeur> getChauffeurById(@PathVariable Long id) {
        return ResponseEntity.ok(chauffeurService.getChauffeurById(id));
    }

    @GetMapping("/disponibles")
    public ResponseEntity<List<Chauffeur>> getChauffeursDisponibles() {
        return ResponseEntity.ok(chauffeurService.getChauffeursDisponibles());
    }

    @GetMapping("/compagnie/{compagnieId}")
    public ResponseEntity<List<Chauffeur>> getChauffeursByCompagnie(@PathVariable Long compagnieId) {
        return ResponseEntity.ok(chauffeurService.getChauffeursByCompagnie(compagnieId));
    }

    @PostMapping
    public ResponseEntity<Chauffeur> createChauffeur(@Valid @RequestBody ChauffeurDTO dto) {
        Chauffeur chauffeur = chauffeurService.createChauffeur(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(chauffeur);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Chauffeur> updateChauffeur(@PathVariable Long id, @Valid @RequestBody ChauffeurDTO dto) {
        return ResponseEntity.ok(chauffeurService.updateChauffeur(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteChauffeur(@PathVariable Long id) {
        chauffeurService.deleteChauffeur(id);
        return ResponseEntity.noContent().build();
    }
}
