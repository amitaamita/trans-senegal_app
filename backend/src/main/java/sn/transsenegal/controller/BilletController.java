package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.entity.Billet;
import sn.transsenegal.service.BilletService;

import java.util.Map;

@RestController
@RequestMapping("/api/billets")
@RequiredArgsConstructor
public class BilletController {

    private final BilletService billetService;

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> afficherBillet(@PathVariable Long id) {
        Map<String, Object> billet = billetService.afficherBillet(id);
        return ResponseEntity.ok(billet);
    }

    @GetMapping("/qr/{qrCode}")
    public ResponseEntity<Billet> getBilletByQrCode(@PathVariable String qrCode) {
        Billet billet = billetService.getBilletByQrCode(qrCode);
        return ResponseEntity.ok(billet);
    }
}
