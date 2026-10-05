package sn.transsenegal.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.transsenegal.service.AuthService;
import sn.transsenegal.service.ControleService;

import java.util.Map;

@RestController
@RequestMapping("/api/controle")
@RequiredArgsConstructor
public class ControleController {

    private final ControleService controleService;
    private final AuthService authService;

    @PostMapping("/scan")
    public ResponseEntity<Map<String, Object>> scannerQrCode(@RequestParam String qrCode) {
        var currentUser = authService.getCurrentUser();
        Long compagnieId = currentUser.getId();
        Map<String, Object> resultat = controleService.scannerQrCode(qrCode, compagnieId);
        return ResponseEntity.ok(resultat);
    }
}
