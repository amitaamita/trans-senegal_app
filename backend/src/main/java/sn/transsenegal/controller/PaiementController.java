package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.enums.MoyenPaiement;
import sn.transsenegal.service.PaiementService;

import java.util.Map;

@RestController
@RequestMapping("/api/paiement")
@RequiredArgsConstructor
public class PaiementController {

    private final PaiementService paiementService;

    @PostMapping("/simuler")
    public ResponseEntity<Map<String, Object>> simulerPaiement(
            @RequestParam Long reservationId,
            @RequestParam MoyenPaiement moyenPaiement) {
        Map<String, Object> resultat = paiementService.simulerPaiement(reservationId, moyenPaiement);
        return ResponseEntity.ok(resultat);
    }
}
