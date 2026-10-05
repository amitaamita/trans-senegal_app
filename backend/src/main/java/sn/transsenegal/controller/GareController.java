package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.GareDTO;
import sn.transsenegal.entity.Gare;
import sn.transsenegal.service.GareService;

import java.util.List;

@RestController
@RequestMapping("/api/gares")
@RequiredArgsConstructor
public class GareController {

    private final GareService gareService;

    @GetMapping
    public ResponseEntity<List<Gare>> getAllGares() {
        return ResponseEntity.ok(gareService.getAllGares());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Gare> getGareById(@PathVariable Long id) {
        return ResponseEntity.ok(gareService.getGareById(id));
    }

    @GetMapping("/ville/{ville}")
    public ResponseEntity<List<Gare>> getGaresByVille(@PathVariable String ville) {
        return ResponseEntity.ok(gareService.getGaresByVille(ville));
    }

    @GetMapping("/search")
    public ResponseEntity<List<Gare>> searchGares(@RequestParam String nom) {
        return ResponseEntity.ok(gareService.searchGares(nom));
    }

    @PostMapping
    public ResponseEntity<Gare> createGare(@Valid @RequestBody GareDTO dto) {
        Gare gare = gareService.createGare(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(gare);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Gare> updateGare(@PathVariable Long id, @Valid @RequestBody GareDTO dto) {
        return ResponseEntity.ok(gareService.updateGare(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteGare(@PathVariable Long id) {
        gareService.deleteGare(id);
        return ResponseEntity.noContent().build();
    }
}
