package sn.transsenegal.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.dto.PositionDTO;
import sn.transsenegal.entity.PositionBus;
import sn.transsenegal.service.PositionService;

import java.util.List;

@RestController
@RequestMapping("/api/position")
@RequiredArgsConstructor
public class PositionController {

    private final PositionService positionService;

    @PostMapping
    public ResponseEntity<PositionBus> envoyerPosition(@Valid @RequestBody PositionDTO dto) {
        PositionBus position = positionService.envoyerPosition(dto);
        return ResponseEntity.ok(position);
    }

    @GetMapping("/trajet/{trajetId}")
    public ResponseEntity<List<PositionBus>> getPositionsByTrajet(@PathVariable Long trajetId) {
        List<PositionBus> positions = positionService.getPositionsByTrajet(trajetId);
        return ResponseEntity.ok(positions);
    }

    @GetMapping("/actives")
    public ResponseEntity<List<java.util.Map<String, Object>>> getPositionsActives() {
        return ResponseEntity.ok(positionService.getPositionsActives());
    }
}
